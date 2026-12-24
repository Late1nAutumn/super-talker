const { check } = require("../database");
const { statusMessage } = require("../database/messages");

module.exports = {
  // Run "npm run register" after changing this
  definition: {
    name: "setup",
    description: "Check or set up the bot's private channel, server owner only",
    defaultMemberPermissions: "MANAGE_GUILD", // hides it from most members
    dmPermission: false,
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
      const state = await check(guild, client, bot);
      await interaction.editReply(statusMessage(guild, state));
    } catch (error) {
      bot.monitor.onError("setup command failed", error);
      if (interaction.deferred)
        await interaction
          .editReply(`Setup failed (${error.code ?? error.name}).`)
          .catch(() => {});
    }
  },
};
