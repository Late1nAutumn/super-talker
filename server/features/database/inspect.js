const { DATABASE } = require("../../constants");
const { readReference } = require("./references");

const { CHANNEL_NAME, TOPIC_MARKER, REQUIRED_PERMISSIONS, STATUS } = DATABASE;

const topicMarker = (client) => TOPIC_MARKER + client.user.id;

const missingPermissions = (channel, guild) =>
  channel.permissionsFor(guild.members.me).missing(REQUIRED_PERMISSIONS);

const isPublic = (channel, guild) =>
  channel.permissionsFor(guild.roles.everyone).has("VIEW_CHANNEL");

/**
 * The bot's own messages in this channel: the newest of each reference, and
 * the extras that are older copies or have no reference.
 */
const findMessages = async (channel, client) => {
  const messages = await channel.messages.fetch({
    limit: DATABASE.HISTORY_LIMIT,
  });
  const found = new Map();
  const extras = [];
  for (const message of messages.values()) {
    if (message.author.id !== client.user.id) continue;
    const id = readReference(message.content, DATABASE.MESSAGE_MARKER);
    if (id && !found.has(id)) found.set(id, message);
    else extras.push(message);
  }
  return { found, extras };
};

/** Whether the bot may keep its data in this channel. */
const checkChannel = (channel, guild) => {
  const missing = missingPermissions(channel, guild);
  if (missing.length) return { status: STATUS.BLOCKED, channel, missing };
  if (isPublic(channel, guild)) return { status: STATUS.PUBLIC, channel };
  return { status: STATUS.READY, channel };
};

/** Finds the database channel of a server and says what state it is in. */
const inspect = async (guild, client) => {
  const channels = [...guild.channels.cache.values()]
    .filter((channel) => channel.type === "GUILD_TEXT")
    .sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  const marked = channels.find((channel) =>
    channel.topic?.includes(topicMarker(client))
  );
  if (marked) return checkChannel(marked, guild);

  // The marker may have been removed: the bot's own messages also prove it
  const sameName = channels.filter((channel) => channel.name === CHANNEL_NAME);
  for (const channel of sameName) {
    if (missingPermissions(channel, guild).length) continue;
    if ((await findMessages(channel, client)).found.size)
      return checkChannel(channel, guild);
  }

  if (sameName.length) return { status: STATUS.FOREIGN, channel: sameName[0] };
  return { status: STATUS.NONE };
};

/**
 * The database channel if there is one. Throws when it cannot be read, since
 * Discord may then answer with an empty list and not with an error.
 */
const readableChannel = async (guild, client) => {
  const { channel, status } = await inspect(guild, client);
  if (!channel || status === STATUS.FOREIGN) return undefined;
  const canRead = channel
    .permissionsFor(guild.members.me)
    .has(["VIEW_CHANNEL", "READ_MESSAGE_HISTORY"]);
  if (!canRead)
    throw Object.assign(new Error("cannot read the database channel"), {
      code: "MISSING_PERMISSIONS",
    });
  return channel;
};

module.exports = {
  inspect,
  readableChannel,
  checkChannel,
  findMessages,
  missingPermissions,
  topicMarker,
};
