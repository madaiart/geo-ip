const fs = require("fs/promises");
const path = require("path");
const { parseHostPort } = require("./utils");

function splitCsvLine(line) {
  const cells = [];
  let current = "";
  let inQuotes = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  cells.push(current.trim());
  return cells;
}

function normalizeEntry(raw) {
  const parsed = parseHostPort(raw.hostport || raw.input || "");
  const label = raw.label ? String(raw.label).trim() : "UNGROUPED";
  const input = String(raw.hostport || raw.input || "").trim();
  const scheme = String(raw.scheme || "http").trim().toLowerCase() || "http";
  const username = raw.username ? String(raw.username).trim() : "";
  const password = raw.password ? String(raw.password).trim() : "";

  if (!parsed.valid) {
    return {
      valid: false,
      input,
      label,
      scheme: scheme === "http" ? "http" : scheme,
      error: parsed.error
    };
  }

  if (scheme !== "http") {
    return {
      valid: false,
      input,
      label,
      scheme,
      error: "Only http proxies are supported in v1"
    };
  }

  return {
    valid: true,
    input,
    host: parsed.host,
    port: parsed.port,
    scheme: "http",
    label,
    username: username || undefined,
    password: password || undefined
  };
}

function parseCsv(text) {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length === 0) {
    return [];
  }

  const header = splitCsvLine(lines[0]).map((cell) => cell.toLowerCase());
  const hostportIndex = header.indexOf("hostport");

  if (hostportIndex === -1) {
    throw new Error("CSV input must include a hostport header");
  }

  return lines.slice(1).map((line) => {
    const cells = splitCsvLine(line);
    return normalizeEntry({
      hostport: cells[hostportIndex],
      scheme: cells[header.indexOf("scheme")],
      label: cells[header.indexOf("label")],
      username: cells[header.indexOf("username")],
      password: cells[header.indexOf("password")]
    });
  });
}

function parseTxt(text) {
  const lines = text.split(/\r?\n/);
  const entries = [];
  let currentLabel = "UNGROUPED";

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      continue;
    }

    const parsed = parseHostPort(trimmed);
    if (!parsed.valid) {
      currentLabel = trimmed;
      continue;
    }

    entries.push(normalizeEntry({
      hostport: trimmed,
      label: currentLabel,
      scheme: "http"
    }));
  }

  return entries;
}

async function parseInputFile(filePath) {
  const absolutePath = path.resolve(filePath);
  const content = await fs.readFile(absolutePath, "utf8");
  const extension = path.extname(absolutePath).toLowerCase();

  if (extension === ".csv") {
    return {
      format: "csv",
      entries: parseCsv(content)
    };
  }

  return {
    format: "txt",
    entries: parseTxt(content)
  };
}

module.exports = {
  parseCsv,
  parseTxt,
  parseInputFile,
  normalizeEntry
};
