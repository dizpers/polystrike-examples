"""Poll Polystrike's free Polymarket tweet-count endpoints. Stdlib only.

Usage: python poll_counters.py [--watch]
"""

import json
import sys
import time
import urllib.request

BASE = "https://polystrike.xyz/api/v1"
ACCOUNTS = ("elon", "cruz")


def fetch(account: str) -> list[dict]:
    with urllib.request.urlopen(f"{BASE}/meta/{account}", timeout=10) as resp:
        return json.load(resp)["data"]


def show(account: str) -> None:
    for event in fetch(account):
        print(f"[{account}] {event['event_title']}")
        print(
            f"  real: {event['real_counter']}"
            f"  oracle: {event['polymarket_xtracker_counter']}"
            f"  ui: {event['polymarket_ui_counter']}"
            f"  settlement_delta: {event['settlement_delta']:+d}"
            f"  display_delta: {event['display_delta']:+d}"
        )


if __name__ == "__main__":
    watch = "--watch" in sys.argv
    while True:
        for account in ACCOUNTS:
            show(account)
        if not watch:
            break
        time.sleep(60)  # free tier: 100 requests/hour — stay well under it
