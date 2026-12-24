const { FEATURES, ROLL } = require("../../constants");
const { parseRange, rollMessage } = require("../helpers");

module.exports = {
  // Run "npm run register" after changing this
  definition: {
    name: ROLL.COMMAND,
    description: `Roll a number, ${ROLL.DEFAULT_LOW} to ${ROLL.DEFAULT_HIGH} by default`,
    options: [
      {
        name: ROLL.RANGE_OPTION,
        description: '"5" rolls 0 to 5, "5 10" rolls 5 to 10',
        type: "STRING",
      },
    ],
  },

  run: (interaction, client, bot) => {
    const range = interaction.options.getString(ROLL.RANGE_OPTION) ?? "";
    interaction
      .reply(rollMessage(interaction.user.username, ...parseRange(range)))
      .catch((error) => bot.monitor.onSendFailed(FEATURES.ROLL_BOT, error));

    const used = bot.monitor.count(FEATURES.ROLL_BOT);
    console.log(`RollBot triggered ${used} times`);
  },
};
