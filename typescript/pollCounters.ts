// Poll Polystrike's free Polymarket tweet-count endpoints. Node 18+ (built-in fetch).
// Run: npx tsx pollCounters.ts

const BASE = "https://polystrike.xyz/api/v1";
const ACCOUNTS = ["elon", "cruz"] as const;

interface EventData {
  event_id: number;
  event_title: string;
  real_counter: number;
  polymarket_xtracker_counter: number;
  polymarket_ui_counter: number;
  settlement_delta: number;
  display_delta: number;
  internal_delta: number;
}

async function fetchMeta(account: string): Promise<EventData[]> {
  const res = await fetch(`${BASE}/meta/${account}`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`${account}: HTTP ${res.status}`);
  const { data } = (await res.json()) as { data: EventData[] };
  return data;
}

for (const account of ACCOUNTS) {
  for (const event of await fetchMeta(account)) {
    console.log(`[${account}] ${event.event_title}`);
    console.log(
      `  real: ${event.real_counter}` +
        `  oracle: ${event.polymarket_xtracker_counter}` +
        `  ui: ${event.polymarket_ui_counter}` +
        `  settlement_delta: ${event.settlement_delta}` +
        `  display_delta: ${event.display_delta}`,
    );
  }
}
