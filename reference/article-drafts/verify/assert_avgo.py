"""Assert every figure and quote in draft 49 (Broadcom, fourth quarter of fiscal 2026). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, PREV, TENK, CALL, CNBC = "release.txt", "prev-release.txt", "form-latest.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["fourth quarter and fiscal year ended November 1, 2026", "Revenue | $ | 35,442 | $ | 18,015 | +97 | %",
          "Operating income | $ | 19,436 | $ | 7,508 | +159 | %", "Net income | $ | 15,719 | $ | 8,518 | +85 | %",
          "Earnings per common share - diluted | $ | 3.22 | $ | 1.74 | +85 | % | $ | 3.91 | $ | 1.95 | +101 | %",
          "Free cash flow | $ | 13,344 | $ | 7,466 | +79 | %",
          "Semiconductor solutions | $ | 26,534 | 75 | % | $ | 11,072 | 61 | % | +140 | %",
          "Infrastructure software | 8,908 | 25 | 6,943 | 39 | +28 | %",
          "Provision for (benefit from) income taxes | 2,936 | 2,187 | (1,649) | 6,789 | (397)",
          "Revenue | $ | 106,531 | $ | 63,887 | +67 | %", "Net income | $ | 45,466 | $ | 23,126 | +97 | %",
          "Free cash flow | $ | 45,281 | $ | 26,914 | +68 | %", "AI semiconductor revenue of $22.3 billion increased 245% year-over-year",
          "we expect AI semiconductor revenue of $26.0 billion", "First quarter revenue guidance of approximately $38.7 billion",
          "First quarter non-GAAP operating income guidance of approximately 66 percent",
          "cash and cash equivalents at the end of the fiscal quarter were $28.6 billion",
          "Quarterly common stock dividend increased by 11 percent from the prior quarter to $0.72 per share",
          "aggregate share repurchases of up to $20 billion of its common stock through December 31, 2027",
          "cash dividend of $0.65 per share, totaling $3.1 billion"],
    PREV: ["PALO ALTO, Calif. – September 2, 2026", "we expect AI semiconductor revenue to accelerate to $21.7 billion",
           "Fourth quarter revenue guidance of approximately $34.8 billion"],
    TENK: ["our top five end customers, the entity composition of which varied between periods, accounted for approximately 50% and 40% of our revenue for fiscal years 2026 and 2025",
           "Direct sales to one semiconductor solutions customer, which is a distributor, accounted for 49% and 32% of our revenue for fiscal years 2026 and 2025",
           "In October 2026, we entered into an arrangement with an SPE", "In June 2026, we entered into an agreement to provide RVGs related to 5-year leases of AI racks",
           "whereby we guarantee the remaining lease obligation if both the lessee defaults and the value of the AI rack assets is insufficient to cover the remaining lease obligation",
           "liability is determined based on 72.5% of the outstanding amounts owed", "liability is determined based on 85% of the outstanding amounts owed",
           "The maximum potential liability under the RVGs is capped at $43 billion", "The maximum potential liability under the RVGs is capped at $29 billion",
           "our maximum potential liability under the RVGs was $1.5 billion", "2028 | 96,499 | 789", "Total | $ | 130,471 | $ | 3,660",
           "unconditional purchase commitments to purchase goods, primarily inventory"],
    CALL: ["there are just 5 frontier model builders with top-tier state-of-the-art LLMs", "we, Broadcom, are engaged with all 5 of them",
           "XPU revenue grew 270% year-over-year and represented approximately 75% of our AI revenue",
           "we shipped 3 XPUs in high-volume production for 3 customers", "4 different XPUs in high-volume production to 4 of our frontier model customers",
           "Q4 revenue of $4.3 billion was up 3% sequentially", "server storage and enterprise networking were up year-on-year, offset by a decline in wireless and broadband",
           "Q4 revenue of $8.9 billion was up 28% year-on-year, above our guidance of $8.7 billion",
           "we are raising our AI revenue guidance to $125 billion, up from our prior guidance of $115 billion",
           "driven by AI growth of 188% to $58 billion", "we forecast revenue of $30.1 billion", "infrastructure software revenue of approximately $8.6 billion",
           "gross margin was 73% of revenue in the quarter", "we expect our Q1 consolidated gross margin to be approximately 71%",
           "this reflects the increasing mix of XPUs with their increasing memory content", "AI semiconductor revenue of $22.3 billion represented 63% of total revenue",
           "extended vendor financing to 2 customers in the form of residual value guarantees", "Our exposure is purely contingent",
           "would be triggered only in unlikely circumstances", "decline over the underlying 5-year lease term",
           "Our exposure was $1.5 billion at November 1, 2026, and is expected to be approximately $50 billion at the end of fiscal 2027",
           "we repaid $2.3 billion of debt", "we spent $1.8 billion to repurchase 5.8 million shares", "Free cash flow grew 68% year-on-year to $45.3 billion"],
    CNBC: ["Revenue: $35.44 billion vs. $34.88 billion expected", "EPS: $3.91 adjusted vs. $3.81 expected",
           "topping the $37.2 billion average estimate, according to LSEG", "beating the $21.3 billion average estimate, according to StreetAccount"],
}


def main() -> None:
    c = Check("AVGO", "49-broadcom-q4-fy26-results.md", SOURCES, "2009 2011 2012 2016 2020 2021 2022 2023 2024 2025 2026 2027 2028 1 2 3 5 9 10 11 17 21")
    n = c.need
    c.row("Revenue", "$35,442M", "$18,015M", ch(35442, 18015))
    c.row("Chips", "$26,534M", "$11,072M", ch(26534, 11072))
    c.row("Software", "$8,908M", "$6,943M", ch(8908, 6943))
    c.row("Operating income", "$19,436M", "$7,508M", ch(19436, 7508))
    c.row("Net income", "$15,719M", "$8,518M", ch(15719, 8518))
    c.row("Earnings per share", "$3.22", "$1.74", ch(3.22, 1.74))
    c.row("Adjusted earnings per share", "$3.91", "$1.95", ch(3.91, 1.95))
    n("ans", "Broadcom's revenue almost doubled to a record $35.4 billion in the quarter to October 2026, as sales of its AI chips rose 245%, and it forecast $38.7 billion for the next quarter")
    n("s rev", f"a record $35,442 million, up {round(pct(35442, 18015))}% from $18,015 million a year earlier, against the $34.88 billion")
    assert round(22.3 / 35.442 * 100) == 63
    n("s ai", "$22.3 billion, up 245%, against the $21.3 billion analysts expected (StreetAccount). That is 63% of everything")
    n("s fc", "about $38.7 billion for the quarter to January, double a year earlier, against the $37.2 billion analysts expected (LSEG). It includes $26 billion of AI chips")
    n("s rvg", "from $1.5 billion to about $50 billion within a year")
    n("tax", "a tax **benefit** of $1,649 million; this time it had a tax charge of $2,936 million")
    n("adj", "doubled, and came in above the $3.81 analysts expected")
    n("fy", f"revenue rose {round(pct(106531, 63887))}% to $106,531 million and net income rose {round(pct(45466, 23126))}% to $45,466 million")
    n("xpu", "revenue grew 270% and made up about 75% of its AI revenue")
    n("other", "$4.3 billion, up 3% on the quarter before")
    n("sw", "$8.9 billion, up 28%, above the $8.7 billion it had forecast")
    assert round(30.1 + 8.6, 1) == 38.7
    n("g", "about **$38.7 billion**, up 100% on a year earlier, made up of $30.1 billion from chips and $8.6 billion from software")
    assert 125 / 58 > 2
    n("g ai", "to **$125 billion**, from $115 billion. It was $58 billion in the year just finished, so that would be more than double")
    assert 35.442 > 34.8 and 22.3 > 21.7
    n("beat", "In September it had forecast revenue of $34.8 billion and AI chip revenue of $21.7 billion")
    assert round(25722 / 35442 * 100) == 73 and round(23551 / 35442 * 100) == 66
    n("gm", "about **71%** next quarter, down from 73%")
    n("om", "an adjusted operating margin of 66%")
    n("rvg now", "Broadcom's exposure was **$1.5 billion** on 1 November")
    n("rvg next", "it expects about **$50 billion** by the end of its 2027 financial year")
    n("rvg cap", "caps the two guarantees at **$29 billion** and **$43 billion**")
    n("fcf", "was $45.3 billion for the whole year")
    n("top5", "about **50%** of its revenue in the year, up from about 40% the year before")
    n("dist", "were **49%** of revenue, up from 32%")
    n("pc", "**$130.5 billion**, of which $96.5 billion falls in its 2028 financial year")
    n("cash", f"**$13,344 million** in the quarter, up {round(pct(13344, 7466))}%. It paid $3.1 billion in dividends, spent $1.8 billion buying back its own shares and repaid $2.3 billion of debt. It ended the quarter with $28.6 billion")
    n("div", "by 11%, to **$0.72** a share, and its board approved up to **$20 billion**")
    assert round(pct(0.72, 0.65)) == 11
    # prices
    p, o = c.close, c.ohlc["2026-12-10"]
    sx, nx = pct(c.spx["2026-12-10"], c.spx["2026-12-09"]), pct(c.ndq["2026-12-10"], c.ndq["2026-12-09"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-09", "2026-12-10") and sx < 0 > nx
    n("ans sh", f"Its shares rose {c.move:.1f}% the next day, while the S&P 500 fell {-sx:.1f}%")
    rec = c.px["record_close"]
    assert rec[0] == "2026-06-02" == c.f["ath_date"] and c.last_day == "2026-12-21"
    below = -pct(c.last, rec[1])
    n("s sh", f"up {c.move:.1f}% on 10 December, on a day the S&P 500 fell {-sx:.1f}%. They are {below:.1f}% below their June record")
    n("r1", f"closed at **${p['2026-12-09']:.2f}** on 9 December, before the results. On 10 December they opened {pct(o['open'], p['2026-12-09']):.1f}% higher, rose as high as ${o['high']:.2f}, up {pct(o['high'], p['2026-12-09']):.1f}%, and gave most of that back to close at **${o['close']:.2f}**, up **{c.move:.1f}%**")
    n("r2", f"the S&P 500 fell {-sx:.1f}% and the Nasdaq Composite fell {-nx:.1f}%")
    n("r3", f"rose {pct(p['2026-12-11'], p['2026-12-10']):.1f}% on 11 December and {pct(p['2026-12-17'], p['2026-12-16']):.1f}% on 17 December, and closed at **${c.last:.2f}** on 21 December, **{pct(c.last, p['2026-12-09']):.1f}%** higher")
    low = min((d for d in p if "2026-06-02" < d <= c.last_day), key=p.get)
    # The lowest CLOSE; the draft quotes the close on 5 November.
    assert low == "2026-11-05"
    n("r4", f"at a record **${rec[1]:.2f}** on 2 June. It reported results after the close on 3 June, and the next day they fell {-pct(p['2026-06-04'], p['2026-06-03']):.1f}%. By 5 November they were at **${p[low]:.2f}**, {-pct(p[low], rec[1]):.1f}% below the record")
    n("r5", f"up **{c.ytd:.1f}%** on the year and **{below:.1f}%** below that record")
    c.standard(43, "2016-03-03", "2026-09-02")
    assert [r["release"] for r in c.before if r["from"] != r["release"]] == ["2022-05-26"]
    n("small", f"So a {c.move:.1f}% rise is a small move for Broadcom on results: only {c.smaller()} of the 43 moved less")
    assert c.f["first_bar"] == "2009-08-06"
    d = [e["depth_pct"] for e in c.f["big_falls"]]
    assert sorted(d).index(d[-1]) == 2 and all(e["recovery_date"] for e in c.f["big_falls"][:-1])
    from datetime import date
    span = [(date.fromisoformat(e["recovery_date"]) - date.fromisoformat(e["peak_date"])).days for e in c.f["big_falls"][:-1]]
    assert 140 < min(span) < 160 and 500 < max(span) < 550, span
    c.finish()


if __name__ == "__main__":
    main()
