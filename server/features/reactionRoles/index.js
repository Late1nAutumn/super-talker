const { DATABASE, FEATURES, REACTION_ROLES } = require("../../constants");
const { enqueue, isEnabled } = require("../database");
const { inspect } = require("../database/inspect");
const { createQueue } = require("../queue");
const {
  loadRecords,
  knownRecords,
  saveRecord,
  forgetRecords,
  isRecordsChannel,
} = require("./records");
const {
  emojiKey,
  typedEmojiKey,
  showEmoji,
  parseMessageLink,
  roleProblem,
} = require("./rules");

const { ERRORS } = REACTION_ROLES;

// One member's reactions are handled in order, so the last one wins
const enqueueMember = createQueue();

const getRecords = async (guild, client) =>
  knownRecords(guild.id) ??
  (await enqueue(guild, () => loadRecords(guild, client)));

/** The database channel, or an explanation when it cannot be used. */
const openDatabase = async (guild, client) => {
  const { status, channel } = await inspect(guild, client);
  return status === DATABASE.STATUS.READY
    ? { channel }
    : { problem: "My private channel must be set up first. Run `/setup`." };
};

/** Forgets a chosen message that no longer exists. */
const dropRecord = (guild, messageId, client, bot) =>
  enqueue(guild, async () => {
    const { channel } = await openDatabase(guild, client);
    if (channel)
      await saveRecord(channel, client, messageId, { roles: {} });
  }).catch((error) =>
    bot.monitor.onError("failed to delete a reaction role", error)
  );

const changeRole = async (guild, userId, roleId, added, client, bot) => {
  const problem = added && roleProblem(guild.roles.cache.get(roleId), guild);
  if (problem)
    return bot.monitor.onError("a reaction role cannot be given", {
      code: "ROLE_NOT_ALLOWED",
    });
  try {
    const member = await guild.members.fetch(userId);
    if (member.user.bot) return;
    if (added) await member.roles.add(roleId);
    else await member.roles.remove(roleId);
    bot.monitor.count(FEATURES.REACTION_ROLES);
  } catch (error) {
    if (error.code === ERRORS.UNKNOWN_MEMBER) return; // left the server
    bot.monitor.onError("failed to change a role", error);
  }
};

const onReaction = async (reaction, user, added, client, bot) => {
  const { guild, id } = reaction.message;
  if (!guild || user.id === client.user.id) return;
  const key = emojiKey(reaction.emoji);
  try {
    const roleId = (await getRecords(guild, client)).get(id)?.roles[key];
    if (!roleId) return;
    if (!(await isEnabled(guild, FEATURES.REACTION_ROLES, client, bot))) return;
    await enqueueMember(`${guild.id}:${user.id}`, () =>
      changeRole(guild, user.id, roleId, added, client, bot)
    );
  } catch (error) {
    bot.monitor.onError("failed to read the reaction roles", error);
  }
};

/** Gives the role to everyone who reacted but does not have it. */
const giveMissing = async (reaction, roleId, guild, client, bot) => {
  let after;
  let users;
  do {
    users = await reaction.users.fetch({
      limit: REACTION_ROLES.USERS_PER_PAGE,
      after,
    });
    after = users.lastKey();
    const ids = users.filter((user) => !user.bot).map((user) => user.id);
    if (!ids.length) continue;
    const members = await guild.members.fetch({ user: ids });
    for (const member of members.values())
      if (!member.roles.cache.has(roleId))
        await enqueueMember(`${guild.id}:${member.id}`, () =>
          changeRole(guild, member.id, roleId, true, client, bot)
        );
  } while (users.size === REACTION_ROLES.USERS_PER_PAGE);
};

/** Catches up on one chosen message. Never takes a role away. */
const syncMessage = async (messageId, record, guild, client, bot) => {
  const channel = guild.channels.cache.get(record.channelId);
  if (!channel) return dropRecord(guild, messageId, client, bot);
  try {
    const message = await channel.messages.fetch(messageId, { force: true });
    for (const reaction of message.reactions.cache.values()) {
      const roleId = record.roles[emojiKey(reaction.emoji)];
      if (roleId && !roleProblem(guild.roles.cache.get(roleId), guild))
        await giveMissing(reaction, roleId, guild, client, bot);
    }
  } catch (error) {
    if (error.code === DATABASE.UNKNOWN_MESSAGE_CODE)
      return dropRecord(guild, messageId, client, bot);
    bot.monitor.onError("failed to catch up on reaction roles", error);
  }
};

/** On start: gives the roles that were missed while the bot was offline. */
const start = async (guild, client, bot) => {
  try {
    const records = await getRecords(guild, client);
    if (!records.size) return;
    if (!(await isEnabled(guild, FEATURES.REACTION_ROLES, client, bot))) return;
    for (const [messageId, record] of [...records])
      await syncMessage(messageId, record, guild, client, bot);
  } catch (error) {
    bot.monitor.onError("failed to read the reaction roles", error);
  }
};

