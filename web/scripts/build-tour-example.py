"""Capture the onboarding tour's example screens (lib/tour/example.server.ts).

One REAL Long-Term screen of every company we cover, saved with its date; the route cuts
each market's list out of it. A reader with no free screens left (or a plan on hold) walks
the tour on it, always under a banner that says it is an example and which day it is from.

Frozen on purpose: it is a worked example, not live data. Re-run to refresh it:
    python web/scripts/build-tour-example.py      (from the repo root, reads web/.env.local)
"""
import json
import logging
import os
import sys
import time
from concurrent.futures import ThreadPoolExecutor

WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for line in open(os.path.join(WEB, ".env.local"), encoding="utf-8"):
    line = line.strip()
    if line and not line.startswith("#") and "=" in line:
        k, v = line.split("=", 1)
        os.environ.setdefault(k, v.strip().strip('"'))
sys.path[:0] = [os.path.join(WEB, "api"), WEB]

import analyze  # noqa: E402

logging.disable(logging.CRITICAL)
sb = analyze._supabase()

# (snake_case from the engine, camelCase in lib/types.ts). No fundamentals and no pillar
# scores: the tour shows the Simple table, which reads neither.
FIELDS = [
    ("ticker", "ticker"), ("current_close", "currentClose"), ("current_drawdown_pct", "currentDrawdownPct"),
    ("current_profit_pct", "currentProfitPct"), ("typical_drawdown", "typicalDrawdown"),
    ("lower_bound", "lowerBound"), ("typical_profit", "typicalProfit"), ("upper_bound", "upperBound"),
    ("total_pullback_events", "totalPullbackEvents"), ("total_profit_events", "totalProfitEvents"),
    ("financial_health_score", "financialHealthScore"), ("valuation_score", "valuationScore"),
    ("valuation_score_raw", "valuationScoreRaw"), ("quality_factor", "qualityFactor"),
    ("valuation_zone", "valuationZone"), ("cycle_payoff_score", "cyclePayoffScore"),
    ("overall_rating", "overallRating"), ("overall_label", "overallLabel"),
]


def read_all(query):
    out, off = [], 0
    while True:
        page = query().range(off, off + 999).execute().data
        out += page
        if len(page) < 1000:
            return out
        off += 1000


stocks = {r["ticker"] for r in read_all(lambda: sb.table("stocks").select("ticker").eq("is_active", True).order("ticker"))}
members = read_all(lambda: sb.table("index_membership").select("ticker,index_id").eq("is_active", True).order("ticker"))
lists = {i: sorted({m["ticker"] for m in members if m["index_id"] == i} & stocks) for i in ("asx200", "sp500", "tsx60")}

todo = sorted(stocks)
size = min(25, analyze.MAX_TICKERS_PER_REQUEST)
chunks = [todo[i:i + size] for i in range(0, len(todo), size)]


def run(chunk):
    for attempt in range(3):
        try:
            status, body = analyze.run_analysis({"tickers": chunk, "preset": "long"})
            if status == 200:
                return body["results"]
        except Exception:
            pass
        time.sleep(2 * (attempt + 1))
    raise SystemExit(f"chunk failed: {chunk[:3]}…")


with ThreadPoolExecutor(2) as pool:
    rows = [r for part in pool.map(run, chunks) for r in part]

as_of = max(r["as_of"] for r in rows)
cell = lambda v: round(v, 2) if isinstance(v, float) else v  # noqa: E731
out = {
    "asOf": as_of,
    "cols": [c for _, c in FIELDS],
    "rows": [[cell(r[s]) for s, _ in FIELDS] for r in sorted(rows, key=lambda r: r["ticker"])],
    "lists": lists,
}
dest = os.path.join(WEB, "lib", "tour", "example-screen.json")
os.makedirs(os.path.dirname(dest), exist_ok=True)
with open(dest, "w", encoding="utf-8", newline="\n") as fh:
    json.dump(out, fh, separators=(",", ":"), ensure_ascii=False)
    fh.write("\n")
scored = {r["ticker"] for r in rows}
print(as_of, len(rows), "scored;", {k: len(set(v) & scored) for k, v in lists.items()}, os.path.getsize(dest), "bytes")
