"""Assert every figure and quote in draft 51 (Micron, first quarter of fiscal 2027). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, PREV, TENQ, CALL, CNBC = "release.txt", "prev-release.txt", "form-latest.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["first quarter of fiscal 2027, which ended December 3, 2026", "Revenue | $ | 63,613 | $ | 54,229 | $ | 13,643",
          "Percent of revenue | 86.7 | % | 86.8 | % | 56.0 | %", "Operating income | 52,763 | 43,751 | 6,136", "Net income | 47,211 | 37,701 | 5,240",
          "Diluted earnings per share | 41.19 | 32.87 | 4.60 | 39.93 | 33.34 | 4.77", "Revenue | $ | 20,909 | $ | 16,283 | $ | 5,284",
          "Revenue | $ | 20,892 | $ | 18,002 | $ | 2,379", "Revenue | $ | 13,485 | $ | 13,114 | $ | 4,255", "Revenue | $ | 8,323 | $ | 6,824 | $ | 1,720",
          "Revenue | $68.0 billion ± $1.5 billion", "Gross margin | Approximately 87%", "$43.50 ± $1.00", "capital expenditures, net(2) were $11.73 billion",
          "adjusted free cash flow(2) was $36.52 billion", "restricted cash of $119.15 billion", "Net cash provided by operating activities | 48,248",
          "authorized a $36.00 billion increase"],
    PREV: ["Revenue | $61.5 billion ± $1.5 billion"],
    TENQ: ["Sales of DRAM products increased 330% primarily due to an approximate 250% increase in average selling prices and a low-20% range increase in bit shipments",
           "Sales of NAND products increased 505% primarily due to an approximate 420% increase in average selling prices and a mid-teens percentage range increase in bit shipments",
           "Sales of DRAM products increased 17% primarily due to an approximate 10% increase in average selling prices", "a low-20% range increase in average selling prices and a low-single-digit percentage range decrease",
           "remaining performance obligations was $172 billion. Approximately one-fourth of the remaining performance obligations are expected to be recognized as revenue over the next twelve months",
           "take-or-pay agreements, with binding commitments", "the majority of the strategic customer agreements having pricing that is subject to minimum and maximum bands",
           "No shares were repurchased in the first quarter of 2027", "from December 9, 2026 through December 17, 2026, we repurchased 25 million shares of common stock for $19.12 billion",
           "our total remaining authorization was $52.04 billion"],
    CALL: ["We still see supply-demand conditions remaining tight in calendar 2027 and 2028", "We are sold out of HBM for calendar 2027, with pricing and volumes finalized",
           "Demand in consumer end markets has softened in the near term", "smartphone units to decline in the high-teens percentage range in calendar 2026, weaker than our prior expectations",
           "In PC, we expect units to decline in the low double-digit percentage range annually in calendar 2026 and 2027", "we had 29 SCAs, up from the 19 reported last quarter end",
           "RPO reflects committed volumes at minimum pricing", "increased to $41 billion at the end of fiscal Q1, the vast majority of which are cash deposits",
           "pleased to have announced yesterday a set of strategic agreements with Apple", "approximately $8.5 billion in direct financial commitments", "Apple's in-house 5G cellular modems",
           "with production expected to begin in 2028", "initial wafer output from ID1 in mid-calendar 2027"],
    CNBC: ["Earnings per share: $39.93 adjusted vs. $38.34 expected", "Revenue: $63.61 billion vs. $62.12 billion expected", "had expected $67.64 billion in revenue",
           "analyst Ben Bajarin of Creative Strategies", "The concern right now for everybody remains what happens in 2028?", "Memory is notorious for its boom-and-bust cycles"],
}


def main() -> None:
    c = Check("MU", "51-micron-q1-fy27-results.md", SOURCES,
              "1984 1986 1993 1995 1996 2000 2008 2016 2019 2022 2024 2025 2026 2027 2028 3 5 9 12 16 17 18 20 21 25 30")
    n = c.need
    for name, a, b in [("Revenue", 63613, 13643), ("Cloud memory", 20909, 5284), ("Core data centre", 20892, 2379), ("Mobile and computers", 13485, 4255),
                       ("Cars and embedded", 8323, 1720), ("Operating income", 52763, 6136), ("Net income", 47211, 5240)]:
        c.row(name, f"${a:,}M", f"${b:,}M", ch(a, b))
    c.row("Earnings per share", "$41.19", "$4.60", ch(41.19, 4.60))
    c.row("Adjusted earnings per share", "$39.93", "$4.77", ch(39.93, 4.77))
    n("ans", f"Micron's revenue rose {round(pct(63613, 13643))}% to a record $63.6 billion in the quarter to early December 2026")
    n("ans g", "it forecast $68.0 billion for the next quarter. Both beat analysts' estimates")
    n("s rev", "a record $63,613 million, up from $13,643 million a year earlier, against the $62.12 billion")
    n("s px", "rose about 250% in a year. The amount it sold rose by a little over 20%")
    assert 8.9 < 47211 / 5240 < 9.1 and round(47211 / 63613 * 100) == 74
    n("s ni", "net income of $47,211 million, nine times what it was a year earlier. Micron kept 74 cents of every dollar")
    n("s fc", "$68.0 billion for the quarter to early March, give or take $1.5 billion, against the $67.64 billion")
    n("gm", "was **86.7%**, against 56.0% a year earlier. That was almost the same as the quarter before, when it was 86.8%")
    n("dram", "| DRAM | +330% | up about 250% | up by a low-20s percentage |")
    n("nand", "| NAND | +505% | up about 420% | up by a mid-teens percentage |")
    n("qoq", "DRAM prices were up about 10%")
    n("g", "$68.0 billion, give or take $1.5 billion. Its forecast for this quarter was $61.5 billion, and it reported $63.6 billion")
    n("g gm", "about 87%, the same as now")
    n("g eps", "$43.50, give or take $1.00")
    n("sca", "It had **29** of these agreements at the end of the quarter, up from 19 three months earlier")
    n("rpo", "at least **$172 billion** in future sales, based on minimum prices")
    n("dep", "**$41 billion** in financial commitments")
    n("aapl", "a deal worth about $8.5 billion with Apple")
    n("cash", "**$48.2 billion** of cash in the quarter. After $11.7 billion spent on factories and equipment, $36.5 billion was left. It ended the quarter with $119.15 billion")
    n("bb", "between 9 and 17 December, it bought **25 million** shares for **$19.12 billion**. On 17 December its board approved another **$36 billion**, leaving $52.04 billion")
    n("bb h", "$19 billion of buybacks in nine days")
    p, o = c.close, c.ohlc["2026-12-18"]
    sx, nx = pct(c.spx["2026-12-18"], c.spx["2026-12-17"]), pct(c.ndq["2026-12-18"], c.ndq["2026-12-17"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-17", "2026-12-18") and c.move < 0 and sx > 0 < nx
    rec = c.px["record_close"]
    assert rec[0] == "2026-06-25" == c.f["ath_date"] and c.last_day == "2026-12-21"
    below, mv = -pct(c.last, rec[1]), -c.move
    n("ans sh", f"Its shares fell {mv:.1f}% the next day")
    n("s sh", f"down {mv:.1f}% on 18 December. They are still up {c.ytd:.1f}% this year, and {below:.1f}% below their June record")
    n("r1", f"rose {pct(p['2026-12-17'], p['2026-12-16']):.1f}% on 17 December, before its results, to **${p['2026-12-17']:.2f}**. On 18 December they opened {-pct(o['open'], p['2026-12-17']):.1f}% lower, at **${o['open']:.2f}**, and closed at **${o['close']:.2f}**, down **{mv:.1f}%**. The S&P 500 rose {sx:.1f}% and the Nasdaq Composite rose {nx:.1f}%")
    n("r1b", f"On 21 December they slipped to **${c.last:.2f}**")
    y = [d for d in p if "2026-01-01" < d <= c.last_day]
    lo, nov = min(y, key=p.get), min((d for d in y if d > rec[0]), key=p.get)
    assert (lo, nov) == ("2026-01-05", "2026-11-20") and 3.8 < rec[1] / p[lo] < 4 and pct(p[nov], rec[1]) < -50
    n("r2", f"closed at ${p[lo]:.2f} on 5 January and almost quadrupled to a record **${rec[1]:,.2f}** on 25 June. By 20 November they had halved, to **${p[nov]:.2f}**. They then rose {pct(p['2026-12-17'], p[nov]):.1f}% in four weeks")
    n("r3", f"up **{c.ytd:.1f}%** this year, and **{below:.1f}%** below that record")
    c.standard(43, "2016-03-30", "2026-09-30")
    assert all(r["from"] == r["release"] for r in c.before)
    n("usual", f"So a {mv:.1f}% fall is a little more than usual for Micron: {c.smaller()} of the 43 moves were smaller")
    b = c.f["big_falls"]
    assert c.f["first_bar"] == "1984-06-01" and max(b, key=lambda e: e["depth_pct"]) is b[-1] and b[2]["recovery_date"][:7] == "2022-01" and b[2]["peak_date"][:7] == "2000-07"
    n("long", f"After July 2000 the shares lost {-b[2]['depth_pct']:.1f}% of their value and did not get back to that record until January 2022, more than 21 years later")
    c.finish()


if __name__ == "__main__":
    main()
