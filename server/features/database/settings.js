const { DATABASE } = require("../../constants");
const { findMessages } = require("./inspect");
const { withMessageReference } = require("./references");

const { SETTINGS } = DATABASE.MESSAGES;
const JSON_BLOCK = /```json\n([\s\S]*?)\n```/;

/** The settings of a server, kept as one message in its database channel. */
const readSettings = async (databaseChannel, client) => {
  const { found } = await findMessages(databaseChannel, client);
  const json = found.get(SETTINGS)?.content.match(JSON_BLOCK)?.[1];
  return json ? JSON.parse(json) : {};
};

const saveSettings = async (databaseChannel, client, settings) => {
  const text = withMessageReference(
    `## Settings\n\`\`\`json\n${JSON.stringify(settings, null, 2)}\n\`\`\``,
    SETTINGS
  );
  const { found } = await findMessages(databaseChannel, client);
  const message = found.get(SETTINGS);
  await (message ? message.edit(text) : databaseChannel.send(text));
};

module.exports = { readSettings, saveSettings };
