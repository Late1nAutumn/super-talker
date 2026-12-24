const { Reporter } = require("./lib/sonar-reporter");
const { version } = require("../package.json");
const {
  SERVICE_NAME,
  DISCONNECT_DEGRADED_MS,
  DISCONNECT_ERROR_MS,
  PING_SAMPLE_MS,
  STATES,
  FEATURES,
  METRICS,
} = require("./constants");

// Raw error text may contain private data, so only the type is reported.
const errorType = (error) => String(error?.code ?? error?.name ?? "Unknown");

/**
 * Reports the bot's health to Sonar. Never pass in message content, names or
 * IDs: anyone who can read Sonar can read everything reported here.
 */
class Monitor {
  constructor(options = {}) {
    this.reporter = new Reporter(SERVICE_NAME, { version, ...options });
    this.state = STATES.STARTING;
    this.everConnected = false;
    this.disconnected = false;
    this.timers = [];
    this.counts = {};

    const counters = [
      ...Object.values(FEATURES),
      METRICS.RECONNECTS,
      METRICS.SEND_FAILURES,
    ];
    for (const name of counters) {
      this.counts[name] = 0;
      this.reporter.metric(name, 0);
    }
  }

  /** getPing: returns the Discord heartbeat latency in ms. */
  start(getPing) {
    this.reporter.start(this.state);
    setInterval(() => {
      const ping = getPing();
      // NaN or -1 until the first heartbeat is answered
      if (ping >= 0) this.reporter.metric(METRICS.PING, Math.round(ping));
    }, PING_SAMPLE_MS).unref();
  }

  count(name) {
    this.counts[name]++;
    this.reporter.metric(name, this.counts[name]);
    return this.counts[name];
  }

  onConnected() {
    this.clearTimers();
    this.disconnected = false;
    if (this.state === STATES.RUNNING) return; // a short drop, not reported

    this.setState(STATES.RUNNING);
    this.reporter.log(
      "info",
      this.everConnected ? "Discord connection recovered" : "bot started"
    );
    this.everConnected = true;
  }

  onDisconnected() {
    // One outage can emit several events, and so can the first login
    if (!this.everConnected || this.disconnected) return;
    this.disconnected = true;
    this.count(METRICS.RECONNECTS);

    this.timers = [
      setTimeout(() => {
        this.setState(STATES.DEGRADED, "disconnected from Discord");
        this.reporter.log("warning", "disconnected from Discord");
      }, DISCONNECT_DEGRADED_MS),
      setTimeout(() => {
        this.setState(STATES.ERROR, "disconnected from Discord");
      }, DISCONNECT_ERROR_MS),
    ];
  }

  onSendFailed(feature, error) {
    this.count(METRICS.SEND_FAILURES);
    this.onError("failed to send message", error, { feature });
  }

  onError(message, error, data = {}) {
    const type = errorType(error);
    this.reporter.log("error", message, { ...data, type });
    console.error(`${message}: ${type}`, data);
  }

  /** The bot cannot continue; the caller is expected to exit. */
  fail(message, error) {
    const type = errorType(error);
    this.clearTimers();
    this.reporter.log("error", message, { type });
    this.reporter.close(STATES.ERROR, `${message}: ${type}`);
    console.error(`${message}: ${type}`);
  }

  stop() {
    this.clearTimers();
    this.reporter.log("info", "bot stopped");
    this.reporter.close();
  }

  setState(state, message) {
    this.state = state;
    this.reporter.setState(state, message);
  }

  clearTimers() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
  }
}

module.exports = Monitor;
