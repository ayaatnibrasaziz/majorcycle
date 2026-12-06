"""Freeze a company we do not cover from Nasdaq's traded prices, plus the two US indices from our own data.

    python -I freeze_nasdaq.py <TICKER> <nasdaq-hist.csv> <out.json.gz> <as_of>

Only for a company that has never paid a dividend or split since the first bar used: then traded
prices are the adjusted prices, and the file has the same shape freeze_earn.py writes, so
earn_figures.py reads it unchanged. The script refuses a series with a gap against the S&P 500's
trading days, because a missing session would silently skip a reaction.
"""
from __future__ import annotations

import csv
import datetime as dt
import gzip
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
tk, src, out, as_of = sys.argv[1], Path(sys.argv[2]), Path(sys.argv[3]), sys.argv[4]
rows = []
with src.open(encoding="utf-8") as fh:
    for r in csv.DictReader(line for line in fh if not line.startswith("#")):
        d = dt.datetime.strptime(r["date"], "%m/%d/%Y").date().isoformat()
        if d <= as_of:
            rows.append([d, float(r["high"]), float(r["low"]), float(r["close"])])
rows.sort()
tmp = Path(tempfile.gettempdir()) / "freeze-idx.json.gz"
env = {**os.environ, "EARN_TICKERS": "^GSPC,^IXIC", "EARN_DATA": str(tmp)}
subprocess.run([sys.executable, "-I", str(HERE / "freeze_earn.py"), as_of], env=env, check=True)
with gzip.open(tmp, "rt", encoding="utf-8") as fh:
    idx = json.load(fh)
days = [r[0] for r in idx["full"]["^GSPC"] if r[0] >= rows[0][0]]
have = {r[0] for r in rows}
missing = [d for d in days if d not in have]
extra = sorted(have - set(days))
if missing or extra or rows[-1][0] != as_of:
    sys.exit(f"{tk}: missing {missing[:10]} extra {extra[:10]} last {rows[-1][0]}")
full = {tk: rows, **idx["full"]}
with gzip.open(out, "wt", encoding="utf-8") as fh:
    json.dump({"as_of": as_of, "full": full, "source": {tk: f"Nasdaq traded prices, {src.name}"}}, fh)
print(f"wrote {out.name}: " + ", ".join(f"{t} {len(v)} bars" for t, v in full.items()))