/** Finds the message of a link, or explains why it cannot be used. */
const findTarget = async (link, guild) => {
  const ids = parseMessageLink(link);
  if (!ids)
    return {
      problem:
        "That is not a message link. Right-click the message and choose Copy Message Link.",
    };
  const channel =
    ids.guildId === guild.id && guild.channels.cache.get(ids.channelId);
  if (!channel || channel.isThread())
    return { problem: "The message must be in a channel of this server, not in a thread." };
  const missing = channel
    .permissionsFor(guild.members.me)
    .missing(REACTION_ROLES.CHANNEL_PERMISSIONS);
  if (missing.length)
    return {
      problem: `I need these permissions in <#${channel.id}>: ${missing.join(", ")}.`,
    };
  try {
    return { message: await channel.messages.fetch(ids.messageId, { force: true }) };
  } catch (error) {
    if (error.code !== DATABASE.UNKNOWN_MESSAGE_CODE) throw error;
    return { problem: "That message no longer exists." };
  }
};

/** Each of the three below returns the answer for the owner. */
const add = async (link, emoji, role, guild, client, bot) => {
  const refused = roleProblem(role, guild);
  if (refused) return `I cannot give <@&${role.id}>: ${refused}.`;
  const { message, problem } = await findTarget(link, guild);
  if (problem) return problem;

  const key = typedEmojiKey(emoji);
  const result = await enqueue(guild, async () => {
    const database = await openDatabase(guild, client);
    if (database.problem) return database.problem;
    const records = await loadRecords(guild, client);
    const roles = records.get(message.id)?.roles ?? {};

    if (!records.has(message.id) && records.size >= REACTION_ROLES.MAX_MESSAGES)
      return `Only ${REACTION_ROLES.MAX_MESSAGES} messages can be used. Remove one first.`;
    if (!roles[key] && Object.keys(roles).length >= REACTION_ROLES.MAX_EMOJIS)
      return `Discord allows only ${REACTION_ROLES.MAX_EMOJIS} different reactions on a message.`;
    const other = Object.keys(roles).find(
      (known) => known !== key && roles[known] === role.id
    );
    if (other)
      return `${showEmoji(other, client)} already gives <@&${role.id}> on that message. Remove it first.`;

    try {
      await message.react(emoji);
    } catch (error) {
      if (![ERRORS.UNKNOWN_EMOJI, ERRORS.INVALID_EMOJI].includes(error.code))
        throw error;
      return "I cannot use that emoji. Pick a standard one or one of a server I am in, and only one.";
    }
    await saveRecord(database.channel, client, message.id, {
      channelId: message.channelId,
      roles: { ...roles, [key]: role.id },
    });
  });
  if (result) return result;

  if (!(await isEnabled(guild, FEATURES.REACTION_ROLES, client, bot)))
    return `Saved, but reaction roles are turned off. Turn them on with \`/setup\`.`;
  // Not awaited: many people may have reacted already
  syncMessage(
    message.id,
    knownRecords(guild.id).get(message.id),
    guild,
    client,
    bot
  );
  return `${showEmoji(key, client)} on ${message.url} now gives <@&${role.id}>. Taking the reaction back removes the role.`;
};

const remove = async (link, emoji, guild, client) => {
  const ids = parseMessageLink(link);
  const key = typedEmojiKey(emoji);
  return enqueue(guild, async () => {
    const database = await openDatabase(guild, client);
    if (database.problem) return database.problem;
    const record = (await loadRecords(guild, client)).get(ids?.messageId);
    if (!record?.roles[key]) return "That emoji gives no role on that message.";

    const { [key]: roleId, ...roles } = record.roles;
    await saveRecord(database.channel, client, ids.messageId, {
      ...record,
      roles,
    });

    const answer = `${showEmoji(key, client)} no longer gives <@&${roleId}>. Members who have the role keep it.`;
    try {
      const { message } = await findTarget(link, guild);
      await message?.reactions.cache
        .find((reaction) => emojiKey(reaction.emoji) === key)
        ?.users.remove(client.user.id);
      return answer;
    } catch {
      return `${answer} I could not take my own reaction back.`;
    }
  });
};

const list = async (guild, client) => {
  const lines = [];
  for (const [messageId, { channelId, roles }] of await getRecords(guild, client)) {
    lines.push(
      `**https://discord.com/channels/${guild.id}/${channelId}/${messageId}**`
    );
    for (const [key, roleId] of Object.entries(roles)) {
      const problem = roleProblem(guild.roles.cache.get(roleId), guild);
      lines.push(
        `- ${showEmoji(key, client)} <@&${roleId}>${problem ? ` **not working**: ${problem}` : ""}`
      );
    }
  }
  return lines.length
    ? lines
    : ["No reaction roles yet. Add one with `/reaction-role add`."];
};

const onMessageDeleted = ({ id, guild }, client, bot) => {
  const records = guild && knownRecords(guild.id);
  if (!records) return;
  if (records.has(id)) dropRecord(guild, id, client, bot);
  // A record deleted by hand is gone, like the settings
  for (const [messageId, { storedIn }] of records)
    if (storedIn === id) records.delete(messageId);
};

const onChannelDeleted = ({ id, guild }, client, bot) => {
  const records = guild && knownRecords(guild.id);
  if (!records) return;
  if (isRecordsChannel(guild.id, id)) return forgetRecords(guild.id);
  for (const [messageId, { channelId }] of [...records])
    if (channelId === id) dropRecord(guild, messageId, client, bot);
};

const onGuildLeft = (guild) => forgetRecords(guild.id);

module.exports = {
  start,
  onReaction,
  add,
  remove,
  list,
  onMessageDeleted,
  onChannelDeleted,
  onGuildLeft,
};
