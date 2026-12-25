const { DATABASE } = require("../../constants");

/**
 * Messages the bot has to find again end with a small reference line, so
 * their wording can change freely.
 */
const referenceLine = (marker, id) => `-# ${marker}${id}`;

/** The id in a message's reference line, if it has one with this marker. */
const readReference = (content, marker) => {
  const lastLine = content.split("\n").pop();
  const prefix = referenceLine(marker, "");
  return lastLine.startsWith(prefix)
    ? lastLine.slice(prefix.length)
    : undefined;
};

const withMessageReference = (text, id) =>
  `${text}\n${referenceLine(DATABASE.MESSAGE_MARKER, id)}`;

module.exports = { referenceLine, readReference, withMessageReference };
