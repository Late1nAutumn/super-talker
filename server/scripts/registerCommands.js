/**
 * Registers the slash commands with Discord. Run it only when they change:
 *   npm run register -- <server id>   one server
 *   npm run register -- --global      every server the bot is in
 * It replaces all commands registered earlier in the same scope.
 */
const Discord = require("discord.js");
const { definitions } = require("../features/onInteraction/bot");

const GLOBAL = "--global";
const target = process.argv[2];

const register = async () => {
  const client = new Discord.Client({ intents: ["GUILDS"] });
  try {
    await client.login(process.env.DISCORD_TOKEN);
    if (!client.isReady())
      await new Promise((resolve) => client.once("ready", resolve));

    const commands = await client.application.commands.set(
      definitions,
      target === GLOBAL ? undefined : target
    );
    const names = commands.map((command) => "/" + command.name).join(", ");
    console.log(`${client.user.username} registered ${names} for ${target}`);
  } finally {
    client.destroy();
  }
};

if (target === GLOBAL || /^\d+$/.test(target ?? ""))
  register().catch((error) => {
    console.error("Failed to register: " + (error.code ?? error.name));
    process.exitCode = 1;
  });
else {
  console.error(`Pass a server id or ${GLOBAL}`);
  process.exitCode = 1;
}
