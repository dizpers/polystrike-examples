// Poll Polystrike's authenticated Polymarket tweet-count endpoints. Node 18+ (built-in fetch).
// Run: npx tsx pollCounters.ts

const BASE = "https://polystrike.xyz/api/v1";
const ACCOUNTS = ["elon", "cruz"] as const;

interface EventData {
  event_id: number;
  event_title: string;
  real_counter: number;
  polymarket_xtracker_counter: number;
  polymarket_ui_counter: number;
  settlement_delta: number | null;
  display_delta: number | null;
  internal_delta: number | null;
}

async function fetchMeta(account: string): Promise<EventData[]> {
  const key = process.env.POLYSTRIKE_API_KEY;
  if (!key) throw new Error("Set POLYSTRIKE_API_KEY to a Data or trial key.");
  const res = await fetch(`${BASE}/meta/${account}`, {
    headers: { "X-API-Key": key }, redirect: "error",
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${account}: HTTP ${res.status}`);
  const { data } = (await res.json()) as { data: EventData[] };
  return data;
}

// Deltas are null while an event warms up.
const fmt = (v: number | null) => (v === null ? "n/a" : `${v >= 0 ? "+" : ""}${v}`);

async function main() {
  for (const account of ACCOUNTS) {
    for (const event of await fetchMeta(account)) {
      console.log(`[${account}] ${event.event_title}`);
      console.log(
        `  real: ${event.real_counter}` +
          `  oracle: ${event.polymarket_xtracker_counter}` +
          `  ui: ${event.polymarket_ui_counter}` +
          `  settlement_delta: ${fmt(event.settlement_delta)}` +
          `  display_delta: ${fmt(event.display_delta)}`,
      );
    }
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
