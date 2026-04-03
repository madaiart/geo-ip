const test = require("node:test");
const assert = require("node:assert/strict");
const { parseGeoResponse } = require("../src/geoip");

test("parseGeoResponse extracts expected Country API fields", () => {
  const parsed = parseGeoResponse({
    ip: "1.1.1.1",
    location: {
      country: "US",
      region: "California",
      timezone: "-07:00"
    },
    isp: "Example ISP",
    as: {
      asn: 13335,
      name: "Cloudflare",
      route: "1.1.1.0/24",
      domain: "cloudflare.com",
      type: "Content"
    },
    domains: ["one.example", "two.example"]
  });

  assert.equal(parsed.geoIp, "1.1.1.1");
  assert.equal(parsed.country, "US");
  assert.equal(parsed.city, "");
  assert.equal(parsed.asName, "Cloudflare");
  assert.equal(parsed.domains, "one.example;two.example");
});

test("parseGeoResponse tolerates missing as and domains", () => {
  const parsed = parseGeoResponse({
    ip: "2.2.2.2",
    location: {
      country: "CO",
      region: "Bogota",
      timezone: "-05:00"
    },
    isp: "Another ISP"
  });

  assert.equal(parsed.asn, "");
  assert.equal(parsed.asDomain, "");
  assert.equal(parsed.domains, "");
});
