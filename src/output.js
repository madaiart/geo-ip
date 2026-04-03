const fs = require("fs/promises");
const path = require("path");
const { ensureDir, stringifyCsv } = require("./utils");

const FULL_HEADERS = [
  "input",
  "label",
  "scheme",
  "host",
  "port",
  "resolved_ip",
  "exit_ip",
  "geo_ip",
  "country",
  "region",
  "city",
  "timezone",
  "isp",
  "asn",
  "as_name",
  "as_route",
  "as_domain",
  "as_type",
  "domains",
  "connect_ok",
  "geo_lookup_ok",
  "latency_ms",
  "http_status_code",
  "status",
  "error",
];

const MINIMAL_HEADERS = [
  "input",
  "label",
  "country",
  "region",
  "timezone",
  "latency_ms",
  "status",
];

async function writeOutputs(results, outputDir) {
  await ensureDir(outputDir);

  const fullPath = path.join(outputDir, "results.csv");
  const minimalPath = path.join(outputDir, "results_minimal.csv");

  await fs.writeFile(fullPath, stringifyCsv(results, FULL_HEADERS), "utf8");
  await fs.writeFile(
    minimalPath,
    stringifyCsv(results, MINIMAL_HEADERS),
    "utf8",
  );

  return {
    fullPath,
    minimalPath,
  };
}

module.exports = {
  writeOutputs,
  FULL_HEADERS,
  MINIMAL_HEADERS,
};
