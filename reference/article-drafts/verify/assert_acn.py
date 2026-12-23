"""Assert every figure and quote in draft 56 (Accenture, first quarter of fiscal 2027). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, PREV, TENQ, CALL, CNBC = "release.txt", "prev-release.txt", "form-latest.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["Revenues | $ | 19,436,395 | 100.0 | % | $ | 18,742,125", "Business optimization costs | — | 0.0 | % | 307,541", "OPERATING INCOME | 3,337,548 | 17.2 | % | 2,873,698", "NET INCOME | 2,487,898 | 12.8 | % | 2,241,896",
          "Diluted | $ | 4.06 | $ | 3.54", "First Quarter Fiscal 2026 Adjusted EPS | $3.94", "Lower share count | $0.16", "Lower non-operating income | $(0.23)",
          "New bookings of $21.5 billion, compared to $20.9 billion an increase of 2%", "with a book-to-bill of 1.1", "32 quarterly client bookings of $100 million or more",
          "Consulting | $9.82 | 4 | % | 5", "Managed Services | $9.62 | 3 | % | 4", "Americas | $9.51 | 5 | % | 5", "EMEA | $7.19 | 4 | % | 6", "Asia Pacific | $2.74 | 0 | % | 2", "Total | $19.44 | 4 | % | 5",
          "Revenues | $17.85B – $18.50B", "Foreign-Exchange Impact on Results | approx. negative 3%", "Revenue Growth (Local Currency) | 3% – 6% | 3% – 6%", "$14.11 – $14.53", "$14.39 – $14.81",
          "Free Cash Flow | $11.0B – $11.8B", "solely due to updated FX assumption", "was $7.4 billion, compared with $12.8 billion at August 31, 2026", "8.8 million shares for a total of $1.8 billion", "These cash dividend payments totaled $1.0 billion",
          "Net cash provided by (used in) operating activities | 1,021,722 | 1,664,097", "Purchases of property and equipment | (238,895) | (156,582)"],
    PREV: ["Expects full-year GAAP diluted EPS of $14.39 to $14.81"],
    TENQ: ["approximately 815,000 as of November 30, 2026"],
    CALL: ["primarily related to employee severance", "bakes it in", "assumes, like, what we believe is the AI productivity that we'll be providing our clients where we don't get it back", "discretionary spending is not improving. It goes up and down",
           "was about $12 billion in FY '26", "again grew very strong double digits", "We expect an inorganic contribution of about 2.5% this year", "we deployed a total of $4.6 billion in acquisitions", "approximately $3 billion for the Cyber OT transactions",
           "generated free cash flow of $783 million", "budgets are actually being set, we'll know better in January", "given the pace of investments that we're making in R&D and acquisitions, in our people, Q2 could contract", "protects the hardware and software that monitors or controls physical devices and industrial processes"],
    CNBC: ["topping the FactSet estimates of $3.94 per share and $19.33 billion", "below the $18.67 billion FactSet consensus"],
}


def main() -> None:
    c = Check("ACN", "56-accenture-q1-fy27-results.md", SOURCES,
              "2001 2002 2006 2007 2009 2016 2020 2021 2023 2025 2026 2027 16 17 21 29 30")
    n = c.need
    c.row("Revenue", "$19,436M", "$18,742M", ch(19436, 18742))
    c.row("Operating income", "$3,338M", "$2,874M", ch(3338, 2874))
    c.row("Net income", "$2,488M", "$2,242M", ch(2488, 2242))
    c.row("Earnings per share", "$4.06", "$3.54", ch(4.06, 3.54))
    n("ans", f"Accenture's revenue rose {round(pct(19436, 18742))}% to $19.4 billion in the quarter to November 2026")
    n("s rev", "$19,436 million, up 4% from $18,742 million a year earlier, against the $19.33 billion analysts expected (FactSet). At constant exchange rates it rose 5%")
    n("s eps", "earnings of $4.06 a share, against the $3.94 analysts expected")
    n("s ord", "$21.5 billion, up 2%")
    n("s fc", "revenue growth of 3% to 6% for the year, before exchange rates, is unchanged. The profit forecast is lower, at $14.11 to $14.53 a share")
    n("opt", f"**$308 million** on what it called business optimisation")
    n("opt2", f"were $3.94 a share, and this quarter's rose **{round(pct(4.06, 3.94))}%**")
    n("bb", f"added $0.16 to earnings per share. The whole rise was ${4.06 - 3.94:.2f}")
    for r in ("| Americas | $9.51B | +5% | +5% |", "| Europe, Middle East and Africa | $7.19B | +4% | +6% |", "| Asia Pacific | $2.74B | 0% | +2% |"):
        n(r, r)
    n("con", "$9.82 billion, up 4%")
    n("man", "$9.62 billion, up 3%")
    n("btb", "1.1 times the revenue of the quarter, so it signed more work than it completed. Thirty-two clients each signed for $100 million or more")
    n("ppl", "815,000 people")
    n("sec", "about $12 billion last year")
    n("q2", "**$17.85 to $18.50 billion**. Analysts expected $18.67 billion (FactSet). Accenture expects exchange rates to take about 3% off")
    n("f1", "**Revenue growth of 3% to 6%** before exchange rates. About 2.5 points")
    n("f2", "**Earnings of $14.11 to $14.53 a share**, down from $14.39 to $14.81 in October")
    n("f3", "**Free cash flow of $11.0 to $11.8 billion**")
    n("cash", "**$7.4 billion** of cash, down from $12.8 billion three months earlier. Most of that went on buying other companies, which cost **$4.6 billion**. About $3 billion")
    n("fcf", f"$1.8 billion of its own shares and paid about $1.0 billion in dividends. Free cash flow was ${round((1021722 - 238895) / 1000)} million, down from ${(1664097 - 156582) / 1e6:.1f} billion")
    p, o = c.close, c.ohlc["2026-12-17"]
    sx, nx = pct(c.spx["2026-12-17"], c.spx["2026-12-16"]), pct(c.ndq["2026-12-17"], c.ndq["2026-12-16"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-16", "2026-12-17") and c.move < 0 < sx
    rec = c.px["record_close"]
    assert rec[0] == "2021-12-29" and c.f["ath_date"] == "2025-02-05" and c.last_day == "2026-12-21"
    lo = min((d for d in p if "2026-01-01" < d <= c.last_day), key=p.get)
    assert lo == "2026-06-30" and p["2026-12-18"] > p["2026-12-16"]
    below, mv = -pct(c.last, rec[1]), -c.move
    n("ans sh", f"Its shares fell {mv:.1f}% that day")
    n("s sh", f"down {mv:.1f}% on the day. They are {below:.1f}% below their record of December 2021")
    n("r1", f"closed at **${p['2026-12-16']:.2f}** on 16 December. On 17 December, after the results, they opened {pct(o['open'], p['2026-12-16']):.1f}% higher. Then they turned round and fell as low as ${o['low']:.2f}, before closing at **${o['close']:.2f}**, down **{mv:.1f}%**")
    n("r2", f"the S&P 500 rose {sx:.1f}% and the Nasdaq Composite rose {nx:.1f}%")
    n("r3", f"closed at **${c.last:.2f}** on 21 December. They are down **{-c.ytd:.1f}%** this year, although they are well above this year's lowest close of ${p[lo]:.2f}, on 30 June")
    n("r4", f"**${rec[1]:.2f}**, on 29 December 2021, and they are now **{below:.1f}%** below it")
    c.standard(43, "2016-03-24", "2026-10-01")
    assert all(r["from"] < r["release"] for r in c.before)
    mv_ = sorted(c.before, key=lambda r: r["release"])[-2:]
    n("both", "The largest rise and the largest fall both came this year, in back-to-back releases")
    assert [r["release"][:7] for r in mv_] == ["2026-06", "2026-10"]
    n("usual", f"A {mv:.1f}% fall is a little less than the usual move: {c.smaller()} of the 43 were smaller")
    b = c.f["big_falls"]
    d = [e["depth_pct"] for e in b]
    assert c.f["first_bar"] == "2001-07-19" and min(d) == d[-1] and all(e["recovery_date"] for e in b[:-1])
    # ---- added in the 23 December depth pass
    c.sources.setdefault('release.txt', []).extend([
        'Communications, Media & Technology | $3.31 | 7',
        'Financial Services | $3.62 | 1',
        'Health & Public Service | $4.15 | 9',
        'Products | $5.74 | 0',
        'Resources | $2.61 | 4',
        'for the quarter was 17.2%',
        'adjusted operating margin of 17.0',
    ])
    c.sources.setdefault('form-latest.txt', []).extend([
        '93% | 815,000+ | 12%',
        'consistent with the first quarter of fiscal 2026 | compared to approximately 784,000 as of November 30, 2025',
    ])
    c.sources.setdefault('call-fool.txt', []).extend([
        'industries like industrials, automotive, consumer goods and retail',
        'tariffs, the war, interest rates',
        'in this lower growth area for a while',
        'a little bit more around kind of timing',
        'Trust and Safety is being kind of disproportionately impacted by AI here',
        "It's a little over $1 billion",
        'Specialized services focused on content moderation',
        'We have bought from Volkswagen Group',
        '70% of their wholly owned subsidiary, IAV',
        'one of which is software-defined vehicles',
        'our 3 OT security acquisitions have been consolidated under Dragos',
        "we're expanding our work with Qantas Group",
        'including more than 1,000 legacy applications',
        'Through a new multiyear partnership with Accenture',
        "we continue to expect fiscal '27 to be 15.9% to 16.1%, an expansion of 10 to 30 basis points over adjusted fiscal '26 results",
        'it was relatively stable',
        'very highly competitive market',
    ])
    n("x0", '| Products (carmakers, factories, consumer goods, shops) | $5.74B | 0% |')
    n("x1", '| Health and public service | $4.15B | +9% |')
    n("x2", '| Financial services | $3.62B | +1% |')
    n("x3", '| Communications, media and technology | $3.31B | +7% |')
    n("x4", '| Resources | $2.61B | +4% |')
    n("x5", 'a little over **$1 billion**')
    n("x6", f'815,000 people are about {round(pct(815000, 784000))}% more than the 784,000 of a year earlier, though it has also been buying companies. It says 93%')
    n("x7", 'bought 70% of IAV')
    n("x8", 'more than 1,000 old computer programs')
    n("x9", 'between 15.9% and 16.1% of its revenue')
    n("x10", 'it kept 17.2%, against 17.0% a year earlier')
    c.finish()


if __name__ == "__main__":
    main()
