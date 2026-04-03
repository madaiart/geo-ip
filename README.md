# proxy-checker

`proxy-checker` is a lean Node.js CLI that reads `host:port` entries from CSV or TXT, resolves each host, performs Geo.ipify country lookups directly from your machine, and writes both full and minimal CSV outputs.

## What It Does

- Reads proxy input from `.csv` or `.txt`
- Normalizes entries into a small internal model
- Resolves entry hostnames before lookup
- Performs direct Geo.ipify requests (geo-only path)
- Processes entries concurrently with a simple worker pool
- Limits Geo.ipify requests to a configurable requests-per-second ceiling
- Writes `results.csv` and `results_minimal.csv`

## Install

```bash
npm install
```

## Environment Setup

Copy `.env.example` into `.env` and fill in `GEO_IPIFY_API_KEY`.

```env
GEO_IPIFY_API_KEY=
DEFAULT_CONCURRENCY=20
DEFAULT_TIMEOUT_MS=12000
GEO_REVERSE_IP=0
GEO_ESCAPED_UNICODE=1
GEO_RPS_LIMIT=50
LOG_LEVEL=debug
```

CLI flags override environment variables. Environment variables override built-in defaults.

## CLI Usage

```bash
node src/main.js --input ./examples/proxies.csv --output-dir ./out
node src/main.js --input ./examples/proxies.txt --concurrency 10 --timeout-ms 8000
node src/main.js --input ./examples/proxies.csv --skip-geo
node src/main.js --input ./examples/proxies.txt --geo-only
```

Supported flags:

- `--input`
- `--output-dir`
- `--concurrency`
- `--timeout-ms`
- `--retries`
- `--geo-reverse-ip`
- `--geo-escaped-unicode`
- `--geo-rps-limit`
- `--skip-geo`
- `--geo-only` (enabled by default; direct Geo.ipify lookup from your machine for each entry host/IP)

## Input Formats

### CSV

Minimal:

```csv
hostport
1.2.3.4:8080
```

With labels:

```csv
hostport,scheme,label
1.2.3.4:8080,http,FIRST
```

With auth (accepted but not used in geo-only mode):

```csv
hostport,scheme,label,username,password
1.2.3.4:8080,http,FIRST,user,pass
```

### TXT Grouped

```text
FIRST
8.8.8.8:9999
8.8.4.4:8080

SECOND
33.3.3.33:333
```

Any non-empty line that does not match `host:port` becomes the current label. Proxies before any label are assigned `UNGROUPED`.

## Output Files

The CLI writes:

- `results.csv`
- `results_minimal.csv`

Minimal output shape:

```csv
input,country,region,city,latency_ms,status
1.2.3.4:8080,US,California,,312,ok
```

The Geo.ipify Country API does not return `city`, so `city` is intentionally left empty.

## Sample Files

Sample inputs and output examples are included in [`examples/proxies.csv`](/home/madai/Documents/Projects/geo-ip/examples/proxies.csv), [`examples/proxies.txt`](/home/madai/Documents/Projects/geo-ip/examples/proxies.txt), [`examples/results.csv`](/home/madai/Documents/Projects/geo-ip/examples/results.csv), and [`examples/results_minimal.csv`](/home/madai/Documents/Projects/geo-ip/examples/results_minimal.csv).

## Tests

```bash
npm test
```
