#!/usr/bin/env node
// Polystrike MCP server — a local stdio server over the public Polystrike REST API
// (https://polystrike.xyz/docs/). Live data tools
// read the POLYSTRIKE_API_KEY environment variable.
// Run: npm install && node mcp-server/server.js

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE = "https://polystrike.xyz/api/v1";
const USER_AGENT =
  "polystrike-mcp/1.0 (+https://github.com/dizpers/polystrike-examples)";

const server = new McpServer({ name: "polystrike", version: "1.0.1" });

async function apiGet(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  const headers = { "User-Agent": USER_AGENT, Accept: "application/json" };
  if (process.env.POLYSTRIKE_API_KEY) headers["x-api-key"] = process.env.POLYSTRIKE_API_KEY;
  const res = await fetch(url, { redirect: "error", headers, signal: AbortSignal.timeout(15_000) });
  const body = await res.text();
  if (res.status === 401 || res.status === 402 || res.status === 403) {
    throw new Error(`HTTP ${res.status}. Set POLYSTRIKE_API_KEY to a valid Data or trial key. See https://polystrike.xyz/#pricing`);
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${body.slice(0, 500)}`);
  return body;
}

const asResult = (text) => ({ content: [{ type: "text", text }] });
const asError = (err) => ({
  content: [{ type: "text", text: String(err?.message ?? err) }],
  isError: true,
});
const run = (fn) => async (args) => {
  try {
    return asResult(await fn(args ?? {}));
  } catch (err) {
    return asError(err);
  }
};

const accountParam = z
  .enum(["elon", "cruz", "trump"])
  .describe(
    "Tracked account: 'elon' (Elon Musk on X), 'cruz' (Ted Cruz on X), or " +
      "'trump' (Donald Trump on Truth Social).",
  );

server.registerTool(
  "get_market_metadata",
  {
    title: "Get tweet-count market metadata",
    description:
      "Get live metadata for the active Polymarket tweet-count markets of one tracked account. " +
      "Returns one entry per active market with its event_id, title, and three live counters: " +
      "real_counter (Polystrike's independent 60-second count), polymarket_xtracker_counter " +
      "(the official XTracker count that settlement pays out on), and polymarket_ui_counter " +
      "(the number shown in Polymarket's UI), plus the deltas between them (deltas are null " +
      "while an event is warming up). Requires a Data or trial key. Call this first to discover " +
      "active markets and event IDs before using get_predictions. " +
      "Read-only; makes a single HTTPS request to polystrike.xyz.",
    inputSchema: { account: accountParam },
  },
  run(({ account }) => apiGet(`/meta/${account}`)),
);

server.registerTool(
  "get_recent_tweets",
  {
    title: "Get recent posts",
    description:
      "Get the most recent captured posts for a tracked account, newest first, with per-post " +
      "metadata including whether each post counts toward the active tweet-count markets. " +
      "Use it to understand posting pace and to verify what is being counted. Requires a Data or trial key. Read-only.",
    inputSchema: {
      account: accountParam,
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe(
          "Number of posts to return, 1-100 (default 15). Offset paginates.",
        ),
      offset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Pagination offset, 0 or greater (default 0)."),
    },
  },
  run(({ account, limit, offset }) =>
    apiGet(account === "trump" ? "/meta/trump/posts" : `/meta/${account}/tweets`, {
      limit,
      offset,
    }),
  ),
);

server.registerTool(
  "get_predictions",
  {
    title: "Get market bucket prices",
    description: "Read live counters and bucket prices for one account. Requires a Data or trial key. No forecasts.",
    inputSchema: { account: accountParam },
  },
  run(({ account }) => apiGet(`/prediction/${account}`)),
);

server.registerTool(
  "get_crypto_metadata",
  {
    title: "Get crypto market metadata",
    description:
      "Get metadata for Polystrike's tracked crypto prediction markets (market IDs and basic " +
      "market info). Public, no key needed. The data array is empty when no crypto " +
      "markets are currently tracked. For the main tweet-count markets use get_market_metadata.",
    inputSchema: {},
  },
  run(() => apiGet("/meta/crypto")),
);

server.registerTool(
  "check_health",
  {
    title: "Check API health",
    description:
      "Check that the Polystrike API is up and responding; returns a status payload with a " +
      "server timestamp. Public, no key needed. Use to verify connectivity before " +
      "assuming other tools are failing for data reasons.",
    inputSchema: {},
  },
  run(() => apiGet("/health")),
);

const transport = new StdioServerTransport();
await server.connect(transport);
