const path = require("path");
const dotenv = require("dotenv");
const { parseArgs, parseBoolean, parseInteger } = require("./utils");

dotenv.config();

function loadConfig(argv = process.argv.slice(2)) {
  const flags = parseArgs(argv);

  const config = {
    input: flags.input || "",
    outputDir: path.resolve(flags["output-dir"] || process.cwd()),
    concurrency: parseInteger(
      flags.concurrency,
      parseInteger(process.env.DEFAULT_CONCURRENCY, 20),
    ),
    timeoutMs: parseInteger(
      flags["timeout-ms"],
      parseInteger(process.env.DEFAULT_TIMEOUT_MS, 12000),
    ),
    retries: parseInteger(flags.retries, 2),
    geoReverseIp: parseBoolean(
      flags["geo-reverse-ip"],
      parseBoolean(process.env.GEO_REVERSE_IP, false),
    ),
    geoEscapedUnicode: parseBoolean(
      flags["geo-escaped-unicode"],
      parseBoolean(process.env.GEO_ESCAPED_UNICODE, true),
    ),
    geoRpsLimit: parseInteger(
      flags["geo-rps-limit"],
      parseInteger(process.env.GEO_RPS_LIMIT, 50),
    ),
    skipGeo: parseBoolean(flags["skip-geo"], false),
    geoOnly: parseBoolean(flags["geo-only"], true),
    logLevel: process.env.LOG_LEVEL || "debug",
    geoApiKey: process.env.GEO_IPIFY_API_KEY || "",
  };

  return config;
}

module.exports = {
  loadConfig,
};
