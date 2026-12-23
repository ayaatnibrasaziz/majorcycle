"""Shared checks for the results articles written from 23 December 2026 (drafts 49 onwards).

Same method as assert_mrvl.py, in one place instead of copied per company:
  * SOURCE  - every phrase in `sources` must appear word for word in the saved document it is attributed to;
  * DERIVED - each company's own file recomputes every comparison from the raw numbers;
  * MEASURED - reactions and falls come from `earn_figures.figures()` (frozen, counting dividends); quoted share prices
    come from Nasdaq's traded history (`nasdaq-prices.json`), and the two must agree on the results day;
  * EVERY number between "## The answer" and "## Fact-check sheet" must be produced by a check or be on the short
    allowed list of dates;
  * EVERY quotation must be word for word in a saved source.

`python -I results_check.py TICKER` prints the measured lines for a draft. Each assert_<ticker>.py calls Check.
"""

from __future__ import annotations

import gzip
import json
import os
import re
import statistics
import sys
from pathlib import Path
from typing import Any

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path.insert(0, str(HERE))
MON = "January February March April May June July August September October November December".split()
NUM = r"\d+(?:,\d{3})*(?:\.\d+)?"


def norm(s: str) -> str:
    s = s.replace("\\\"", '"')
    return re.sub(r"\s+", " ", s).replace("’", "'").replace("‘", "'").replace("“", '"').replace("”", '"').replace("�", "")


def pct(a: float, b: float) -> float:
    return (a / b - 1) * 100


def ch(a: float, b: float) -> str:
    """A whole-percent change as the tables print it: +52% / −9%."""
    v = round(pct(a, b))
    return f"+{v}%" if v > 0 else f"−{abs(v)}%" if v < 0 else "0%"


def my(d: str) -> str:
    return f"{MON[int(d[5:7]) - 1]} {d[:4]}"


def dm(d: str) -> str:
    return f"{int(d[8:])} {MON[int(d[5:7]) - 1]}"


WORDS = "zero one two three four five six seven eight nine ten".split()


