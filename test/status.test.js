const test = require("node:test");
const assert = require("node:assert/strict");
const { STATUSES, normalizeStatus, statusFromProxyCode } = require("../src/status");

test("normalizeStatus keeps valid values", () => {
  assert.equal(normalizeStatus("ok"), STATUSES.OK);
  assert.equal(normalizeStatus("unexpected"), STATUSES.UNKNOWN);
});

test("statusFromProxyCode distinguishes auth states", () => {
  assert.equal(statusFromProxyCode(407, false), STATUSES.AUTH_REQUIRED);
  assert.equal(statusFromProxyCode(407, true), STATUSES.UNAUTHORIZED);
  assert.equal(statusFromProxyCode(502, true), STATUSES.CONNECT_FAILED);
});
