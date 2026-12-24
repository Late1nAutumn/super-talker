# Suer TALKER (discord bot)

> A message discord bot for our channels

## Features

- Roll bot: use `/roll`, `;stalker roll` or `;roll` in channels
- Delete chaser: see what happen if someone remove messages :)

## Development

### Info

- Node 16.6 is required to make Discord.js run
- Bot is now deployed on Heroku app
- `DISCORD_TOKEN` is required. `PORT` is set by Heroku only: it turns on the web page and the wakeup log
- Use `npm ci` to install the locked versions

### Slash commands

- Run `npm run register -- <server id>` after adding or changing a command, or `npm run register -- --global` for every server
- The bot must be invited with the `applications.commands` scope

### Monitoring

- The bot reports its state, counters and important events to [Sonar](server/monitor.js) through local files. On a machine without Sonar this does nothing
- Never report message content, names, IDs, tokens or raw error text
- `server/lib/sonar-reporter.js` is an unmodified copy from sonar-sdk v1.0.0. Do not edit it, replace it with a newer version

### Notes

- N/A
