const { FEATURES, ROLL } = require("../../constants");
const { rollMessage } = require("../helpers");

module.exports = (Param, MSG, client, bot) => {
  var low = ROLL.DEFAULT_LOW,
    high = ROLL.DEFAULT_HIGH,
    param = Param.trim();
  if (param) {
    var space = param.indexOf(" ");
    if (space === -1) {
      var number = parseFloat(param);
      if (Number.isFinite(number) && number >= 0) high = number; // ignore negative when single param
    } else {
      var p1 = parseFloat(param.slice(0, space).trim()),
        p2 = parseFloat(param.slice(space).trim());
      if (Number.isFinite(p1)) {
        if (Number.isFinite(p2)) {
          low = p1;
          high = p2;
        } else if (p1 >= 0) high = p1;
      }
    }
  }
  MSG.reply(rollMessage(MSG.author.username, low, high)).catch((error) =>
    bot.monitor.onSendFailed(FEATURES.ROLL_BOT, error)
  );

  const used = bot.monitor.count(FEATURES.ROLL_BOT);
  console.log(`RollBot triggered ${used} times`);
};
