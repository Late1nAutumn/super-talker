const { REACTION_ROLES } = require("../../constants");

const CUSTOM_EMOJI = /^<a?:\w+:(\d+)>$/;
const MESSAGE_LINK =
  /^<?https:\/\/(?:\w+\.)?discord(?:app)?\.com\/channels\/(\d+)\/(\d+)\/(\d+)>?$/;
const VARIATION_SELECTORS = /\uFE0F/g; // Discord does not always send them

/** The id of a custom emoji or the character itself, used to compare emojis. */
const emojiKey = ({ id, name }) =>
  id ?? (name ?? "").replace(VARIATION_SELECTORS, "");

/** The same key from what someone typed. */
const typedEmojiKey = (text) =>
  emojiKey({ id: text.match(CUSTOM_EMOJI)?.[1], name: text });

const showEmoji = (key, client) => {
  if (!/^\d{10,}$/.test(key)) return key;
  return client.emojis.cache.get(key)?.toString() ?? `<:emoji:${key}>`;
};

const parseMessageLink = (text) => {
  const [, guildId, channelId, messageId] = text.trim().match(MESSAGE_LINK) ?? [];
  return messageId && { guildId, channelId, messageId };
};

/** Why the bot must not or cannot give this role, if there is a reason. */
const roleProblem = (role, guild) => {
  if (!role) return "the role no longer exists";
  if (role.id === guild.id) return "everyone already has this role";
  if (role.managed) return "the role belongs to a bot or an integration";
  if (role.permissions.any(REACTION_ROLES.REFUSED_PERMISSIONS))
    return "the role can moderate or manage the server, so nobody should get it by a reaction";
  const { me } = guild.members;
  if (!me.permissions.has("MANAGE_ROLES"))
    return "I need the Manage Roles permission. Turn it on in Server Settings > Roles > my role";
  if (role.comparePositionTo(me.roles.highest) >= 0)
    return "my role must be above it. Drag my role higher in Server Settings > Roles";
};

module.exports = {
  emojiKey,
  typedEmojiKey,
  showEmoji,
  parseMessageLink,
  roleProblem,
};
