# Polystrike MCP and post-count API

Read live counters, posts and bucket prices for Elon Musk, Ted Cruz and Donald Trump on Polymarket.
**Live data requires a paid Data key or an active three-day trial key.** There is no permanent free plan.
Check [current pricing and availability](https://polystrike.xyz/pricing.json).
The hosted MCP endpoint is https://polystrike.xyz/mcp. Only health and experimental crypto metadata
are keyless MCP tools. REST also offers authorized x402 payments on eligible routes.
Neither the examples nor MCP sign payments.

Use your secret manager to supply `POLYSTRIKE_API_KEY` at runtime. Never paste the key into a config file.
Check public connectivity without a key.

```bash
curl -fsS https://polystrike.xyz/api/v1/health
```

Example response from an authenticated request to `GET /api/v1/meta/elon`.

```json
{
  "timestamp": 1783363631650,
  "data": [
    {
      "event_id": 666466,
      "event_title": "Elon Musk # tweets July 6 - July 8, 2026?",
      "polymarket_xtracker_counter": 41,
      "real_counter": 44,
      "polymarket_ui_counter": 41,
      "settlement_delta": 3,
      "display_delta": 3,
      "internal_delta": 0
    }
  ]
}
```

## Examples

| Example | What it does |
|---|---|
| [`python/poll_counters.py`](python/poll_counters.py) | Poll both accounts, print counters + deltas (stdlib only) |
| [`typescript/pollCounters.ts`](typescript/pollCounters.ts) | Same in TypeScript / Node 18+ |
| [`mcp/claude_desktop_config.json`](mcp/claude_desktop_config.json) | Connect Claude Desktop to the hosted MCP server |
| [`mcp-server/server.js`](mcp-server/server.js) | Local MCP server over the public REST API (Node 20+) |

## Local MCP server

[`mcp-server/server.js`](mcp-server/server.js) is a stdio MCP server that wraps the
public REST API — the same tools as the hosted server, runnable locally:

```bash
npm install && node mcp-server/server.js
```

Use `get_market_metadata`, `get_recent_tweets` and `get_predictions` with a Data or trial key.
The historical name `get_predictions` returns counters and bucket prices. Forecasts, trading signals and
portfolio tools have been retired. Use `check_health` or `get_crypto_metadata` without a key.
The [public archive](https://polystrike.xyz/api/v1/bulk/manifest) lists historical files.

[API docs](https://polystrike.xyz/docs/) · [OpenAPI](https://polystrike.xyz/openapi-public.json) ·
[MCP setup](https://polystrike.xyz/docs/guides/mcp-setup/)

The MIT licence covers the example code. See [data terms](https://polystrike.xyz/terms) for the API.
