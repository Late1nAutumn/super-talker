const { findMessages, readableChannel } = require("../database/inspect");
const { withMessageReference } = require("../database/references");

const PREFIX = "reaction-role:"; // followed by the ID of the chosen message
const JSON_BLOCK = /```json\n([\s\S]*?)\n```/;

/**
 * Which reaction gives which role. Each chosen message has its own message in
 * the database channel; like the settings, a copy is kept in memory.
 */
const copies = new Map(); // guild id to { channelId, records }

// records: chosen message id to { channelId, roles: { emoji key: role id } }
// and storedIn, the id of the message in the database channel
const loadRecords = async (guild, client) => {
  const known = copies.get(guild.id);
  if (known) return known.records;

  const channel = await readableChannel(guild, client);
  const records = new Map();
  if (channel) {
    const { found } = await findMessages(channel, client);
    for (const [reference, message] of found) {
      const json = message.content.match(JSON_BLOCK)?.[1];
      if (reference.startsWith(PREFIX) && json)
        records.set(reference.slice(PREFIX.length), {
          ...JSON.parse(json),
          storedIn: message.id,
        });
    }
  }
  copies.set(guild.id, { channelId: channel?.id, records });
  return records;
};

const knownRecords = (guildId) => copies.get(guildId)?.records;

/** Saves the roles of a chosen message; without any the record is deleted. */
const saveRecord = async (databaseChannel, client, messageId, record) => {
  const { guild } = databaseChannel;
  const records = await loadRecords(guild, client);
  const reference = PREFIX + messageId;
  const { found } = await findMessages(databaseChannel, client);
  const old = found.get(reference);

  if (!Object.keys(record.roles).length) {
    await old?.delete();
    records.delete(messageId);
    return;
  }

  const { channelId, roles } = record;
  const text = withMessageReference(
    `## Reaction roles\nhttps://discord.com/channels/${guild.id}/${channelId}/${messageId}\n\`\`\`json\n${JSON.stringify({ channelId, roles }, null, 1)}\n\`\`\``,
    reference
  );
  const message = await (old ? old.edit(text) : databaseChannel.send(text));
  records.set(messageId, { channelId, roles, storedIn: message.id });
  copies.set(guild.id, { channelId: databaseChannel.id, records });
};

const forgetRecords = (guildId) => copies.delete(guildId);

const isRecordsChannel = (guildId, channelId) =>
  copies.get(guildId)?.channelId === channelId;

module.exports = {
  loadRecords,
  knownRecords,
  saveRecord,
  forgetRecords,
  isRecordsChannel,
};
