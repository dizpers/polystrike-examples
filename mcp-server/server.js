#!/usr/bin/env node
// Polystrike MCP server — a local stdio server over the public Polystrike REST API
// (https://polystrike.xyz/docs/). Free-tier endpoints need no key; PRO endpoints
// read the optional POLYSTRIKE_API_KEY environment variable.
// Run: npm install && node mcp-server/server.js

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE = "https://polystrike.xyz/api/v1";
const USER_AGENT =
  "polystrike-mcp/1.0 (+https://github.com/dizpers/polystrike-examples)";

const server = new McpServer({ name: "polystrike", version: "1.0.0" });

async function apiGet(path, params = {}) {
  const url = new URL(BASE + path);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  const headers = { "User-Agent": USER_AGENT, Accept: "application/json" };
  if (process.env.POLYSTRIKE_API_KEY) headers["x-api-key"] = process.env.POLYSTRIKE_API_KEY;
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  const body = await res.text();
  if (res.status === 401 || res.status === 402 || res.status === 403) {
    throw new Error(
      `HTTP ${res.status}: this endpoint requires a PRO API key. Set the POLYSTRIKE_API_KEY ` +
        `environment variable (see https://polystrike.xyz/tweet-count-api) or use the ` +
        `free-tier tools instead. Response: ${body.slice(0, 500)}`,
    );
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
      "while an event is warming up). Free tier, no API key needed. Call this first to discover " +
      "active markets and event IDs before using get_predictions or get_trading_signals. " +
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
      "Use it to understand posting pace and to verify what is being counted. The free tier " +
      "returns the latest 15 posts and ignores pagination; with a PRO key (POLYSTRIKE_API_KEY " +
      "environment variable) limit can go up to 100 and offset paginates. Read-only.",
    inputSchema: {
      account: accountParam,
      limit: z
        .number()
        .int()
        .min(1)
        .max(100)
        .optional()
        .describe(
          "Number of posts to return, 1-100 (default 15). Values above 15 require a PRO key; " +
            "the free tier caps at the latest 15.",
        ),
      offset: z
        .number()
        .int()
        .min(0)
        .optional()
        .describe("Pagination offset, 0 or greater (default 0). PRO only; ignored on the free tier."),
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
    title: "Get market predictions",
    description:
      "Get Monte Carlo forecast data for the active tweet-count markets of a tracked account. " +
      "The free tier (no key) returns a limited view; a PRO key (POLYSTRIKE_API_KEY environment " +
      "variable) adds forecast percentiles (p5/p50/p95), per-bucket model probabilities, and " +
      "posting velocity/sleep-schedule fields. Use this for market analysis; for concrete " +
      "buy/sell recommendations use get_trading_signals instead. Read-only.",
    inputSchema: { account: accountParam },
  },
  run(({ account }) => apiGet(`/prediction/${account}`)),
);

server.registerTool(
  "get_trading_signals",
  {
    title: "Get trading signals",
    description:
      "Get actionable BUY/SELL signals with Kelly-criterion bet sizing for a tracked account's " +
      "tweet-count markets. Each signal carries its strategy context, e.g. BUY TWO_BUCKET " +
      "(predicted bucket plus lower adjacent) or BUY SINGLE_BUCKET (high-conviction single bet), " +
      "and a suggested stake for the given bankroll. Requires a PRO API key in the " +
      "POLYSTRIKE_API_KEY environment variable; without one the call fails with HTTP 402 and an " +
      "explanatory message. Informational only — this tool never places orders and is not " +
      "financial advice.",
    inputSchema: {
      account: accountParam,
      bankroll: z
        .number()
        .min(1)
        .max(1_000_000)
        .optional()
        .describe(
          "Bankroll in USD used for Kelly bet sizing, 1-1,000,000. If omitted, the API's " +
            "default bankroll setting is used.",
        ),
      only_with_signals: z
        .boolean()
        .optional()
        .describe("If true, return only events that currently have a BUY or SELL signal (default false)."),
    },
  },
  run(({ account, bankroll, only_with_signals }) =>
    apiGet(`/signals/${account}`, { bankroll, only_with_signals }),
  ),
);

server.registerTool(
  "get_crypto_metadata",
  {
    title: "Get crypto market metadata",
    description:
      "Get metadata for Polystrike's tracked crypto prediction markets (market IDs and basic " +
      "market info). Free tier, no API key required. The data array is empty when no crypto " +
      "markets are currently tracked. For the main tweet-count markets use get_market_metadata.",
    inputSchema: {},
  },
  run(() => apiGet("/meta/crypto")),
);

server.registerTool(
  "analyze_portfolio",
  {
    title: "Analyze wallet portfolio",
    description:
      "Analyze a Polymarket wallet's open positions across the active Elon tweet-count markets, " +
      "with a model-based expected-value assessment per position. Elon markets only. Requires a " +
      "PRO API key (POLYSTRIKE_API_KEY environment variable); fails with HTTP 402 without one. " +
      "Read-only: it inspects publicly visible positions and returns analysis — it never places " +
      "or modifies orders.",
    inputSchema: {
      wallet: z
        .string()
        .describe("Ethereum address of the Polymarket wallet to analyze, hex '0x...' format."),
      bankroll: z
        .number()
        .min(1)
        .max(1_000_000)
        .optional()
        .describe(
          "Optional bankroll in USD (1-1,000,000) for Kelly position-sizing suggestions; " +
            "if omitted, sizing recommendations are not included.",
        ),
    },
  },
  run(({ wallet, bankroll }) => apiGet("/portfolio/elon", { wallet, bankroll })),
);

server.registerTool(
  "get_rebalancing_recommendations",
  {
    title: "Get rebalancing recommendations",
    description:
      "Get concrete rebalancing actions (ADD_MORE or TRIM, with USD amounts) for a Polymarket " +
      "wallet's positions in the active Elon tweet-count markets, based on current model signals. " +
      "Only positions whose suggested adjustment exceeds the threshold are returned. Elon markets " +
      "only. Requires a PRO API key (POLYSTRIKE_API_KEY environment variable); fails with HTTP 402 " +
      "without one. Read-only — returns recommendations, never executes trades.",
    inputSchema: {
      wallet: z
        .string()
        .describe("Ethereum address of the Polymarket wallet to analyze, hex '0x...' format."),
      bankroll: z
        .number()
        .min(1)
        .max(1_000_000)
        .describe("Bankroll in USD for Kelly position sizing, 1-1,000,000. Required."),
      threshold: z
        .number()
        .min(1)
        .max(100)
        .optional()
        .describe(
          "Minimum adjustment size in USD for a recommendation to be included, 1-100 (default 5).",
        ),
    },
  },
  run(({ wallet, bankroll, threshold }) =>
    apiGet("/portfolio/elon/rebalancing", { wallet, bankroll, threshold }),
  ),
);

server.registerTool(
  "check_health",
  {
    title: "Check API health",
    description:
      "Check that the Polystrike API is up and responding; returns a status payload with a " +
      "server timestamp. Free tier, no API key required. Use to verify connectivity before " +
      "assuming other tools are failing for data reasons.",
    inputSchema: {},
  },
  run(() => apiGet("/health")),
);

const transport = new StdioServerTransport();
await server.connect(transport);
