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
  },

  ROLL: {
    COMMAND: "roll",
    MIN_OPTION: "min",
    MAX_OPTION: "max",
    DEFAULT_LOW: 0,
    DEFAULT_HIGH: 100,
  },

  METRICS: {
    PING: "pingMs",
    RECONNECTS: "reconnects",
    SEND_FAILURES: "sendFailures",
  },
};
