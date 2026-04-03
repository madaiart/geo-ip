const test = require("node:test");
const assert = require("node:assert/strict");
const { parseCsv, parseTxt, normalizeEntry } = require("../src/input");

test("parseCsv handles simple and auth rows", () => {
  const entries = parseCsv([
    "hostport,scheme,label,username,password",
    "1.2.3.4:8080,http,FIRST,user,pass",
    "5.6.7.8:3128,,SECOND,,"
  ].join("\n"));

  assert.equal(entries.length, 2);
  assert.deepEqual(entries[0], {
    valid: true,
    input: "1.2.3.4:8080",
    host: "1.2.3.4",
    port: 8080,
    scheme: "http",
    label: "FIRST",
    username: "user",
    password: "pass"
  });
  assert.equal(entries[1].scheme, "http");
  assert.equal(entries[1].label, "SECOND");
});

test("parseTxt groups entries and uses UNGROUPED before labels", () => {
  const entries = parseTxt([
    "8.8.8.8:9999",
    "",
    "SECOND",
    "33.3.3.33:333"
  ].join("\n"));

  assert.equal(entries.length, 2);
  assert.equal(entries[0].label, "UNGROUPED");
  assert.equal(entries[1].label, "SECOND");
});

test("normalizeEntry flags malformed hostport", () => {
  const entry = normalizeEntry({ hostport: "bad-value", label: "BROKEN" });

  assert.equal(entry.valid, false);
  assert.equal(entry.error, "Expected host:port");
});
