const { FEATURES, ROLL } = require("../../constants");
const { rollMessage } = require("../helpers");

module.exports = {
  // Run "npm run register" after changing this
  definition: {
    name: ROLL.COMMAND,
    description: `Roll a number, ${ROLL.DEFAULT_LOW} to ${ROLL.DEFAULT_HIGH} by default`,
    options: [
      {
        name: ROLL.MAX_OPTION,
        description: `Highest number, ${ROLL.DEFAULT_HIGH} by default`,
        type: "INTEGER",
      },
      {
        name: ROLL.MIN_OPTION,
        description: `Lowest number, ${ROLL.DEFAULT_LOW} by default`,
        type: "INTEGER",
      },
    ],
  },

  run: (interaction, client, bot) => {
    const low = interaction.options.getInteger(ROLL.MIN_OPTION);
    const high = interaction.options.getInteger(ROLL.MAX_OPTION);
    interaction
      .reply(
        rollMessage(
          interaction.user.username,
          low ?? ROLL.DEFAULT_LOW,
          high ?? ROLL.DEFAULT_HIGH
        )
      )
      .catch((error) => bot.monitor.onSendFailed(FEATURES.ROLL_BOT, error));

    const used = bot.monitor.count(FEATURES.ROLL_BOT);
    console.log(`RollBot triggered ${used} times`);
  },
};
