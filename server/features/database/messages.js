const { MessageActionRow, MessageButton, Util } = require("discord.js");
const { version } = require("../../../package.json");
const { DATABASE } = require("../../constants");
const { referenceLine } = require("./references");

const { CHANNEL_NAME, STATUS, ACTIONS, BUTTON_PREFIX, MESSAGES } = DATABASE;

const BUTTONS = {
  [ACTIONS.CREATE]: { label: "Create", style: "PRIMARY" },
  [ACTIONS.USE]: { label: "Use this channel", style: "PRIMARY" },
  [ACTIONS.SKIP]: { label: "Not now", style: "SECONDARY" },
};

const button = (action, guild, label = BUTTONS[action].label) =>
  new MessageButton()
    .setCustomId([BUTTON_PREFIX, action, guild.id].join(":"))
    .setLabel(label)
    .setStyle(BUTTONS[action].style);

const title = (guild) =>
  `# super-talker in ${Util.escapeMarkdown(guild.name)}`;

const PURPOSE = `- **Purpose**: holds a usage message and the bot's settings for this server
- **Who can see it**: you, administrators and the bot. To let a role in, add it in the channel's permissions`;

const BODIES = {
  [STATUS.NONE]: () => ({
    text: `May I create a private channel named \`${CHANNEL_NAME}\`?\n${PURPOSE}\n- **Permission needed**: Manage Channels. You can remove it afterwards`,
    actions: [[ACTIONS.CREATE], [ACTIONS.SKIP]],
  }),
  [STATUS.FOREIGN]: ({ channel }) => ({
    text: `There is already a channel <#${channel.id}> named \`${CHANNEL_NAME}\`, but I did not create it. May I use it, or create a new one?\n${PURPOSE}\n- **Messages from others**: never changed or deleted`,
    actions: [
      [ACTIONS.USE],
      [ACTIONS.CREATE, "Create a new one"],
      [ACTIONS.SKIP],
    ],
  }),
  [STATUS.BLOCKED]: ({ channel, missing }) => ({
    text: `I cannot use my channel <#${channel.id}>.\n1. Give me these permissions in it: **${missing.join(", ")}**\n2. Run \`/setup\` in the server`,
  }),
  [STATUS.PUBLIC]: ({ channel }) => ({
    text: `My channel <#${channel.id}> is **visible to everyone**, so I stopped writing to it.\n1. Deny **View Channel** for @everyone in it\n2. Run \`/setup\` in the server`,
  }),
  [STATUS.READY]: ({ channel }) => ({
    text: `The channel <#${channel.id}> is set up and up to date.`,
  }),
};

/** The message for a state, with a note above it when an action failed. */
const statusMessage = (guild, state, note) => {
  const { text, actions } = BODIES[state.status](state);
  return {
    content: [title(guild), note && `> ${note}`, text].filter(Boolean).join("\n"),
    components: actions
      ? [
          new MessageActionRow().addComponents(
            actions.map(([action, label]) => button(action, guild, label))
          ),
        ]
      : [],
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

const usageText = (startedAt) => `# super-talker usage
## Commands
- \`/roll\` or \`;roll\`: 0 to 100
- \`/roll 5\` or \`;roll 5\`: 0 to 5
- \`/roll 5 10\` or \`;roll 5 10\`: 5 to 10
- \`/setup\`: check or set up this channel, **server owner only**
## Automatic
- **Deleted messages** are posted again in the same channel
- **Edited messages** of selected users get a reply with the original text
- Messages sent before the bot started are not covered
## Status
- **Version**: ${version}
- **Started**: <t:${Math.floor(startedAt / 1000)}:F>`;

/** The messages kept in the channel as [reference id, text], in order. */
const channelMessages = (startedAt) =>
  [
    [MESSAGES.WARNING, WARNING_TEXT],
    [MESSAGES.USAGE, usageText(startedAt)],
  ].map(([id, text]) => [
    id,
    `${text}\n${referenceLine(DATABASE.MESSAGE_MARKER, id)}`,
  ]);

module.exports = { statusMessage, declinedMessage, channelMessages };
