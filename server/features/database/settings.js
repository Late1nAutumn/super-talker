const { DATABASE } = require("../../constants");
const { findMessages } = require("./inspect");
const { withMessageReference } = require("./references");

const { SETTINGS } = DATABASE.MESSAGES;
const JSON_BLOCK = /```json\n([\s\S]*?)\n```/;

/**
 * The settings of a server, kept as one message in its database channel. The
 * copy in memory saves a request per event; it is only changed after Discord
 * accepted the change, and is read again after a restart.
 */
const copies = new Map(); // guild id to { settings, channelId, messageId }

const remember = (guildId, settings, message) => {
  copies.set(guildId, {
    settings,
    channelId: message?.channelId,
    messageId: message?.id,
  });
  return settings;
};

/** The settings in memory, or undefined when they were not read yet. */
const knownSettings = (guildId) => copies.get(guildId)?.settings;

const forgetSettings = (guildId) => copies.delete(guildId);

/** Whether the settings in memory came from this message. */
const isSettingsMessage = (guildId, messageId) =>
  Boolean(messageId) && copies.get(guildId)?.messageId === messageId;

const isSettingsChannel = (guildId, channelId) =>
  Boolean(channelId) && copies.get(guildId)?.channelId === channelId;

const readSettings = async (databaseChannel, client) => {
  const { found } = await findMessages(databaseChannel, client);
  const message = found.get(SETTINGS);
  const json = message?.content.match(JSON_BLOCK)?.[1];
  return remember(
    databaseChannel.guild.id,
    json ? JSON.parse(json) : {},
    message
  );
};

const saveSettings = async (databaseChannel, client, settings) => {
  const text = withMessageReference(
    `## Settings\n\`\`\`json\n${JSON.stringify(settings, null, 2)}\n\`\`\``,
    SETTINGS
  );
  const { found } = await findMessages(databaseChannel, client);
  const old = found.get(SETTINGS);
  const message = await (old ? old.edit(text) : databaseChannel.send(text));
  remember(databaseChannel.guild.id, settings, message);
};

module.exports = {
  readSettings,
  saveSettings,
  remember,
  knownSettings,
  forgetSettings,
  isSettingsMessage,
  isSettingsChannel,
};
