#!/usr/bin/env node

const path = require("path");
const { loadConfig } = require("./config");
const { parseInputFile } = require("./input");
const { createGeoLookup } = require("./geoip");
const { writeOutputs } = require("./output");
const { createLogger, runPromisePool } = require("./utils");
const { checkProxy } = require("./proxy-check");

async function main() {
  const config = loadConfig();
  const logger = createLogger(config.logLevel);

  if (config.geoOnly === false) {
    logger.warn("proxy-check mode is disabled; running in geo-only mode");
  }

  if (!config.input) {
    throw new Error("Missing required flag: --input");
  }

  if (!config.skipGeo && !config.geoApiKey) {
    throw new Error("GEO_IPIFY_API_KEY is required unless --skip-geo is used");
  }

  const inputPath = path.resolve(config.input);
  logger.debug("input file detected", { inputPath });

  const parsed = await parseInputFile(inputPath);
  logger.debug("parsed entries count", {
    count: parsed.entries.length,
    format: parsed.format,
  });

  const geoLookup = createGeoLookup(config, logger);
  const results = await runPromisePool(
    parsed.entries,
    config.concurrency,
    (entry) => checkProxy(entry, config, geoLookup, logger),
  );

  const output = await writeOutputs(results, config.outputDir);
  logger.debug("output files written", output);
  logger.info(`Wrote ${results.length} results to ${config.outputDir}`);
}

main().catch((error) => {
  console.error("[error]", error.message || error);
  process.exitCode = 1;
});
