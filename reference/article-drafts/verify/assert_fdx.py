"""Assert every figure and quote in draft 54 (FedEx, quarter to September 2026). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, TENQ, CALL, CNBC = "release.txt", "form-latest.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["consolidated results for the quarter ended September 30", "Total Revenue | 22,855 | 20,432 | 12", "Express U.S. Domestic segment | $ | 14,710 | $ | 13,392 | 10",
          "Express International segment | 7,465 | 6,363 | 17", "Total Operating Income | 1,067 | 972 | 10", "Income from continuing operations | 290 | 645 | (55)",
          "Continuing operations | $ | 1.21 | $ | 2.73 | (56)", "Diluted EPS | $1.21 | $3.74 | $2.73 | $2.93", "Fuel | 1,270 | 774 | 64", "Loss on short-term investment | $5.18",
          "completed the spin-off of FedEx Freight on June 1, 2026, retaining a 19.9% ownership interest", "recognized a loss of $1.2 billion during the quarter", "totaled $3.3 billion at September 30, 2026",
          "pre-tax gain of $627 million", "completed the sale of its subsidiary FedEx Supply Chain to CMA CGM Group for a purchase price of approximately $1.4 billion", "On October 1, 2026",
          "effective January 4, 2027, FedEx parcel shipping rates will increase by an average of 5.9%", "was $8 billion, which included approximately $2.7 billion in IEEPA tariff refunds held for refund to customers",
          "completed $2.0 billion in stock repurchases", "in June through September", "$4.3 billion remained available for repurchases", "Revenue Growth | ~12% YoY | Compared to the prior forecast of ~11%",
          "$18.00 to $18.60 | Compared to the prior forecast of $16.90 to $18.10"],
    TENQ: ["Supreme Court"],
    CALL: ["which includes a 4 percentage point boost from fuel price-driven surcharge revenue", "they were not a material driver of the year-over-year change in our adjusted operating income",
           "we are required to monetize the stake within 24 months of the spin date", "driven by 4% growth in U.S. priority volume", "ground economy volume declined 4%",
           "U.S. Domestic package yield was up 7%", "International package yield increased 17%", "the fast-growing data center vertical, which supported 28% year-over-year growth in International freight revenue",
           "adjusted free cash flow outlook of approximately $4 billion", "implies a 10% revenue growth in Q4", "up 28% year-over-year"],
    CNBC: ["Earnings per share: $3.74 adjusted vs. $3.36 expected", "Revenue: $22.86 billion vs. $22.42 billion expected", "moving year-end from May 31 to Dec. 31"],
}


def main() -> None:
    c = Check("FDX", "54-fedex-september-2026-quarter-results.md", SOURCES,
              "1978 1979 1981 1982 1983 1984 1985 1987 1990 1994 1997 1998 1999 2000 2003 2007 2009 2013 2016 2018 2020 2021 2022 2024 2026 2027 1 4 13 15 21 28 29 30")
    n = c.need
    c.row("Revenue", "$22,855M", "$20,432M", ch(22855, 20432))
    c.row("Deliveries within the US", "$14,710M", "$13,392M", ch(14710, 13392))
    c.row("International", "$7,465M", "$6,363M", ch(7465, 6363))
    c.row("Operating income", "$1,067M", "$972M", ch(1067, 972))
    c.row("Net income", "$290M", "$645M", ch(290, 645))
    c.row("Earnings per share", "$1.21", "$2.73", ch(1.21, 2.73))
    c.row("Adjusted earnings per share", "$3.74", "$2.93", ch(3.74, 2.93))
    n("ans", f"FedEx's revenue rose {round(pct(22855, 20432))}% to $22.9 billion in the quarter to September 2026")
    assert 290 / 645 < 0.5
    n("s rev", "$22,855 million, up 12% from $20,432 million a year earlier, against the $22.42 billion")
    n("s adj", f"$3.74 a share, up {round(pct(3.74, 2.93))}%, against the $3.36")
    n("s ni", f"down {-round(pct(290, 645))}% to $290 million, after a $1.2 billion loss")
    n("s fc", "$18.00 to $18.60 a share for 2026, up from $16.90 to $18.10")
    assert round(4 / 12, 2) == 0.33
    n("fuel", f"added about 4 points to the 12%. Its own fuel bill rose **{round(pct(1270, 774))}%**, to $1,270 million")
    n("frt", "**19.9%** of them")
    n("frt2", "they fell by **$1.2 billion**. They were worth $3.3 billion")
    n("frt3", "That took $5.18 off earnings per share. Two other items added back part of it, including a $627 million gain")
    n("frt4", "within 24 months of the split")
    n("g1", "rose 4%, while its cheapest home delivery service, ground economy, fell 4%")
    n("g2", "7% more per parcel in the US and 17% more abroad")
    n("g3", "international freight revenue rise 28%")
    n("rate", "an average of **5.9%** on 4 January 2027")
    n("o1", "up about 12%, from about 11% before")
    n("o2", "$18.00 to $18.60, from $16.90 to $18.10 before")
    n("o3", "about $4 billion")
    n("o4", "about 10% in the final three months")
    n("cash", "**$8.0 billion** of cash at the end of September, but about **$2.7 billion**")
    n("bb", "**$2.0 billion** of its own shares between June and September, and it can still spend $4.3 billion. On 1 October it sold another business, FedEx Supply Chain, for about $1.4 billion")
    p, o = c.close, c.ohlc["2026-10-29"]
    sx = pct(c.spx["2026-10-29"], c.spx["2026-10-28"])
    assert (c.this["from"], c.this["to"]) == ("2026-10-28", "2026-10-29") and c.move > 0 > sx
    rec = c.px["record_close"]
    assert rec[0] == "2026-08-13" == c.f["ath_date"] and c.last_day == "2026-12-21"
    below = -pct(c.last, rec[1])
    n("s sh", f"up {c.move:.1f}% on 29 October. On 21 December they closed at ${c.last:.2f}, {below:.1f}% below their August record")
    n("r1", f"closed at **${p['2026-10-28']:.2f}** on 28 October, before the results. On 29 October they opened {-pct(o['open'], p['2026-10-28']):.1f}% lower, then rose to close at **${o['close']:.2f}**, up **{c.move:.1f}%**, on a day the S&P 500 fell {-sx:.1f}%")
    aft = {d: v for d, v in p.items() if "2026-10-29" < d <= c.last_day}
    hi, lo = max(aft, key=aft.get), min(aft, key=aft.get)
    assert (hi, lo) == ("2026-11-04", "2026-12-15") and abs(pct(c.last, p["2026-10-28"])) < 1
    n("r2", f"reached ${p[hi]:.2f} on 4 November, fell to ${p[lo]:.2f} on 15 December, and closed at **${c.last:.2f}** on 21 December, almost where they were before the results. That is **{below:.1f}%** below their record close of **${rec[1]:.2f}** on 13 August")
    n("r3", f"they are up **{c.f['ytd']:.1f}%** this year")
    c.standard(42, "2016-03-16", "2026-06-23")
    assert "2022-09-15" in [r["release"] for r in c.before] and all(r["from"] == r["release"] for r in c.before)
    n("small", f"So a {c.move:.1f}% rise is one of FedEx's smallest moves on results: only {c.smaller()} of the 42 were smaller")
    from datetime import date
    yrs = [(date.fromisoformat(e["recovery_date"]) - date.fromisoformat(e["peak_date"])).days / 365.25 for e in c.f["big_falls"]]
    assert c.f["first_bar"] == "1978-04-12" and sum(y > 2 for y in yrs) == 5 and 6.5 < max(yrs) < 6.7, yrs
    # ---- added in the 23 December depth pass
    c.sources.setdefault('release.txt', []).extend([
        'Operating income | $ | 946 | $ | 884 | 7',
        'Operating margin | 6.4% | 6.6%',
        'Operating income | $ | 220 | $ | 192 | 15',
        'Operating margin | 2.9 | % | 3.0 | %',
        'International domestic(2) | 1,640 | 1,846 | (11)',
    ])
    c.sources.setdefault('call-fool.txt', []).extend([
        "their international margins were 15% in Q3. They're talking about 20% in Q4. You guys were at 4%",
        "committed target of 8% operating margin in CY '29",
        'reduce our Italy domestic capacity by 20%, U.K. domestic capacity by 30%, and France by 40%',
        "$650 million in operating profit improvement in Europe by CY '29",
        'reducing lower-yielding intra-country volume',
        'so we can focus our attention on B2B by leveraging a best-in-class partner for B2C',
        'nearly 65% of eligible volume flowing through about 630 Network 2.0 optimized stations',
        'we have closed more than 260 stations',
        'nearly $1 billion of Network 2.0 and associated One FedEx savings by the end of this calendar year and a cumulative $2 billion by the end of 2027',
        '$130 million tied to higher over-the-road line-haul rates',
        '$100 million due to our recently ratified pilot agreement and $80 million in aircraft maintenance expense',
        'labor market tightening for truck drivers',
        'we forecast full year adjusted U.S. Domestic operating margin to be up year-over-year',
        'welcome Jamere Jackson, whom we announced on Monday as our next Chief Financial Officer, effective November 30',
        'he served as CFO of AutoZone',
        'automated parcel locker network',
    ])
    c.sources.setdefault('form-latest.txt', []).extend([
        'FedEx acquired a 37% ownership interest in Lux TopCo',
        'for cash consideration of €2.2 billion in connection with its investment in InPost',
    ])
    assert (round(946 / 14710 * 100, 1), round(884 / 13392 * 100, 1), round(220 / 7465 * 100, 1), round(192 / 6363 * 100, 1)) == (6.4, 6.6, 2.9, 3.0)
    n("x1", '| Deliveries within the US | $946M | $6.40, was $6.60 |')
    n("x2", '| International | $220M | $2.90, was $3.00 |')
    n("x3", "its rival UPS makes 15% there, against 4% for FedEx once one-off costs are left out. FedEx's target is an 8% margin by 2029")
    n("x4", 'by 20% in Italy, 30% in the UK and 40% in France, and expects changes in Europe to add **$650 million**')
    n("x5", f'fell {-round(pct(1640, 1846))}% in the quarter, which it says is deliberate')
    n("x6", 'paid €2.2 billion for a 37% stake')
    n("x7", 'Network 2.0. About 65% of the parcels it means to move now go through the combined sites, and it has closed more than 260 stations')
    n("x8", 'save about **$1 billion** by the end of 2026 and **$2 billion** in total by the end of 2027')
    n("x9", '**$130 million** more for trucks')
    n("x10", '**$100 million** from a new pay deal')
    n("x11", '**$80 million** more for looking after')
    n("x12", 'was due to start on 30 November')
    c.finish()


if __name__ == "__main__":
    main()
