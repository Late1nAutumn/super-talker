const { FEATURES } = require("../constants");
const { isEnabled } = require("./database");
const { quoteMessage } = require("./helpers");

module.exports = async (MSG, client, bot) => {
  if (MSG.partial || MSG.author.bot) return; // partial: from before the start
  if (!(await isEnabled(MSG.guild, FEATURES.DELETE_CHASER, client, bot)))
    return;

  const { channelId, content, createdTimestamp } = MSG;
  const userId = MSG.author.id;

  const intro = `The following message from <@${userId}> posted ${new Date(
    createdTimestamp
  ).toLocaleString("zh-CN", {
    timeZone: "America/New_York",
    timeZoneName: "short",
  })} has just been deleted. What a <:ilt_gou3:944716319570423838>\n`;

  const channel = client.channels.cache.get(channelId);
  channel
    .send(quoteMessage(intro, content))
    .catch((error) => bot.monitor.onSendFailed(FEATURES.DELETE_CHASER, error));

  const used = bot.monitor.count(FEATURES.DELETE_CHASER);
  console.log(`DeleteChaser triggered ${used} times`);
};
