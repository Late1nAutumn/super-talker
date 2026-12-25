const { DATABASE } = require("../../constants");
const {
  inspect,
  checkChannel,
  findMessages,
  topicMarker,
} = require("./inspect");
const { statusMessage, declinedMessage, channelMessages } = require("./messages");
const { notifyOwner, withReference } = require("./notices");
const { refreshPublic, setPublic, stopPublic } = require("./publicUsage");
const {
  readSettings,
  knownSettings,
  forgetSettings,
  isSettingsMessage,
  isSettingsChannel,
} = require("./settings");
const { isOn, setSwitch, loadSettings } = require("./switches");

const { CHANNEL_NAME, STATUS, ACTIONS, DECLINED } = DATABASE;

const queues = new Map(); // guild id to its last task

/** Runs tasks of one server one by one, so nothing is created or sent twice. */
const enqueue = (guild, task) => {
  const result = (queues.get(guild.id) ?? Promise.resolve()).then(task);
  queues.set(
    guild.id,
    result.catch(() => {})
  );
  return result;
};

/** Brings the messages up to date and returns the settings they show. */
const writeMessages = async (channel, guild, client, bot) => {
  const settings = await readSettings(channel, client);
  const { found, extras } = await findMessages(channel, client);
  for (const [id, text] of channelMessages(
    bot.info.BOT_BIRTHDAY,
    settings
  )) {
    const message = found.get(id);
    if (!message) await channel.send(text);
    else if (message.content !== text) await message.edit(text);
  }
  for (const message of extras) await message.delete();

  const marker = topicMarker(client);
  const canEdit = channel
    .permissionsFor(guild.members.me)
    .has("MANAGE_CHANNELS");
  if (!channel.topic?.includes(marker) && canEdit)
    await channel.setTopic([channel.topic, marker].filter(Boolean).join(" "));
  return settings;
};

const createChannel = (guild, client) =>
  guild.channels.create(CHANNEL_NAME, {
    topic: `Managed by the bot, do not edit this topic. ${topicMarker(client)}`,
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: ["VIEW_CHANNEL"] },
      { id: client.user.id, allow: DATABASE.REQUIRED_PERMISSIONS },
    ],
  });

/** Checks the channel and brings its messages up to date if it can. */
const refresh = async (guild, client, bot) => {
  const state = await inspect(guild, client);
  if (state.status !== STATUS.READY) return state;
  const settings = await writeMessages(state.channel, guild, client, bot);
  const publicUsage = await refreshPublic(state.channel, guild, client, bot);
  return { ...state, settings, publicUsage };
};

/** On start or on joining a server. Never creates anything by itself. */
const start = (guild, client, bot) =>
  enqueue(guild, async () => {
    const state = await refresh(guild, client, bot);
    if (state.status !== STATUS.READY)
      await notifyOwner(
        guild,
        client,
        state.status,
        statusMessage(guild, state)
      );
  }).catch((error) =>
    bot.monitor.onError("failed to check the database channel", error)
  );

/** For the setup command: the current state, after an update if possible. */
const check = (guild, client, bot) =>
  enqueue(guild, () => refresh(guild, client, bot));

/** Shows the public commands in a channel; may return a note with the state. */
const usePublicChannel = (channel, guild, client, bot) =>
  enqueue(guild, async () => {
    const state = await refresh(guild, client, bot);
    if (state.status !== STATUS.READY)
      return {
        ...state,
        note: "My private channel must be set up first. Then choose the public channel again.",
      };
    const note = await setPublic(state.channel, channel, guild, client, bot);
    return { ...(await refresh(guild, client, bot)), note };
  });

