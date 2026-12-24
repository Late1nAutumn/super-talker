const { DATABASE } = require("../../constants");
const { referenceLine, readReference } = require("./references");

const { NOTICE_MARKER, STATUS, DECLINED } = DATABASE;

// The direct messages themselves are the record of what was asked, so
// nothing is stored where the bot runs.
const guildMarker = (guild) => `${NOTICE_MARKER}${guild.id}:`;

const withReference = (payload, guild, kind) => ({
  ...payload,
  content: `${payload.content}\n${referenceLine(guildMarker(guild), kind)}`,
});

const lastNoticeKind = (messages, guild, client) => {
  for (const message of messages.values()) {
    if (message.author.id !== client.user.id) continue;
    const kind = readReference(message.content, guildMarker(guild));
    if (kind) return kind;
  }
};

/** Sends the owner a notice, unless the latest one already said the same. */
const notifyOwner = async (guild, client, kind, payload) => {
  const owner = await guild.fetchOwner();
  const dm = await owner.createDM();
  const messages = await dm.messages.fetch({ limit: DATABASE.HISTORY_LIMIT });
  const last = lastNoticeKind(messages, guild, client);

  const isRequest = [STATUS.NONE, STATUS.FOREIGN].includes(kind);
  if (last === kind || (last === DECLINED && isRequest)) return;
  await dm.send(withReference(payload, guild, kind));
};

module.exports = { notifyOwner, withReference };
