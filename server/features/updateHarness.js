const { minimumEditDistance, quoteMessage } = require("./helpers");
const { FEATURES } = require("../constants");

const VIPList = ["227954115001450496"];
// const VIPList = ["227954115001450496", "445074759693369346"];

module.exports = (oldMSG, newMSG, client, bot) => {
  if (oldMSG.author.bot || !VIPList.includes(oldMSG.author.id)) return;

  const s1 = oldMSG.content,
    s2 = newMSG.content;

  if (minimumEditDistance(s1, s2) > 3) {
    newMSG
      .reply(
        quoteMessage(
          "Hmm, if you wonder what was said, that was: ",
          oldMSG.content
        )
      )
      .catch((error) =>
        bot.monitor.onSendFailed(FEATURES.UPDATE_HARNESS, error)
      );

    const used = bot.monitor.count(FEATURES.UPDATE_HARNESS);
    console.log(`UpdateHarness triggered ${used} times`);
  }
};
