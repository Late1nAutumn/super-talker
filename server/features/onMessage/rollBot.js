const { FEATURES } = require("../../constants");
const { parseRange, rollMessage } = require("../helpers");

module.exports = (Param, MSG, client, bot) => {
  MSG.reply(rollMessage(MSG.author.username, ...parseRange(Param))).catch(
    (error) => bot.monitor.onSendFailed(FEATURES.ROLL_BOT, error)
  );

  const used = bot.monitor.count(FEATURES.ROLL_BOT);
  console.log(`RollBot triggered ${used} times`);
};
