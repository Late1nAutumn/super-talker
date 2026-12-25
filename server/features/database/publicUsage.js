const { DATABASE } = require("../../constants");
const { findMessages, missingPermissions } = require("./inspect");
const { publicUsageMessage } = require("./messages");
const { readSettings, saveSettings } = require("./settings");

const { PUBLIC_USAGE } = DATABASE.MESSAGES;

const fetchMessage = async (channel, id) => {
  try {
    return await channel.messages.fetch(id, { force: true });
  } catch (error) {
    if (error.code === DATABASE.UNKNOWN_MESSAGE_CODE) return undefined;
    throw error;
  }
};

/** Edits the usage message in a public channel or sends it; returns its ID. */
const writeMessage = async (channel, client, settings, knownId) => {
  const text = publicUsageMessage(settings);
  // The search finds a message whose ID was lost with the database channel.
  // Nothing else is touched, since the bot also answers commands here.
  const message =
    (knownId && (await fetchMessage(channel, knownId))) ||
    (await findMessages(channel, client)).found.get(PUBLIC_USAGE);
  if (!message) return (await channel.send(text)).id;
  if (message.content !== text) await message.edit(text);
  return message.id;
};

const deleteMessage = async (guild, { publicChannelId, publicMessageId }) => {
  const channel = guild.channels.cache.get(publicChannelId);
  if (!channel) return; // deleted together with the message
  await (await fetchMessage(channel, publicMessageId))?.delete();
};

/** Brings the public message up to date and says where it is, if anywhere. */
const refreshPublic = async (databaseChannel, guild, client, bot) => {
  let channelId;
  try {
    const settings = await readSettings(databaseChannel, client);
    channelId = settings.publicChannelId;
    if (!channelId) return {};

    const channel = guild.channels.cache.get(channelId);
    const missing = channel && missingPermissions(channel, guild);
    if (!channel || missing.length) {
      const code = channel ? "MISSING_PERMISSIONS" : "MISSING_CHANNEL";
      bot.monitor.onError("public usage channel is unavailable", { code });
      const problem = channel
        ? `I need these permissions in it: ${missing.join(", ")}`
        : "The channel no longer exists";
      return { channelId, problem };
    }

    const messageId = await writeMessage(
      channel,
      client,
      settings,
      settings.publicMessageId
    );
    if (messageId !== settings.publicMessageId)
      await saveSettings(databaseChannel, client, {
        ...settings,
        publicMessageId: messageId,
      });
    return { channelId };
  } catch (error) {
    bot.monitor.onError("failed to update the public usage message", error);
    return {
      channelId,
      problem: `Discord refused the request (${error.code ?? error.name})`,
    };
  }
};

/** Returns a note for the owner when the channel cannot be used. */
const setPublic = async (databaseChannel, channel, guild, client, bot) => {
  if (channel.id === databaseChannel.id)
    return "The private channel cannot be the public one.";
  const missing = missingPermissions(channel, guild);
  if (missing.length)
    return `I cannot use <#${channel.id}> yet. I need these permissions in it: ${missing.join(", ")}.`;

  const settings = await readSettings(databaseChannel, client);
  if (settings.publicChannelId === channel.id) return;

  const publicMessageId = await writeMessage(channel, client, settings);
  await saveSettings(databaseChannel, client, {
    ...settings,
    publicChannelId: channel.id,
    publicMessageId,
  });
  return removeOld(settings, guild, bot);
};

const stopPublic = async (databaseChannel, guild, client, bot) => {
  const settings = await readSettings(databaseChannel, client);
  const { publicChannelId, publicMessageId, ...rest } = settings;
  await saveSettings(databaseChannel, client, rest);
  return removeOld(settings, guild, bot);
};

const removeOld = async (settings, guild, bot) => {
  if (!settings.publicChannelId) return;
  try {
    await deleteMessage(guild, settings);
  } catch (error) {
    bot.monitor.onError("failed to delete the public usage message", error);
    return `I could not delete my old message in <#${settings.publicChannelId}>. Please delete it by hand.`;
  }
};

module.exports = { refreshPublic, setPublic, stopPublic };
