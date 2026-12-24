const { MAX_MESSAGE_LENGTH, ROLL } = require("../constants");

const FENCE = "```";
const ELLIPSIS = "…";

module.exports = {
  // Puts content in a code block after intro, cut to fit in one message
  quoteMessage: (intro, content) => {
    const room = MAX_MESSAGE_LENGTH - intro.length - FENCE.length * 2 - 1;
    // Zero-width spaces stop backticks in the content from closing the block
    let quoted = content.replace(/`(?=`|$)/g, "`\u200b");
    if (quoted.length > room)
      quoted =
        quoted
          .slice(0, room - ELLIPSIS.length)
          .replace(/[\uD800-\uDBFF]$/, "") + ELLIPSIS; // no half emoji
    // Without the line break, a one-word first line is hidden as a language
    return `${intro}${FENCE}\n${quoted}${FENCE}`;
  },

  // "5" is 0 to 5 and "5 10" is 5 to 10; anything unusable is ignored
  parseRange: (text) => {
    const [first, second] = text.trim().split(/\s+/).map(parseFloat);
    if (Number.isFinite(first) && Number.isFinite(second))
      return [first, second];
    // ignore negative when single param
    const usable = Number.isFinite(first) && first >= 0;
    return [ROLL.DEFAULT_LOW, usable ? first : ROLL.DEFAULT_HIGH];
  },

  // Both ends are included, in either order
  rollMessage: (username, a, b) => {
    const low = Math.floor(Math.min(a, b));
    const high = Math.ceil(Math.max(a, b));
    const roll = Math.floor(Math.random() * (high - low + 1) + low);
    return `**${username}** rolled **${roll}** (${low} to ${high})`;
  },

  headerCheck: (content, target, ignoreCase = false) => {
    let length = target.length;
    let header = content.slice(0, length + 1).trim(); // avoid spaces
    if (ignoreCase)
      return (
        header.toLowerCase() === target.toLowerCase() &&
        content.slice(length).trim()
      );
    else return header === target && content.slice(length).trim();
  },

  minimumEditDistance: (s1, s2) => {
    // function from: https://www.jianshu.com/p/90af98493661
    const len1 = s1.length;
    const len2 = s2.length;
    let matrix = [];

    for (let i = 0; i <= len1; i++) {
      // 构造二维数组
      matrix[i] = new Array();
      for (let j = 0; j <= len2; j++) {
        // 初始化
        if (i == 0) matrix[i][j] = j;
        else if (j == 0) matrix[i][j] = i;
        else {
          // 进行最小值分析
          // 相同为0，不同置1
          let cost = s1[i - 1] != s2[j - 1] ? 1 : 0;

          const temp = matrix[i - 1][j - 1] + cost;

          matrix[i][j] = Math.min(
            matrix[i - 1][j] + 1,
            matrix[i][j - 1] + 1,
            temp
          );
        }
      }
    }
    return matrix[len1][len2]; //返回右下角的值
  },
};
