const https = require("https");
const { URL } = require("url");
const { STATUSES } = require("./status");
const { createRateLimiter, toErrorMessage, delay } = require("./utils");

function parseGeoResponse(payload) {
  const location = payload.location || {};
  const autonomousSystem = payload.as || {};
  const domains = Array.isArray(payload.domains) ? payload.domains : [];

  return {
    geoIp: payload.ip || "",
    country: location.country || "",
    region: location.region || "",
    city: "",
    timezone: location.timezone || "",
    isp: payload.isp || "",
    asn: autonomousSystem.asn || "",
    asName: autonomousSystem.name || "",
    asRoute: autonomousSystem.route || "",
    asDomain: autonomousSystem.domain || "",
    asType: autonomousSystem.type || "",
    domains: domains.join(";"),
  };
}

function redactApiKey(url) {
  const redacted = new URL(url.toString());
  if (redacted.searchParams.has("apiKey")) {
    redacted.searchParams.set("apiKey", "***");
  }
  return redacted.toString();
}

function requestJson(url, timeoutMs, logger) {
  const debugUrl = redactApiKey(url);

  return new Promise((resolve, reject) => {
    const startedAt = Date.now();
    logger?.debug("geo request start", { url: debugUrl, timeoutMs });

    const request = https.request(url, { method: "GET" }, (response) => {
      let body = "";
      let chunkCount = 0;
      let totalBytes = 0;

      logger?.debug("geo response headers", {
        url: debugUrl,
        statusCode: response.statusCode || 0,
      });

      response.setEncoding("utf8");
      response.on("data", (chunk) => {
        body += chunk;
        chunkCount += 1;
        totalBytes += Buffer.byteLength(chunk, "utf8");
        if (chunkCount === 1) {
          logger?.debug("geo response first chunk", {
            url: debugUrl,
            firstChunkBytes: Buffer.byteLength(chunk, "utf8"),
          });
        }
      });
      response.on("end", () => {
        logger?.debug("geo response end", {
          url: debugUrl,
          statusCode: response.statusCode || 0,
          durationMs: Date.now() - startedAt,
          chunkCount,
          totalBytes,
        });
        resolve({
          statusCode: response.statusCode || 0,
          body,
        });
      });

      response.on("aborted", () => {
        logger?.warn("geo response aborted", {
          url: debugUrl,
          statusCode: response.statusCode || 0,
        });
      });
    });

    request.setTimeout(timeoutMs, () => {
      logger?.warn("geo request timeout", { url: debugUrl, timeoutMs });
      request.destroy(new Error("Request timed out"));
    });
    request.on("error", (error) => {
      logger?.error("geo request error", {
        url: debugUrl,
        error: toErrorMessage(error),
      });
      reject(error);
    });
    request.on("close", () => {
      logger?.debug("geo request close", {
        url: debugUrl,
        durationMs: Date.now() - startedAt,
      });
    });
    request.end();
  });
}

function createGeoLookup(config, logger) {
  const waitForSlot = createRateLimiter(config.geoRpsLimit);
  logger?.debug("geo lookup initialized", {
    apiHost: "geo.ipify.org",
    rpsLimit: config.geoRpsLimit,
    retries: config.retries,
  });

  return async function lookupGeo(exitIp) {
    const url = new URL("https://geo.ipify.org/api/v2/country");
    url.searchParams.set("apiKey", config.geoApiKey);
    url.searchParams.set("ipAddress", exitIp);
    url.searchParams.set("reverseIp", config.geoReverseIp ? "1" : "0");
    url.searchParams.set(
      "escapedUnicode",
      config.geoEscapedUnicode ? "1" : "0",
    );

    let lastError = null;

    for (let attempt = 0; attempt <= config.retries; attempt += 1) {
      if (attempt > 0) {
        logger.debug("geo retry", { exitIp, attempt });
      }

      try {
        await waitForSlot();
        const response = await requestJson(url, config.timeoutMs, logger);

        if (response.statusCode === 429) {
          lastError = new Error("Geo API throttled");
          if (attempt < config.retries) {
            await delay(200 * (attempt + 1));
            continue;
          }

          return {
            ok: false,
            status: STATUSES.THROTTLED,
            error: toErrorMessage(lastError),
          };
        }

        if (response.statusCode >= 500 && response.statusCode <= 599) {
          lastError = new Error(`Geo API server error ${response.statusCode}`);
          if (attempt < config.retries) {
            await delay(200 * (attempt + 1));
            continue;
          }

          return {
            ok: false,
            status: STATUSES.GEO_FAILED,
            error: toErrorMessage(lastError),
            httpStatusCode: response.statusCode,
          };
        }

        if (response.statusCode < 200 || response.statusCode >= 300) {
          return {
            ok: false,
            status: STATUSES.GEO_FAILED,
            error: `Geo API responded with ${response.statusCode}`,
            httpStatusCode: response.statusCode,
          };
        }

        const payload = JSON.parse(response.body || "{}");
        return {
          ok: true,
          status: STATUSES.OK,
          httpStatusCode: response.statusCode,
          data: parseGeoResponse(payload),
        };
      } catch (error) {
        lastError = error;
        if (attempt < config.retries) {
          await delay(200 * (attempt + 1));
          continue;
        }
      }
    }

    return {
      ok: false,
      status: STATUSES.GEO_FAILED,
      error: toErrorMessage(lastError),
    };
  };
}

module.exports = {
  parseGeoResponse,
  createGeoLookup,
};
