const fs = require("fs/promises");
const path = require("path");
const net = require("net");
const { setTimeout: delay } = require("timers/promises");

const LOG_LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

function createLogger(level = "debug") {
  const currentLevel = LOG_LEVELS[level] ?? LOG_LEVELS.debug;

  function log(method, label, args) {
    if ((LOG_LEVELS[label] ?? LOG_LEVELS.debug) < currentLevel) {
      return;
    }

    console[method](`[${label}]`, ...args);
  }

  return {
    debug: (...args) => log("log", "debug", args),
    info: (...args) => log("log", "info", args),
    warn: (...args) => log("warn", "warn", args),
    error: (...args) => log("error", "error", args),
  };
}

function parseArgs(argv) {
  const flags = {};

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      continue;
    }

    const key = token.slice(2);
    const next = argv[index + 1];

    if (next && !next.startsWith("--")) {
      flags[key] = next;
      index += 1;
      continue;
    }

    flags[key] = "true";
  }

  return flags;
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value === "boolean") {
    return value;
  }

  const normalized = String(value).trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) {
    return true;
  }

  if (["0", "false", "no", "off"].includes(normalized)) {
    return false;
  }

  return fallback;
}

function parseInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function isIpAddress(value) {
  return net.isIP(value) !== 0;
}

function parseHostPort(value) {
  const input = String(value || "").trim();
  if (!input) {
    return { valid: false, error: "Empty proxy value" };
  }

  const colonIndex = input.lastIndexOf(":");
  if (colonIndex <= 0 || colonIndex === input.length - 1) {
    return { valid: false, error: "Expected host:port" };
  }

  const host = input.slice(0, colonIndex).trim();
  const port = Number.parseInt(input.slice(colonIndex + 1).trim(), 10);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
    return { valid: false, error: "Invalid host or port" };
  }

  return { valid: true, host, port };
}

function csvEscape(value) {
  const raw = value === undefined || value === null ? "" : String(value);
  if (raw.includes(",") || raw.includes('"') || raw.includes("\n")) {
    return `"${raw.replace(/"/g, '""')}"`;
  }

  return raw;
}

function stringifyCsv(rows, headers) {
  const lines = [headers.map(csvEscape).join(",")];
  for (const row of rows) {
    lines.push(headers.map((header) => csvEscape(row[header])).join(","));
  }
  return `${lines.join("\n")}\n`;
}

async function ensureDir(dirPath) {
  await fs.mkdir(dirPath, { recursive: true });
}

function createRateLimiter(ratePerSecond) {
  const interval = ratePerSecond > 0 ? Math.ceil(1000 / ratePerSecond) : 0;
  let nextAt = 0;

  return async function waitTurn() {
    if (interval === 0) {
      return;
    }

    const now = Date.now();
    const waitMs = Math.max(0, nextAt - now);
    nextAt = Math.max(now, nextAt) + interval;
    if (waitMs > 0) {
      await delay(waitMs);
    }
  };
}

async function runPromisePool(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (true) {
      const current = nextIndex;
      nextIndex += 1;
      if (current >= items.length) {
        return;
      }

      results[current] = await worker(items[current], current);
    }
  }

  const workers = [];
  const count = Math.max(1, Math.min(concurrency, items.length || 1));
  for (let index = 0; index < count; index += 1) {
    workers.push(runWorker());
  }

  await Promise.all(workers);
  return results;
}

function formatProxyLabel(entry) {
  return `${entry.label}:${entry.input}`;
}

function toErrorMessage(error) {
  if (!error) {
    return "";
  }

  if (typeof error === "string") {
    return error;
  }

  return error.message || String(error);
}

module.exports = {
  createLogger,
  parseArgs,
  parseBoolean,
  parseInteger,
  isIpAddress,
  parseHostPort,
  stringifyCsv,
  ensureDir,
  createRateLimiter,
  runPromisePool,
  formatProxyLabel,
  toErrorMessage,
  delay,
  path,
};