class Check:
    def __init__(self, tk: str, draft: str | None, sources: dict[str, list[str]], allowed: str = "") -> None:
        sys.stdout.reconfigure(encoding="utf-8")
        low = tk.lower()
        os.environ["EARN_DATA"] = str(ROOT / f"earn-dec-{low}-2026-DATA.json.gz")
        from earn_figures import figures
        self.tk, self.sources = tk, sources
        self.src = ROOT / "earn-2026-dec-b" / low
        self.f: dict[str, Any] = figures(tk)
        self.px = json.loads((self.src / "nasdaq-prices.json").read_text())
        self.close, self.ohlc = self.px["close"], self.px["ohlc"]
        with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
            full = json.load(fh)["full"]
        self.spx = {r[0]: float(r[3]) for r in full["^GSPC"]}
        self.ndq = {r[0]: float(r[3]) for r in full["^IXIC"]}
        self.want: list[tuple[str, str]] = []
        self.bad: list[tuple[str, str]] = []
        self.allowed = set(allowed.split())
        self.this = self.f["reactions"][-1]
        self.before = self.f["reactions"][:-1]
        a, b = self.this["from"], self.this["to"]
        self.move = pct(self.close[b], self.close[a])
        # A dividend between the two closes would part the traded and the dividend-counting moves; none may.
        assert abs(self.move - self.this["move"]) < 0.03, (self.move, self.this["move"])
        self.last_day = self.f["as_of"]
        self.last = self.close[self.last_day]
        self.ytd = pct(self.last, self.close["2025-12-31"])
        self.draft = HERE.parent / draft if draft else None

    # ---- what the draft must say
    def need(self, label: str, s: str) -> None:
        self.want.append((label, s))

    def row(self, name: str, now: str, then: str, change: str) -> None:
        self.need(f"row {name}", f"| {name} | {now} | {then} | {change} |")

    def rx_lines(self) -> list[str]:
        m = [r["move"] for r in self.before]
        n = len(m)
        w, b = min(self.before, key=lambda r: r["move"]), max(self.before, key=lambda r: r["move"])
        five, ten = sum(abs(v) >= 5 for v in m), sum(abs(v) >= 10 for v in m)
        flat = sum(abs(v) < 0.005 for v in m)
        up, down = sum(v >= 0.005 for v in m), sum(v <= -0.005 for v in m)
        tail = f" and were unchanged after {WORDS[flat]}" if flat else ""
        return [
            f"- The middle move, up or down, was **{statistics.median(abs(v) for v in m):.1f}%**.",
            f"- {five} of the {n} moved the shares by 5% or more, and {ten or 'none'} by 10% or more.",
            f"- The largest fall was **{abs(w['move']):.1f}%** in {my(w['release'])}.",
            f"- The largest rise was **{b['move']:.1f}%** in {my(b['release'])}.",
            f"- The shares rose after {up} of the {n}{',' if flat else ' and'} fell after {down}{tail}.",
        ]

    def fall_lines(self) -> list[str]:
        out = ["| Record close | Lowest point | Fall | Back at the record |", "|---|---|---|---|"]
        for e in self.f["big_falls"]:
            back = my(e["recovery_date"]) if e["recovery_date"] else "Not yet"
            out.append(f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {back} |")
        return out

    def smaller(self) -> int:
        return sum(abs(r["move"]) < abs(self.this["move"]) for r in self.before)

    def standard(self, n: int, first: str, last: str) -> None:
        """The two measured sections every results article has."""
        assert (len(self.before), self.before[0]["release"], self.before[-1]["release"]) == (n, first, last), (
            len(self.before), self.before[0]["release"], self.before[-1]["release"])
        self.need("rx n", f"all {n} of")
        self.need("rx span", f"from {my(first)} to {my(last)}")
        for i, x in enumerate(self.rx_lines()):
            self.need(f"rx {i}", x[2:])
        for i, x in enumerate(self.fall_lines()):
            self.need(f"falls {i}", x)
        self.need("falls n", f"have fallen {abs(self.f['fall_threshold'])}% or more {WORDS[len(self.f['big_falls'])]} times")

    # ---- the verdict
    def finish(self) -> None:
        assert self.draft
        raw = self.draft.read_text(encoding="utf-8")
        text = norm(raw[raw.index("## The answer"):raw.index("## Fact-check sheet")])
        docs = {fn: norm((self.src / fn).read_text(encoding="utf-8", errors="replace")) for fn in self.sources}
        for fn, phrases in self.sources.items():
            self.bad += [(fn, p) for p in phrases if norm(p) not in docs[fn]]
        miss = [(lbl, s) for lbl, s in self.want if norm(s) not in text]
        got = len(self.want) - len(miss)
        checked = set(re.findall(NUM, " ".join(s for _, s in self.want)))
        for n in sorted(set(re.findall(NUM, text)) - checked - self.allowed):
            miss.append(("unchecked number", n))
        corpus = " ".join(docs.values())
        for q in re.findall(r'"([^"]+)"', text):
            if len(q) >= 8 and norm(q).rstrip(",.") not in corpus:
                miss.append(("quote", f"not word for word in any saved source: {q!r}"))
        if re.search(r"(?i)yahoo|yfinance", raw):
            miss.append(("provider", "names the price provider"))
        print(f"{self.tk}: {got} of {len(self.want)} draft statements found; "
              f"{sum(len(v) for v in self.sources.values())} source phrases, {len(self.bad)} failed (as at {self.last_day})")
        for lbl, s in self.bad + miss:
            print(f"  MISSING {lbl}: {s!r}")
        sys.exit(1 if self.bad or miss else 0)


def main() -> None:
    c = Check(sys.argv[1], None, {})
    a, b = c.this["from"], c.this["to"]
    days = [d for d in c.close if d >= a][:9]
    prev = [d for d in c.close if d < a][-1]
    print(c.tk, "move", round(c.move, 2), "smaller", c.smaller(), "of", len(c.before), "| spx", round(pct(c.spx[b], c.spx[a]), 2),
          "ndq", round(pct(c.ndq[b], c.ndq[a]), 2), "| ytd", round(c.ytd, 1), "with divs", round(c.f["ytd"], 1))
    print("open", round(pct(c.ohlc[b]["open"], c.close[a]), 2), c.ohlc[b], "| day before", round(pct(c.close[a], c.close[prev]), 2))
    p = prev
    for d in days:
        print("  ", d, c.close[d], round(pct(c.close[d], c.close[p]), 2), end=";")
        p = d
    y = {d: v for d, v in c.close.items() if d >= "2026-01-01" and d <= c.last_day}
    hi, lo = max(y, key=y.get), min(y, key=y.get)
    print("\n2026 high", hi, y[hi], "low", lo, y[lo], "10y record", c.px["record_close"], "last", c.last,
          "below record", round(pct(c.last, c.px["record_close"][1]), 1), "div-counted", round(c.f["below_ath"], 1), c.f["ath_date"])
    print(len(c.before), c.before[0]["release"], c.before[-1]["release"], "first bar", c.f["first_bar"],
          "pre-market:", [r["release"] for r in c.before if r["from"] != r["release"]][:12])
    print("\n".join(c.rx_lines() + c.fall_lines()))
    k = c.f["engine"]
    print({x: k[x] for x in k if "drawdown" in x.lower() or "zone" in x.lower()})


if __name__ == "__main__":
    main()
