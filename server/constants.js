module.exports = {
  SERVICE_NAME: "super-talker",

  // How long Discord must stay disconnected before the state changes.
  DISCONNECT_DEGRADED_MS: 30 * 1000,
  DISCONNECT_ERROR_MS: 10 * 60 * 1000,

  PING_SAMPLE_MS: 20 * 1000,

  MAX_MESSAGE_LENGTH: 2000, // Discord limit for bots

  STATES: {
    STARTING: "starting",
    RUNNING: "running",
    DEGRADED: "degraded",
    ERROR: "error",
  },

  FEATURES: {
    ROLL_BOT: "rollBot",
    DELETE_CHASER: "deleteChaser",
    UPDATE_HARNESS: "updateHarness",
    REACTION_ROLES: "reactionRoles",
  },

  ROLL: {
    COMMAND: "roll",
    RANGE_OPTION: "range",
    DEFAULT_LOW: 0,
    DEFAULT_HIGH: 100,
  },

  SETUP: {
    COMMAND: "setup",
    PUBLIC_CHANNEL_OPTION: "public_channel",
  },

  REACTION_ROLES: {
    COMMAND: "reaction-role",
    SUBCOMMANDS: { ADD: "add", REMOVE: "remove", LIST: "list" },
    OPTIONS: { MESSAGE: "message", EMOJI: "emoji", ROLE: "role" },
    MAX_MESSAGES: 20, // per server, so the records stay within HISTORY_LIMIT
    MAX_EMOJIS: 20, // Discord limit for different reactions on a message
    USERS_PER_PAGE: 100, // the most Discord returns at once
    CHANNEL_PERMISSIONS: [
      "VIEW_CHANNEL",
      "READ_MESSAGE_HISTORY",
      "ADD_REACTIONS",
    ],
    // A role with any of these is never given by a reaction
    REFUSED_PERMISSIONS: [
      "ADMINISTRATOR",
      "MANAGE_GUILD",
      "MANAGE_ROLES",
      "MANAGE_CHANNELS",
      "MANAGE_WEBHOOKS",
      "MANAGE_MESSAGES",
      "MANAGE_THREADS",
      "MANAGE_NICKNAMES",
      "MANAGE_EMOJIS_AND_STICKERS",
      "MANAGE_EVENTS",
      "KICK_MEMBERS",
      "BAN_MEMBERS",
      "MODERATE_MEMBERS",
      "MUTE_MEMBERS",
      "DEAFEN_MEMBERS",
      "MOVE_MEMBERS",
      "MENTION_EVERYONE",
      "VIEW_AUDIT_LOG",
    ],
    ERRORS: {
      UNKNOWN_MEMBER: 10007,
      UNKNOWN_EMOJI: 10014,
      INVALID_EMOJI: "EMOJI_TYPE", // discord.js
    },
  },

  DATABASE: {
    CHANNEL_NAME: "super-talker-database",
    // Followed by the bot's ID in the channel topic, so renaming is safe
    TOPIC_MARKER: "super-talker-database:",
    // Start of the reference line that ends a message, see references.js
    NOTICE_MARKER: "super-talker-notice:",
    MESSAGE_MARKER: "super-talker-message:",
    MESSAGES: {
      WARNING: "warning",
      USAGE: "usage",
      SETTINGS: "settings",
      PUBLIC_USAGE: "public-usage", // in the channel the owner picked
    },
    UNKNOWN_MESSAGE_CODE: 10008, // Discord: the message was deleted
    HISTORY_LIMIT: 100, // messages searched, the most Discord returns at once
    REQUIRED_PERMISSIONS: [
      "VIEW_CHANNEL",
      "SEND_MESSAGES",
      "READ_MESSAGE_HISTORY",
    ],
    STATUS: {
      NONE: "none",
      FOREIGN: "foreign", // same name, but not made by the bot
      BLOCKED: "blocked", // the bot lacks permissions in it
      PUBLIC: "public", // everyone can see it
      READY: "ready",
    },
    DECLINED: "declined",
    BUTTON_PREFIX: "database",
    ACTIONS: {
      CREATE: "create",
      USE: "use",
      SKIP: "skip",
      STOP_PUBLIC: "stop-public",
      TURN_ON: "turn-on", // followed by one of FEATURES
      TURN_OFF: "turn-off",
    },
  },

  METRICS: {
    PING: "pingMs",
    RECONNECTS: "reconnects",
    SEND_FAILURES: "sendFailures",
  },
};
