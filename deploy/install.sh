#!/usr/bin/env bash
# Install or upgrade the bot from an unpacked package. The Discord token is read
# from standard input. Running it again is safe. Sonar must be installed first.
# usage: sudo bash install.sh < TOKEN
set -euo pipefail

name=super-talker
app=/opt/$name
reports=/var/lib/sonar/services/$name
start_timeout=60 # seconds

[ "$(id -u)" -eq 0 ] || { echo "run this with sudo" >&2; exit 1; }
[ -x /usr/local/bin/sonar ] || { echo "install Sonar first" >&2; exit 1; }
IFS= read -r token || true
[[ "$token" =~ ^[A-Za-z0-9._-]{50,}$ ]] || { echo "that does not look like a Discord token" >&2; exit 1; }

source_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
umask 077

getent passwd "$name" >/dev/null ||
    useradd --system --user-group --no-create-home --home-dir /nonexistent --shell /usr/sbin/nologin "$name"
[ -d "$reports" ] || sonar service add "$name" --user "$name"

# Code: owned by root, so a compromised bot cannot change it.
rm -rf "$app.new"
mkdir "$app.new"
cp -R "$source_dir"/{bin,server,node_modules,package.json} "$app.new/"
chown -R root:root "$app.new"
chmod -R u=rwX,go=rX "$app.new"
"$app.new/bin/node" --version

# Only root can read the token; systemd hands it to the bot.
install -d -o root -g root -m 0700 "/etc/$name"
printf 'DISCORD_TOKEN=%s\n' "$token" > "/etc/$name/env.new"
mv "/etc/$name/env.new" "/etc/$name/env"

install -o root -g root -m 0644 "$source_dir/deploy/$name.service" "/etc/systemd/system/$name.service"
systemctl daemon-reload
systemctl stop "$name.service"
rm -rf "$app"
mv "$app.new" "$app"
systemctl enable "$name.service"
systemctl start "$name.service"

# Prints the state the bot reports. An older process does not count.
reported_state() {
    runuser -u "$name" -- "$app/bin/node" -e '
        const [file, pid] = process.argv.slice(1);
        try {
          const status = JSON.parse(require("fs").readFileSync(file, "utf8"));
          console.log(status.pid === Number(pid) ? status.state : "starting");
        } catch {
          console.log("starting");
        }' "$reports/status.json" "$1"
}

for ((waited = 0; waited < start_timeout; waited += 2)); do
    sleep 2
    pid=$(systemctl show --property=MainPID --value "$name.service")
    [ "$pid" != 0 ] || break
    if [ "$(reported_state "$pid")" = running ]; then
        echo "The bot is connected to Discord."
        exit 0
    fi
done
echo "The bot did not connect to Discord; on the VM see: sudo journalctl -u $name" >&2
exit 1
