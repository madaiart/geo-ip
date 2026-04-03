const STATUSES = Object.freeze({
  OK: "ok",
  TIMEOUT: "timeout",
  CONNECT_FAILED: "connect_failed",
  GEO_FAILED: "geo_failed",
  INVALID_INPUT: "invalid_input",
  AUTH_REQUIRED: "auth_required",
  UNAUTHORIZED: "unauthorized",
  THROTTLED: "throttled",
  UNKNOWN: "unknown"
});

function normalizeStatus(value) {
  return Object.values(STATUSES).includes(value) ? value : STATUSES.UNKNOWN;
}

function statusFromProxyCode(statusCode, hadCredentials) {
  if (statusCode !== 407) {
    return STATUSES.CONNECT_FAILED;
  }

  return hadCredentials ? STATUSES.UNAUTHORIZED : STATUSES.AUTH_REQUIRED;
}

module.exports = {
  STATUSES,
  normalizeStatus,
  statusFromProxyCode
};
