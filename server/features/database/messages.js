const { MessageActionRow, MessageButton, Util } = require("discord.js");
const { version } = require("../../../package.json");
const { DATABASE, FEATURES, REACTION_ROLES, SETUP } = require("../../constants");
const { withMessageReference } = require("./references");
const { isOn } = require("./switches");

const { CHANNEL_NAME, STATUS, ACTIONS, BUTTON_PREFIX, MESSAGES } = DATABASE;

const BUTTONS = {
  [ACTIONS.CREATE]: { label: "Create", style: "PRIMARY" },
  [ACTIONS.USE]: { label: "Use this channel", style: "PRIMARY" },
  [ACTIONS.SKIP]: { label: "Not now", style: "SECONDARY" },
  [ACTIONS.STOP_PUBLIC]: { label: "Stop public usage", style: "SECONDARY" },
  [ACTIONS.TURN_ON]: { style: "SUCCESS" },
  [ACTIONS.TURN_OFF]: { style: "SECONDARY" },
};

const FEATURE_NAMES = {
  [FEATURES.ROLL_BOT]: "/roll",
  [FEATURES.DELETE_CHASER]: "deleted messages",
  [FEATURES.UPDATE_HARNESS]: "edited messages",
  [FEATURES.REACTION_ROLES]: "reaction roles",
};

const button = (guild, [action, label = BUTTONS[action].label, feature]) =>
  new MessageButton()
    .setCustomId(
      [BUTTON_PREFIX, action, guild.id, feature].filter(Boolean).join(":")
    )
    .setLabel(label)
    .setStyle(BUTTONS[action].style);

const title = (guild) =>
  `# super-talker in ${Util.escapeMarkdown(guild.name)}`;

const PURPOSE = `- **Purpose**: holds a usage message and the bot's settings for this server
- **Who can see it**: you, administrators and the bot. To let a role in, add it in the channel's permissions`;

const publicUsageStatus = ({ channelId, problem }) => {
  if (problem) return `not working in <#${channelId}>. ${problem}`;
  if (channelId) return `shown in <#${channelId}>`;
  return `off. Run \`/${SETUP.COMMAND} ${SETUP.PUBLIC_CHANNEL_OPTION}\` to show the commands in a channel`;
};

const switchButton = (settings, feature) =>
  isOn(settings, feature)
    ? [ACTIONS.TURN_OFF, `Turn off ${FEATURE_NAMES[feature]}`, feature]
    : [ACTIONS.TURN_ON, `Turn on ${FEATURE_NAMES[feature]}`, feature];

const switchStatus = (settings) =>
  Object.values(FEATURES)
    .map(
      (feature) =>
        `${FEATURE_NAMES[feature]} **${isOn(settings, feature) ? "on" : "off"}**`
    )
    .join(", ");

// actions: rows of buttons as [action, label, feature]
const BODIES = {
  [STATUS.NONE]: () => ({
    text: `May I create a private channel named \`${CHANNEL_NAME}\`?\n${PURPOSE}\n- **Permission needed**: Manage Channels. You can remove it afterwards`,
    actions: [[[ACTIONS.CREATE], [ACTIONS.SKIP]]],
  }),
  [STATUS.FOREIGN]: ({ channel }) => ({
    text: `There is already a channel <#${channel.id}> named \`${CHANNEL_NAME}\`, but I did not create it. May I use it, or create a new one?\n${PURPOSE}\n- **Messages from others**: never changed or deleted`,
    actions: [
      [
        [ACTIONS.USE],
        [ACTIONS.CREATE, "Create a new one"],
        [ACTIONS.SKIP],
      ],
    ],
  }),
  [STATUS.BLOCKED]: ({ channel, missing }) => ({
    text: `I cannot use my channel <#${channel.id}>.\n1. Give me these permissions in it: **${missing.join(", ")}**\n2. Run \`/setup\` in the server`,
  }),
  [STATUS.PUBLIC]: ({ channel }) => ({
    text: `My channel <#${channel.id}> is **visible to everyone**, so I stopped writing to it.\n1. Deny **View Channel** for @everyone in it\n2. Run \`/setup\` in the server`,
  }),
  [STATUS.READY]: ({ channel, settings, publicUsage }) => ({
    text: `- **Private channel**: <#${channel.id}> is set up and up to date\n- **Public usage**: ${publicUsageStatus(publicUsage)}\n- **Features**: ${switchStatus(settings)}`,
    actions: [
      Object.values(FEATURES).map((feature) => switchButton(settings, feature)),
      ...(publicUsage.channelId ? [[[ACTIONS.STOP_PUBLIC]]] : []),
    ],
  }),
};

/** The message for a state, with a note above it when an action failed. */
const statusMessage = (guild, state, note) => {
  const { text, actions = [] } = BODIES[state.status](state);
  return {
    content: [title(guild), note && `> ${note}`, text].filter(Boolean).join("\n"),
    components: actions.map((row) =>
      new MessageActionRow().addComponents(
        row.map((action) => button(guild, action))
      )
    ),
    allowedMentions: { parse: [] },
  };
};

const declinedMessage = (guild) => ({
  content: `${title(guild)}\nNo channel was created. Run \`/setup\` in the server if you change your mind.`,
  components: [],
  allowedMentions: { parse: [] },
});

const WARNING_TEXT = `# Do not modify this channel
super-talker keeps its data for this server here.
- **Do not** edit the channel topic
- **Do not** delete the bot's messages
- **Do not** chat here

Renaming the channel or adding roles is fine.`;

const publicCommands = (settings) =>
  isOn(settings, FEATURES.ROLL_BOT)
    ? `- \`/roll\`: 0 to 100
- \`/roll 5\`: 0 to 5
- \`/roll 5 10\`: 5 to 10`
    : "- `/roll`: turned off in this server";

const automatic = (settings, feature, title, text) =>
  `- **${title}** ${isOn(settings, feature) ? text : "are ignored, turned off"}`;

const publicUsageMessage = (settings) =>
  withMessageReference(
    `# super-talker commands\n${publicCommands(settings)}`,
    MESSAGES.PUBLIC_USAGE
  );

const usageText = (startedAt, settings) => `# super-talker usage
## Commands
${publicCommands(settings)}
- \`/setup\`: check or set up this channel, turn features on or off, **server owner only**
- \`/setup public_channel\`: show the commands in a public channel, **server owner only**
- \`/${REACTION_ROLES.COMMAND}\`: let a reaction on a message give a role, **server owner only**
## Automatic
${automatic(
  settings,
  FEATURES.DELETE_CHASER,
  "Deleted messages",
  "are posted again in the same channel"
)}
${automatic(
  settings,
  FEATURES.UPDATE_HARNESS,
  "Edited messages",
  "of selected users get a reply with the original text"
)}
${automatic(
  settings,
  FEATURES.REACTION_ROLES,
  "Reactions",
  "on the chosen messages give a role, and taking one back removes it"
)}
- Messages sent before the bot started are not covered
## Status
- **Version**: ${version}
- **Started**: <t:${Math.floor(startedAt / 1000)}:F>`;

/** The messages kept in the channel as [reference id, text], in order. */
const channelMessages = (startedAt, settings) =>
  [
    [MESSAGES.WARNING, WARNING_TEXT],
    [MESSAGES.USAGE, usageText(startedAt, settings)],
  ].map(([id, text]) => [id, withMessageReference(text, id)]);

module.exports = {
  statusMessage,
  declinedMessage,
  channelMessages,
  publicUsageMessage,
};
