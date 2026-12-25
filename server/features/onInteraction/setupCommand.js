const { SETUP } = require("../../constants");
const { check, usePublicChannel } = require("../database");
const { statusMessage } = require("../database/messages");

module.exports = {
  // Run "npm run register" after changing this
  definition: {
    name: SETUP.COMMAND,
    description: "Check or set up the bot's private channel, server owner only",
    defaultMemberPermissions: "MANAGE_GUILD", // hides it from most members
    dmPermission: false,
    options: [
      {
        name: SETUP.PUBLIC_CHANNEL_OPTION,
        description: "Show the commands everyone can use in this channel",
        type: "CHANNEL",
        channelTypes: ["GUILD_TEXT", "GUILD_NEWS"],
      },
    ],
  },

  run: async (interaction, client, bot) => {
    const { guild } = interaction;
    try {
      if (interaction.user.id !== guild?.ownerId)
        return await interaction.reply({
          content: "Only the owner of the server can use this.",
          ephemeral: true,
        });

      await interaction.deferReply({ ephemeral: true });
      const chosen = interaction.options.getChannel(SETUP.PUBLIC_CHANNEL_OPTION);
      const channel = chosen && guild.channels.cache.get(chosen.id);
      const state = channel
        ? await usePublicChannel(channel, guild, client, bot)
        : await check(guild, client, bot);
      await interaction.editReply(statusMessage(guild, state, state.note));
    } catch (error) {
      bot.monitor.onError("setup command failed", error);
      if (interaction.deferred)
        await interaction
          .editReply(`Setup failed (${error.code ?? error.name}).`)
          .catch(() => {});
    }
  },
};
