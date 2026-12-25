const { MAX_MESSAGE_LENGTH, REACTION_ROLES } = require("../../constants");
const { add, remove, list } = require("../reactionRoles");

const { COMMAND, SUBCOMMANDS, OPTIONS } = REACTION_ROLES;
const MORE = "\n…";

const messageOption = {
  name: OPTIONS.MESSAGE,
  description: "Link of the message: right-click it, Copy Message Link",
  type: "STRING",
  required: true,
};
const emojiOption = {
  name: OPTIONS.EMOJI,
  description: "The emoji to react with",
  type: "STRING",
  required: true,
};

/** As many whole lines as fit in one message. */
const joinLines = (lines) => {
  let text = "";
  for (const line of lines) {
    const next = text ? `${text}\n${line}` : line;
    if (next.length + MORE.length > MAX_MESSAGE_LENGTH) return text + MORE;
    text = next;
  }
  return text;
};

const answer = async ({ options, guild }, client, bot) => {
  const subcommand = options.getSubcommand();
  if (subcommand === SUBCOMMANDS.LIST)
    return joinLines(await list(guild, client));

  const link = options.getString(OPTIONS.MESSAGE);
  const emoji = options.getString(OPTIONS.EMOJI).trim();
  if (subcommand === SUBCOMMANDS.REMOVE)
    return remove(link, emoji, guild, client);
  const role = options.getRole(OPTIONS.ROLE);
  return add(link, emoji, role, guild, client, bot);
};

module.exports = {
  // Pushing to main registers a changed definition
  definition: {
    name: COMMAND,
    description: "Give roles to members who react to a message, server owner only",
    defaultMemberPermissions: "MANAGE_GUILD", // hides it from most members
    dmPermission: false,
    options: [
      {
        name: SUBCOMMANDS.ADD,
        description: "Let a reaction on a message give a role",
        type: "SUB_COMMAND",
        options: [
          messageOption,
          emojiOption,
          {
            name: OPTIONS.ROLE,
            description: "The role to give",
            type: "ROLE",
            required: true,
          },
        ],
      },
      {
        name: SUBCOMMANDS.REMOVE,
        description: "Stop a reaction from giving a role",
        type: "SUB_COMMAND",
        options: [messageOption, emojiOption],
      },
      {
        name: SUBCOMMANDS.LIST,
        description: "Show which reactions give which roles",
        type: "SUB_COMMAND",
      },
    ],
  },

  run: async (interaction, client, bot) => {
    try {
      if (interaction.user.id !== interaction.guild?.ownerId)
        return await interaction.reply({
          content: "Only the owner of the server can use this.",
          ephemeral: true,
        });

      await interaction.deferReply({ ephemeral: true });
      await interaction.editReply({
        content: await answer(interaction, client, bot),
        allowedMentions: { parse: [] },
      });
    } catch (error) {
      bot.monitor.onError("reaction role command failed", error);
      if (interaction.deferred)
        await interaction
          .editReply(`That failed (${error.code ?? error.name}).`)
          .catch(() => {});
    }
  },
};
