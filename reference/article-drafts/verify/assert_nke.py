"""Assert every figure and quote in draft 55 (Nike, second quarter of fiscal 2027). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, PREV, CALL, CNBC = "release.txt", "prev-release.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["Revenues | $ | 11,023 | $ | 12,427 | -11", "Gross profit | 4,499 | 5,045 | -11", "Gross margin | 40.8% | 40.6%", "Demand creation expense | 1,150 | 1,273 | -10",
          "Operating overhead expense | 2,529 | 2,766 | -9", "Operating income | 820 | 1,006 | -18", "Effective tax rate | 31.5% | 20.7%", "NET INCOME | $ | 543 | $ | 792 | -31",
          "Diluted | $ | 0.37 | $ | 0.53", "Total | 5,210 | 5,633 | -8", "Total | 2,975 | 3,392 | -12", "Total | 1,014 | 1,423 | -29", "Total | 1,614 | 1,667 | -3",
          "Sales to Wholesale Customers | $ | 6,592 | $ | 7,499 | -12", "Sales through NIKE Direct | 4,221 | 4,616 | -9", "a 13 percent decrease in NIKE Brand Digital",
          "NIKE Sportswear | $ | 5,444 | $ | 6,484 | -16", "Performance Sports | 3,696 | 3,716 | -1", "Jordan Brand | 1,673 | 1,915 | -13", "Converse | 218 | 300 | -27", "Inventories | 7,473 | 7,726 | -3",
          "primarily due to recognition of valuation allowance on deferred tax assets in China", "reflecting lower tariffs in North America", "partially offset by higher discounts",
          "were $7.1 billion, down approximately $1.3 billion", "approximately $617 million to shareholders through dividends", "approximately $2.5 billion of annualized run-rate savings by fiscal 2031",
          "approximately $1.3 billion in pre-tax charges", "Revenues to decline in the high-single digit range", "adjusted operating margin* of approximately 6 percent",
          "in the range of $1.15 to $1.35, which excludes approximately $0.15 of restructuring expenses"],
    PREV: ["Revenues are expected to decline high-single digits in fiscal 2027", "$1.15 to $1.35"],
    CALL: ["beginning this quarter and going forward, we will also break out revenue by Nike Performance Sports, Nike Sportswear and Jordan", "if you were to exclude China, clearly performance would be up",
           "over 2,000, I would call them undifferentiated and became very promotional points of distribution", "down to 5 flagship stores in January, Tmall, JD, Douyin, NIKE.com and the NIKE app",
           "is baked into our outlook for the full year", "for the remainder of fiscal '27 and into '28", "reduce supply across key parts of the marketplace", "after repaying $1 billion of debt in November",
           "adjusted earnings per share of between $3 and $3.50 by the end of FY '31", "we now expect tariffs to add incremental pressure to our results in North America"],
    CNBC: ["Earnings per share: 37 cents vs. 38 cents expected", "Revenue: $11.02 billion vs. $11.10 billion expected"],
}


def main() -> None:
    c = Check("NKE", "55-nike-q2-fy27-results.md", SOURCES,
              "1980 1981 1983 1984 1985 1986 1987 1992 1993 1994 1995 1997 1999 2000 2001 2003 2004 2008 2009 2010 2016 2018 2020 2021 2026 2027 2031 5 17 18 21 28 30")
    n = c.need
    c.row("Revenue", "$11,023M", "$12,427M", ch(11023, 12427))
    c.row("Gross profit", "$4,499M", "$5,045M", ch(4499, 5045))
    c.row("Operating income", "$820M", "$1,006M", ch(820, 1006))
    c.row("Net income", "$543M", "$792M", ch(543, 792))
    c.row("Earnings per share", "$0.37", "$0.53", ch(0.37, 0.53))
    n("ans", "revenue fell 11% to $11.0 billion in the quarter to November 2026, with sales down in every region and down 29% in China. Its profit fell 31%")
    n("s rev", "$11,023 million, down 11% from $12,427 million a year earlier, and just below the $11.10 billion")
    n("s ni", "net income fell 31% to $543 million. That is $0.37 a share, against the $0.38")
    n("s cn", "sales fell 29%")
    n("cost", "marketing spending by 10% and its other running costs by 9%")
    n("tax", "31.5% of its profit, up from 20.7%")
    n("gm", "**40.8%** from 40.6%")
    for r in ("| North America | $5,210M | −8% |", "| Europe, Middle East and Africa | $2,975M | −12% |", "| Asia Pacific and Latin America | $1,614M | −3% |", "| Greater China | $1,014M | −29% |",
              "| Nike Sportswear (everyday shoes and clothes) | $5,444M | −16% |", "| Performance Sports (running, basketball, football, training) | $3,696M | −1% |", "| Jordan | $1,673M | −13% |", "| Converse | $218M | −27% |"):
        n(r, r)
    n("ch", "fell 12%, to $6,592 million. Sales through Nike's own shops and website fell 9%, to $4,221 million, with online sales down 13%")
    assert 6484 - 5444 > 1000 and (6484 - 5444) / (12427 - 11023) > 0.5
    n("sw", "lost more than **$1 billion**")
    n("cn", "more than 2,000 online outlets")
    n("m", "about **6%** of sales")
    n("eps", "$1.15 to $1.35, which also leaves out about $0.15")
    n("pace", "save about **$2.5 billion** a year by its 2031 financial year, and to cost about $1.3 billion")
    n("t31", "$3.00 to $3.50 of adjusted earnings")
    n("cash", "**$7.1 billion** in cash and short-term investments, about $1.3 billion less than a year earlier. It paid about $617 million in dividends in the quarter and repaid $1 billion of debt")
    n("inv", f"**$7,473 million**, down {-round(pct(7473, 7726))}%")
    p, o = c.close, c.ohlc["2026-12-18"]
    sx, nx = pct(c.spx["2026-12-18"], c.spx["2026-12-17"]), pct(c.ndq["2026-12-18"], c.ndq["2026-12-17"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-17", "2026-12-18") and c.move < 0 < sx
    rec = c.px["record_close"]
    assert rec[0] == "2021-11-05" == c.f["ath_date"] and c.last_day == "2026-12-21"
    lo = min((d for d in p if "2026-01-01" < d <= c.last_day), key=p.get)
    assert lo == "2026-12-18"
    below, mv = -pct(c.last, rec[1]), f"{-c.move:.1f}"
    n("ans sh", f"its shares fell {mv}% the next day, to their lowest close of 2026")
    n("s sh", f"down {mv}% on 18 December. They are {below:.1f}% below their record of November 2021")
    n("r1", f"closed at **${p['2026-12-17']:.2f}** on 17 December, before the results. On 18 December they opened {-pct(o['open'], p['2026-12-17']):.1f}% lower and kept falling, to close at **${o['close']:.2f}**, down **{mv}%** and their lowest close of 2026. The S&P 500 rose {sx:.1f}% the same day and the Nasdaq Composite rose {nx:.1f}%")
    n("r2", f"closed at **${c.last:.2f}** on 21 December. They are down **{-c.ytd:.1f}%** this year")
    n("r3", f"**${rec[1]:.2f}**, on 5 November 2021. They are now **{below:.1f}%** below it")
    c.standard(43, "2016-03-22", "2026-10-01")
    assert all(r["from"] == r["release"] for r in c.before)
    n("usual", f"So a {mv}% fall is close to a typical move for Nike on results: {c.smaller()} of the 43 were smaller")
    b = c.f["big_falls"]
    d = [e["depth_pct"] for e in b]
    assert c.f["first_bar"] == "1980-12-02" and min(d) == d[-1] and b[-1]["trough_date"] == "2026-12-18" and all(e["recovery_date"] for e in b[:-1])
    # ---- added in the 23 December depth pass
    c.sources.setdefault('release.txt', []).extend([
        'Sales to Wholesale Customers | $ | 3,206 | $ | 3,550 | -10',
        'Sales through NIKE Direct | 2,004 | 2,083 | -4',
        'Sales to Wholesale Customers | 1,944 | 2,188 | -11',
        'Sales through NIKE Direct | 1,031 | 1,204 | -14',
        'Sales to Wholesale Customers | 466 | 767 | -39',
        'Sales through NIKE Direct | 548 | 656 | -16',
        'Sales to Wholesale Customers | 976 | 994 | -2',
        'Sales through NIKE Direct | 638 | 673 | -5',
        'Footwear | $ | 6,738 | $ | 7,659 | -12',
        'Apparel | 3,561 | 3,906 | -9',
        'Equipment | 514 | 550 | -7',
        '$ | 22,236 | $ | 24,147 | -8',
        'Greater China | 135 | 190 | -29',
    ])
    c.sources.setdefault('prev-release.txt', []).extend([
        'partially offset by growth in North America',
        'approximately $2.5 billion in cumulative savings through fiscal 2031',
        'First quarter revenues were $11.2 billion, down 4 percent',
    ])
    c.sources.setdefault('call-fool.txt', []).extend([
        "some of the products aren't resonating, and it is primarily Jordan and Nike Sportswear, and so we're pulling back on those products",
        'Marketplace is promotional in North America',
        'the consumer being just a little bit more cautious',
        'over $1 billion of incremental tariffs',
        "meaningful port congestion, which we haven't hit on yet, that will carry into the back half of the year",
        'several hundred million dollars of pressure from a top line perspective related to shipments',
        'More than 1/3 of the consumers who purchased the collection on NIKE Digital were new to NIKE Basketball',
        "Caitlin Clark's Shoe",
        'a running shoe designed specifically for athletes in India',
        'accessible price point',
        'from concept to launch in roughly 5 months',
        'achieving 75% sell-through in the first 3 days',
        "We plan to produce nearly 2.5 million pairs of Vegam Run in fiscal year '27 across",
    ])
    c.sources.setdefault('news-cnbc.txt', []).extend([
        'resulted in its third round of layoffs announced this year',
        '23 priority countries that the company expects to drive roughly 90% of its revenue growth through fiscal year 2031',
        'roughly $5 billion in incremental revenue growth from fiscal 2027 through fiscal 2031',
    ])
    n("x0", f'| North America | {ch(3206, 3550)} | {ch(2004, 2083)} |')
    n("x1", f'| Europe, Middle East and Africa | {ch(1944, 2188)} | {ch(1031, 1204)} |')
    n("x2", f'| Asia Pacific and Latin America | {ch(976, 994)} | {ch(638, 673)} |')
    n("x3", f'| Greater China | {ch(466, 767)} | {ch(548, 656)} |')
    n("x4", f'shoes fell {-round(pct(6738, 7659))}%, clothes {-round(pct(3561, 3906))}% and equipment {-round(pct(514, 550))}%')
    n("x5", f'revenue fell {-round(pct(22236, 24147))}%, so this quarter was worse')
    assert 0.46 < 5210 / 11023 < 0.5
    n("x7", "more than **$1 billion** of extra US import taxes")
    n("x8", 'into the first half of 2027')
    n("x9", 'More than a third of the people who bought')
    n("x10", '75% of the first batch sold in three days. Nike plans to make nearly 2.5 million pairs')
    n("x11", f'$135 million, down {-round(pct(135, 190))}% from $190 million')
    n("x12", 'described the same $2.5 billion as the total')
    n("x13", 'about $5 billion of extra revenue by then, and expects about 90% of its growth to come from 23 countries')
    c.finish()


if __name__ == "__main__":
    main()
