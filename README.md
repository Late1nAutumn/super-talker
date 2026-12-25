# Suer TALKER (discord bot)

> A message discord bot for our channels

## Features

- Roll bot: use `/roll` in channels
- Delete chaser: see what happen if someone remove messages :)
- Reaction roles: members react to a message to get a role, set up with `/reaction-role`

## Development

### Info

- Node 16.6 is required to make Discord.js run
- The bot runs on a Google Cloud VM as the service `super-talker`, see [Deployment](#deployment)
- `DISCORD_TOKEN` is required. `PORT` is set by Heroku only: it turns on the web page and the wakeup log
- Use `npm ci` to install the locked versions

### Database channel

- Each server has a private channel `super-talker-database`. Values for a server belong there, never on the machine that runs the bot
- The bot asks the server owner by direct message before creating it. The owner can also run `/setup`
- What was asked or declined is read back from the direct messages, so do not delete them. The bot finds its messages by the small reference line at the end
- On start the bot updates its warning and usage messages there, and deletes its own duplicates and messages without a reference line. It stops writing if everyone can see the channel or if it lacks permissions
- The bot finds the channel by the marker in its topic, or by its own messages in a channel of that name
- `/setup public_channel` keeps a public message with the commands everyone can use. Its place is stored in the settings message of the private channel
- The owner turns each feature on or off with the buttons of `/setup`. All are on by default, and without the channel
- Settings are stored in the settings message only. The bot reads them once into memory, so events need no extra request. While they cannot be read, the automatic features stay quiet
- Creating the channel needs Manage Channels, which can be removed afterwards

### Reaction roles

- Each chosen message has its own record in the database channel, with a copy in memory
- The bot needs Manage Roles, and its role must be above the roles it gives. It refuses roles with moderation or management permissions
- On start the bot gives the roles that were missed while it was offline. It never takes a role away then
- Messages from before the start arrive as partials without author or text, so handlers must check `partial`

### Slash commands

- Run `npm run register -- <server id>` after adding or changing a command, or `npm run register -- --global` for every server
- The bot must be invited with the `applications.commands` scope

### Deployment

- Pushing to `main` deploys the bot and registers the slash commands, unless only other files such as this one changed. The VM needs Sonar
- To deploy by hand: GitHub > Actions > Deploy > Run workflow. Tick the register option if a command changed
- To roll back, run it by hand with an older commit. Commits before the deployment files cannot be used. The next push deploys the latest version again
- A failed deployment is not rolled back by itself
- One-time setup: run Sonar's `gcp-setup.sh super-talker` in Cloud Shell, let the Google sign-in provider `github` accept `push` events from this repository, then add the repository variable `GCP_PROJECT_NUMBER` and the secret `DISCORD_TOKEN`
- Never run the same token in two places: the bot would answer twice
- On the VM: `systemctl status super-talker`, `sudo journalctl -u super-talker`
- Anyone who can change `main` can run code as administrator on the VM, and the workflow logs are public

### Monitoring

- The bot reports its state, counters and important events to [Sonar](server/monitor.js) through local files. On a machine without Sonar this does nothing
- Never report message content, names, IDs, tokens or raw error text
- `server/lib/sonar-reporter.js` is an unmodified copy from sonar-sdk v1.0.0. Do not edit it, replace it with a newer version

### Notes

- N/A
