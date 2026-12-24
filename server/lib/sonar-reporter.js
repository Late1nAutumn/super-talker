"use strict";
/**
 * Report a service's state to Sonar. SDK version 1.0.0
 *
 * Copy this single file into any Node.js 16+ project; it has no dependencies.
 * Do not edit the copy: replace it with a newer one from sonar-sdk instead.
 *
 *   const { Reporter } = require("./sonar-reporter");
 *   const sonar = new Reporter("my-bot");
 *   sonar.start();                      // state "running", then heartbeats
 *   sonar.metric("jobs_done", 12);
 *   sonar.log("info", "job finished", { job: "backup" });
 *   sonar.setState("degraded", "reconnecting");
 *   sonar.close();                      // state "stopped", on shutdown
 *
 * File errors never throw, so a machine without Sonar needs no special case.
 * The latest one is kept in `lastError`. Wrong arguments do throw.
 */
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const SDK_VERSION = "1.0.0";
const BASE_DIR = "/var/lib/sonar/services";
const SCHEMA_VERSION = 1;
const FILE_MODE = 0o640; // Group read lets Sonar in; nobody else can look.
const DEFAULT_TTL_SECONDS = 60;
const MAX_TTL_SECONDS = 7 * 24 * 3600;
const HEARTBEATS_PER_TTL = 3;
const MAX_EVENTS_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_LENGTH = 4096;
const NAME_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const STATES = ["starting", "running", "degraded", "error", "stopping", "stopped"];
const LEVELS = ["debug", "info", "warning", "error"];

function now() {
  return new Date().toISOString();
}

/** Start time of a process, which lets Sonar notice a reused PID. */
function startTicks(pid) {
  try {
    const stat = fs.readFileSync(`/proc/${pid}/stat`, "utf8");
    return Number(stat.slice(stat.lastIndexOf(")") + 2).split(" ")[19]);
  } catch {
    return null;
  }
}

function checkValue(name, value) {
  const valid = ["string", "boolean"].includes(typeof value) || Number.isFinite(value);
  if (!valid) throw new TypeError(`${name} must be a finite number, string or boolean`);
}

class Reporter {
  #dir;
  #ttl;
  #status;
  #timer = null;

  /**
   * ttl: seconds without a heartbeat before Sonar shows "stale".
   * pid: null omits the process check, which containers need because their
   * PIDs differ from the host's.
   */
  constructor(name, { ttl = DEFAULT_TTL_SECONDS, version = "", pid = process.pid, baseDir = BASE_DIR } = {}) {
    if (!NAME_PATTERN.test(name)) throw new TypeError("invalid service name");
    if (!(ttl > 0 && ttl <= MAX_TTL_SECONDS)) throw new TypeError("invalid ttl");
    this.lastError = null;
    this.#dir = path.join(baseDir, name);
    this.#ttl = ttl;
    this.#status = {
      schema: SCHEMA_VERSION,
      state: "starting",
      message: "",
      version,
      started_at: now(),
      heartbeat_ttl_seconds: ttl,
      metrics: {},
    };
    if (pid !== null) {
      this.#status.pid = pid;
      this.#status.pid_start_ticks = startTicks(pid);
    }
  }

  /** Report "running" (or another state) and keep sending heartbeats. */
  start(state = "running", message = "") {
    this.setState(state, message);
    clearInterval(this.#timer);
    this.#timer = setInterval(() => this.beat(), (this.#ttl * 1000) / HEARTBEATS_PER_TTL);
    this.#timer.unref(); // Never keeps the process alive.
  }

  setState(state, message = "") {
    if (!STATES.includes(state)) throw new TypeError(`state must be one of ${STATES.join(", ")}`);
    this.#status.state = state;
    this.#status.message = String(message).slice(0, MAX_TEXT_LENGTH);
    this.beat();
  }

  /** Takes effect with the next heartbeat. */
  metric(name, value) {
    checkValue(name, value);
    this.#status.metrics[name] = value;
  }

  /** Write the status atomically, so Sonar never reads half a file. */
  beat() {
    this.#status.heartbeat_at = now();
    const temp = path.join(this.#dir, `.status-${crypto.randomBytes(6).toString("hex")}`);
    this.#attempt(() => {
      try {
        fs.writeFileSync(temp, JSON.stringify(this.#status), { flag: "wx", mode: FILE_MODE });
        fs.chmodSync(temp, FILE_MODE); // The umask may have removed group read.
        fs.renameSync(temp, path.join(this.#dir, "status.json"));
      } catch (error) {
        fs.rmSync(temp, { force: true });
        throw error;
      }
    });
  }

  /** Never log secrets: anyone holding a Sonar token can read these. */
  log(level, message, data = {}) {
    if (!LEVELS.includes(level)) throw new TypeError(`level must be one of ${LEVELS.join(", ")}`);
    for (const [name, value] of Object.entries(data)) checkValue(name, value);
    const event = { time: now(), level, message: String(message).slice(0, MAX_TEXT_LENGTH), data };
    const file = path.join(this.#dir, "events.jsonl");
    this.#attempt(() => {
      const { O_WRONLY, O_CREAT, O_APPEND, O_NOFOLLOW = 0 } = fs.constants;
      const fd = fs.openSync(file, O_WRONLY | O_CREAT | O_APPEND | O_NOFOLLOW, FILE_MODE);
      let full;
      try {
        fs.fchmodSync(fd, FILE_MODE);
        fs.writeSync(fd, JSON.stringify(event) + "\n");
        full = fs.fstatSync(fd).size >= MAX_EVENTS_BYTES;
      } finally {
        fs.closeSync(fd);
      }
      if (full) fs.renameSync(file, `${file}.1`);
    });
  }

  /** Stop the heartbeats and report the final state. */
  close(state = "stopped", message = "") {
    clearInterval(this.#timer);
    this.#timer = null;
    this.setState(state, message);
  }

  #attempt(action) {
    try {
      action();
      this.lastError = null;
    } catch (error) {
      this.lastError = error; // Reporting problems must not break the service.
    }
  }
}

module.exports = { Reporter, SDK_VERSION };