/** Returns a note for the owner when the action could not be done. */
const act = async (action, { status, channel }, guild, client, bot) => {
  if (action === ACTIONS.USE && status === STATUS.FOREIGN) {
    const checked = checkChannel(channel, guild);
    if (checked.status === STATUS.BLOCKED)
      return `I cannot use that channel yet. I need these permissions in it: ${checked.missing.join(", ")}.`;
    if (checked.status === STATUS.PUBLIC)
      return "I cannot use that channel yet, because everyone can see it. Please deny View Channel for @everyone in it.";
    await writeMessages(channel, guild, client, bot);
  }

  if (action === ACTIONS.CREATE) {
    if (!guild.members.me.permissions.has("MANAGE_CHANNELS"))
      return "I do not have the Manage Channels permission yet. Turn it on in Server Settings > Roles > my role, then press the button again.";
    await createChannel(guild, client);
  }
};

/** Does what the button says and returns the message that replaces it. */
const answerButton = async (action, feature, guild, client, bot) => {
  let note;
  try {
    const before = await inspect(guild, client);
    // An old button may be pressed after the channel was set up
    if ([STATUS.NONE, STATUS.FOREIGN].includes(before.status)) {
      if (action === ACTIONS.SKIP)
        return withReference(declinedMessage(guild), guild, DECLINED);
      note = await act(action, before, guild, client, bot);
    } else if (before.status === STATUS.READY) {
      if (action === ACTIONS.STOP_PUBLIC)
        note = await stopPublic(before.channel, guild, client, bot);
      if ([ACTIONS.TURN_ON, ACTIONS.TURN_OFF].includes(action))
        await setSwitch(
          before.channel,
          client,
          feature,
          action === ACTIONS.TURN_ON
        );
    }
  } catch (error) {
    bot.monitor.onError("failed to do what a button says", error);
    note = `Discord refused the request (${error.code ?? error.name}).`;
  }
  const state = await refresh(guild, client, bot);
  return withReference(statusMessage(guild, state, note), guild, state.status);
};

const handleButton = async (interaction, client, bot) => {
  const [, action, guildId, feature] = interaction.customId.split(":");
  const guild = client.guilds.cache.get(guildId);
  try {
    if (interaction.user.id !== guild?.ownerId)
      return await interaction.reply({
        content: "Only the current owner of the server can do this.",
        ephemeral: true,
      });

    await interaction.deferUpdate();
    await interaction.editReply(
      await enqueue(guild, () =>
        answerButton(action, feature, guild, client, bot)
      )
    );
  } catch (error) {
    bot.monitor.onError("failed to answer a button", error);
  }
};

const load = (guild, client, bot) =>
  enqueue(guild, () => loadSettings(guild, client)).catch((error) =>
    bot.monitor.onError("failed to read the settings", error)
  );

/**
 * Whether a feature may act by itself in this server. It stays quiet while the
 * settings cannot be read, since the owner may have turned it off.
 */
const isEnabled = async (guild, feature, client, bot) => {
  if (!guild) return true; // a direct message
  if (!knownSettings(guild.id)) await load(guild, client, bot);
  const settings = knownSettings(guild.id);
  return Boolean(settings) && isOn(settings, feature);
};

/** For commands, which must answer within 3 seconds: never waits. */
const isTurnedOff = (guild, feature, client, bot) => {
  if (!guild) return false;
  const settings = knownSettings(guild.id);
  if (!settings) load(guild, client, bot);
  return Boolean(settings) && !isOn(settings, feature);
};

/** Without its settings message a server is back to the defaults. */
const onMessageDeleted = ({ id, guild }, client, bot) => {
  if (!guild || !isSettingsMessage(guild.id, id)) return;
  forgetSettings(guild.id);
  check(guild, client, bot).catch((error) =>
    bot.monitor.onError("failed to check the database channel", error)
  );
};

const onChannelDeleted = ({ id, guild }) => {
  if (guild && isSettingsChannel(guild.id, id)) forgetSettings(guild.id);
};

const onGuildLeft = (guild) => forgetSettings(guild.id);

module.exports = {
  start,
  check,
  usePublicChannel,
  handleButton,
  isEnabled,
  isTurnedOff,
  onMessageDeleted,
  onChannelDeleted,
  onGuildLeft,
};
