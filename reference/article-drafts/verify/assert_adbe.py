"""Assert every figure and quote in draft 52 (Adobe, fourth quarter of fiscal 2026). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, PREV, CALL, CNBC = "release.txt", "prev-release.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["Total revenue | 6,866 | 6,194 | 26,642 | 23,769", "Operating income | 2,418 | 2,261 | 9,428 | 8,706", "Net income | $ | 1,865 | $ | 1,856 | $ | 7,293 | $ | 7,130",
          "Diluted net income per share | $ | 4.80 | $ | 4.45 | $ | 18.27 | $ | 16.70", "$4.80 on a GAAP basis and $6.38 on a non-GAAP basis",
          "Shares used to compute diluted net income per share | 388 | 417", "Net cash provided by operating activities | 2,802 | 3,160",
          "Repurchases of common stock | (2,024) | (2,474)", "Adobe repurchased approximately 8.2 million shares during the quarter",
          "ARR exiting the year was $28.10 billion, representing 9.5% year-over-year growth", "$18.27 on a GAAP basis and $24.52 on a non-GAAP basis",
          "$26.64 billion in FY2026, which represents 12% year-over-year growth", "Total revenue | $7.30 billion to $7.35 billion", "Total revenue | $27.90 billion to $28.10 billion",
          "we expect ending ARR to grow approximately 3%, Creativity subscription revenue to be relatively flat year over year, Productivity subscription revenue to grow high single digits year over year and CXO subscription revenue to grow low double digits year over year",
          "Creativity subscription revenue was $11.89 billion, which represents 9% year-over-year growth", "Productivity subscription revenue was $7.49 billion, which represents 15% year-over-year growth",
          "FY26 AI-first revenue more than triples year over year to over $450 million", "senior vice president and interim CFO", "generated $10.45 billion in operating cash flow",
          "approximately $11 billion in operating cash flow"],
    PREV: ["Total Adobe ending ARR growth | 10.2% year over year", "said Shantanu Narayen, chair and CEO, Adobe"],
    CALL: ["weaker conversion", "increased scrutiny on software spend", "we will provide periodic updates on other metrics", "will provide an update at the end of the year on ARR performance",
           "We believe ARR is becoming less indicative of underlying growth and demand trends on a quarterly basis", "FY '27 is a 53-week fiscal year", "by approximately $520 million compared with a typical 52-week fiscal year",
           "non-GAAP EPS of $28 to $28.20", "Customer Experience Orchestration subscription revenue was $6.39 billion in FY '26, growing 18% year-over-year as reported",
           "We expect AI-first revenue to exceed $850 million in FY '27", "there's a lot more competition for their attention and spend", "leading AI platforms, including ChatGPT, Claude, Gemini",
           "we repurchased 34.2 million shares of our stock for $8.84 billion, reducing our shares outstanding by 7%", "$22.53 billion remaining under our share repurchase authorization"],
    CNBC: ["falling short of the LSEG consensus estimate of $29.02 billion", "ahead of the LSEG consensus estimate of $6.33 per share and $6.83 billion"],
}


def main() -> None:
    c = Check("ADBE", "52-adobe-q4-fy26-results.md", SOURCES,
              "1986 1987 1989 1990 1991 1992 1993 1994 1995 1998 1999 2000 2002 2006 2007 2009 2013 2016 2020 2021 2022 2026 2027 9 10 19 21 25 27")
    n = c.need
    c.row("Revenue", "$6,866M", "$6,194M", ch(6866, 6194))
    c.row("Operating income", "$2,418M", "$2,261M", ch(2418, 2261))
    c.row("Net income", "$1,865M", "$1,856M", ch(1865, 1856))
    c.row("Earnings per share", "$4.80", "$4.45", ch(4.80, 4.45))
    # 5.50 a year earlier: the release's reconciliation table.
    c.sources[REL].append("Non-GAAP diluted net income per share | $ | 6.38 | $ | 5.50")
    c.row("Adjusted earnings per share", "$6.38", "$5.50", ch(6.38, 5.50))
    n("ans", "Adobe's revenue rose 11% to a record $6.87 billion in the quarter to November 2026")
    n("s rev", f"a record $6,866 million, up {round(pct(6866, 6194))}% from $6,194 million a year earlier, against the $6.83 billion")
    n("s eps", f"adjusted earnings of $6.38 a share, up {round(pct(6.38, 5.50))}%, against the $6.33")
    n("s fc", "$27.90 to $28.10 billion for the year to November 2027. Analysts expected $29.02 billion")
    n("s cr", "It grew 9% this year")
    n("sh", f"earnings per share rose {round(pct(4.80, 4.45))}%")
    n("sh2", "388 million, down from 417 million a year earlier")
    n("fy", f"revenue rose {round(pct(26642, 23769))}% to $26,642 million and adjusted earnings were $24.52 a share")
    n("arr", "**$28.10 billion**, up **9.5%**. Adobe's own target was 10.2%")
    n("arr27", "to grow only about **3%** next year")
    n("g", f"$27.90 to $28.10 billion. That is {pct(27900, 26642):.1f}% to {pct(28100, 26642):.1f}% more than this year, after growth of 12%")
    n("g eps", "$28.00 to $28.20, up from $24.52")
    n("wk", f"has 53 weeks instead of 52, and Adobe says the extra week adds about **$520 million**. Without it, revenue would grow by about {pct(27900 - 520, 26642):.1f}% to {pct(28100 - 520, 26642):.1f}%")
    n("t1", "| Creativity (Photoshop, Illustrator, Premiere) | $11.89B | +9% | About flat |")
    n("t2", "| Productivity (Acrobat and PDFs) | $7.49B | +15% | High single digits |")
    n("t3", "| Customer experience (marketing software) | $6.39B | +18% | Low double digits |")
    n("q1", "$7.30 to $7.35 billion")
    assert 450 / 26642 < 0.02
    n("ai", "**$450 million** for the year, more than three times the year before, and Adobe expects more than **$850 million** next year. That is still less than 2%")
    n("cash", f"**$2,802 million** of cash in the quarter, down {-round(pct(2802, 3160))}%. For the whole year they brought in $10.45 billion, and it expects about $11 billion next year")
    n("bb", "$2,024 million buying back about 8.2 million of its shares in the quarter. Over the year it spent $8.84 billion, which cut the number of shares by 7%. It can still spend $22.53 billion")
    p, o = c.close, c.ohlc["2026-12-10"]
    sx, nx = pct(c.spx["2026-12-10"], c.spx["2026-12-09"]), pct(c.ndq["2026-12-10"], c.ndq["2026-12-09"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-09", "2026-12-10") and sx < c.move < 0
    rec = c.px["record_close"]
    assert rec[0] == "2021-11-19" == c.f["ath_date"] and c.last_day == "2026-12-21"
    below, mv = -pct(c.last, rec[1]), -c.move
    n("ans sh", f"Its shares fell {mv:.1f}% the next day, on a day the S&P 500 fell {-sx:.1f}%")
    n("s sh", f"down {mv:.1f}% on 10 December. They are {below:.1f}% below their record of November 2021")
    n("r1", f"fell {-pct(p['2026-12-09'], p['2026-12-08']):.1f}% on 9 December, before the results, to **${p['2026-12-09']:.2f}**. On 10 December they opened {-pct(o['open'], p['2026-12-09']):.1f}% lower, at ${o['open']:.2f}, but recovered most of that to close at **${o['close']:.2f}**, down **{mv:.1f}%**")
    n("r2", f"the S&P 500 fell {-sx:.1f}% and the Nasdaq Composite fell {-nx:.1f}%")
    lo = min((d for d in p if "2026-01-01" < d <= c.last_day), key=p.get)
    assert lo == "2026-06-25"
    n("r3", f"closed at **${c.last:.2f}** on 21 December, close to this year's lowest close of ${p[lo]:.2f}, on 25 June. They are down **{-c.ytd:.1f}%** this year")
    n("r4", f"at a record **${rec[1]:.2f}** on 19 November 2021, and are now **{below:.1f}%** below it")
    c.standard(43, "2016-03-17", "2026-09-10")
    assert [r["release"] for r in c.before if r["from"] != r["release"]] == ["2020-12-10", "2021-12-16", "2022-09-15"]
    n("small", f"So a {mv:.1f}% fall is a small move for Adobe on results: only {c.smaller()} of the 43 moved less")
    b = c.f["big_falls"]
    d = [e["depth_pct"] for e in b]
    assert c.f["first_bar"] == "1986-08-13" and sorted(d).index(d[-1]) == 2 and all(e["recovery_date"] for e in b[:-1])
    # ---- added in the 23 December depth pass
    c.sources.setdefault('release.txt', []).extend([
        'Income before income taxes | 2,376 | 2,264',
        'Provision for income taxes | 511 | 408',
        'Creativity subscription revenue was $3.01 billion, which represents 6% year-over-year growth',
        'Productivity subscription revenue was $1.95 billion, which represents 14% year-over-year growth',
        'CXO subscription revenue was $1.69 billion, which represents 20% year-over-year growth',
        'non-GAAP operating income was $12.00 billion',
        'Targets assume non-GAAP operating margin of ~45.0%',
    ])
    c.sources.setdefault('form-latest.txt', []).extend([
        'On April 28, 2026, we completed the acquisition of Semrush Holdings, Inc.',
        'for $1.87 billion, primarily in cash consideration',
        'search engine optimization',
    ])
    c.sources.setdefault('call-fool.txt', []).extend([
        "businesses and enterprises accounted for over 2/3 of our FY '26 book of business, growing double digits year-over-year",
        'over 1,800 customers with ARR in excess of $1 million',
        'Creative freemium MAU grew over 70% year-over-year to over 140 million',
        'we need to journey those individuals to paid plans',
        "broad-based pricing impact to both FY '25 and FY '26, and we aren't assuming a broad-based pricing action in FY '27",
        'We believe AI would be a net positive for us',
        'In some areas, AI is a headwind for us',
        "compress the gross margins maybe by 1 point in FY '27",
        '45% op margin is appropriate for the business',
        'Why keep margin flat?',
    ])
    n("x0", f'Adobe paid more tax: $511 million, up from $408 million. Before tax, its profit rose {round(pct(2376, 2264))}%')
    n("x1", '| Creativity (Photoshop, Illustrator, Premiere) | $3.01B | +6% |')
    n("x2", '| Productivity (Acrobat and PDFs) | $1.95B | +14% |')
    n("x3", '| Customer experience (marketing software) | $1.69B | +20% |')
    n("x4", 'In April Adobe paid $1.87 billion for Semrush')
    n("x5", 'grew by more than 10%. More than 1,800 customers each pay it over $1 million a year')
    n("x6", "Over 140 million people a month now use Adobe's free creative tools, up more than 70% in a year")
    assert round(12000 / 26642 * 100) == 45
    n("x8", "about 1 point off Adobe's gross margin")
    n("x9", 'adjusted operating margin at about 45%, the same as this year')
    c.finish()


if __name__ == "__main__":
    main()
