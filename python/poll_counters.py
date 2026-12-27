"""Poll Polystrike's authenticated Polymarket tweet-count endpoints. Stdlib only.

Usage: python poll_counters.py [--watch]
"""

import json
import os
import sys
import time
import urllib.request

BASE = "https://polystrike.xyz/api/v1"
ACCOUNTS = ("elon", "cruz")


def fetch(account: str) -> list[dict]:
    key = os.environ.get("POLYSTRIKE_API_KEY")
    if not key:
        raise SystemExit("Set POLYSTRIKE_API_KEY to a Data or trial key.")
    # An explicit User-Agent is required — the default Python-urllib UA
    # is rejected by the CDN with a 403.
    req = urllib.request.Request(
        f"{BASE}/meta/{account}",
        headers={"User-Agent": "polystrike-examples/1.0"},
    )
    req.add_unredirected_header("X-API-Key", key)
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.load(resp)["data"]


def fmt(value: int | None) -> str:
    # Counters and deltas are null while an event is warming up.
    return f"{value:+d}" if value is not None else "n/a"


def show(account: str) -> None:
    for event in fetch(account):
        print(f"[{account}] {event['event_title']}")
        print(
            f"  real: {event['real_counter']}"
            f"  oracle: {event['polymarket_xtracker_counter']}"
            f"  ui: {event['polymarket_ui_counter']}"
            f"  settlement_delta: {fmt(event['settlement_delta'])}"
            f"  display_delta: {fmt(event['display_delta'])}"
        )


if __name__ == "__main__":
    watch = "--watch" in sys.argv
    while True:
        for account in ACCOUNTS:
            show(account)
        if not watch:
            break
        time.sleep(60)
