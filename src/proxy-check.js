const dns = require("dns/promises");
const { isIpAddress, toErrorMessage } = require("./utils");
const { STATUSES } = require("./status");

async function resolveProxyHost(host) {
  if (isIpAddress(host)) {
    return host;
  }

  const result = await dns.lookup(host);
  return result.address;
}

function emptyResult(entry) {
  return {
    input: entry.input || "",
    label: entry.label || "UNGROUPED",
    scheme: entry.scheme || "http",
    host: entry.host || "",
    port: entry.port || "",
    resolved_ip: "",
    exit_ip: "",
    geo_ip: "",
    country: "",
    region: "",
    city: "",
    timezone: "",
    isp: "",
    asn: "",
    as_name: "",
    as_route: "",
    as_domain: "",
    as_type: "",
    domains: "",
    connect_ok: false,
    geo_lookup_ok: false,
    latency_ms: "",
    http_status_code: "",
    status: STATUSES.UNKNOWN,
    error: "",
  };
}

async function checkProxy(entry, config, geoLookup, logger) {
  const result = emptyResult(entry);

  if (!entry.valid) {
    return {
      ...result,
      status: STATUSES.INVALID_INPUT,
      error: entry.error || "Invalid input",
    };
  }

  try {
    result.resolved_ip = await resolveProxyHost(entry.host);
  } catch (error) {
    return {
      ...result,
      status: STATUSES.CONNECT_FAILED,
      error: `DNS lookup failed: ${toErrorMessage(error)}`,
    };
  }

  if (config.skipGeo) {
    logger.debug("proxy end", { input: entry.input });
    return {
      ...result,
      exit_ip: result.resolved_ip,
      connect_ok: true,
      status: STATUSES.OK,
    };
  }

  try {
    logger.debug("geo-only start", {
      input: entry.input,
      ipAddress: result.resolved_ip,
    });

    const startedAt = Date.now();
    const geo = await geoLookup(result.resolved_ip);
    result.latency_ms = Date.now() - startedAt;

    logger.debug("geo-only end", {
      input: entry.input,
      ipAddress: result.resolved_ip,
      ok: geo.ok,
    });

    if (!geo.ok) {
      return {
        ...result,
        exit_ip: result.resolved_ip,
        status: geo.status,
        error: geo.error || "Geo lookup failed",
        geo_lookup_ok: false,
        http_status_code: geo.httpStatusCode || "",
      };
    }

    return {
      ...result,
      exit_ip: result.resolved_ip,
      connect_ok: true,
      geo_ip: geo.data.geoIp,
      country: geo.data.country,
      region: geo.data.region,
      city: geo.data.city,
      timezone: geo.data.timezone,
      isp: geo.data.isp,
      asn: geo.data.asn,
      as_name: geo.data.asName,
      as_route: geo.data.asRoute,
      as_domain: geo.data.asDomain,
      as_type: geo.data.asType,
      domains: geo.data.domains,
      geo_lookup_ok: true,
      http_status_code: geo.httpStatusCode || "",
      status: STATUSES.OK,
    };
  } catch (error) {
    if (error.message === "Request timed out") {
      return {
        ...result,
        exit_ip: result.resolved_ip,
        status: STATUSES.TIMEOUT,
        error: error.message,
      };
    }

    return {
      ...result,
      exit_ip: result.resolved_ip,
      status: STATUSES.GEO_FAILED,
      error: toErrorMessage(error),
    };
  } finally {
    logger.debug("proxy end", { input: entry.input });
  }
}

module.exports = {
  checkProxy,
  resolveProxyHost,
};
