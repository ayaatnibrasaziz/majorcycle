"""Assert every figure and quote in draft 57 (Lululemon, third quarter of 2026). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, PREV, TENQ, CALL, CNBC = "release.txt", "prev-release.txt", "form-latest.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["Net revenue | $ | 2,343,394 | $ | 2,565,920", "Gross profit | 1,338,193 | 1,425,916", "As a percentage of net revenue | 57.1% | 55.6%", "Income from operations | 266,183 | 435,886", "Net income | $ | 191,450 | $ | 306,835",
          "Diluted earnings per share | $ | 1.74 | $ | 2.59", "This includes $0.56 per share related to tariff refunds", "tariff refunds of $85.5 million", "increased gross margin by 360 basis points",
          "United States | (17)", "Americas | (16)", "China Mainland | 12", "Rest of World | 2", "Americas | (19)", "China Mainland | 7", "Rest of World | (10)", "Total | (9)", "Total | (13)",
          "intends to cease selling footwear products in the first half of 2027", "approximately $30 million to $35 million", "with $1.2 billion in cash", "repurchased 2.6 million shares of its common stock for a cost of $280.0 million",
          "approved a $1.0 billion increase", "were $2.0 billion, consistent with the balance", "On a unit basis, inventories decreased 6%", "$3.030 billion to $3.130 billion, representing a decline of 14% to 17%",
          "$3.03 to $3.29 for the quarter, or $3.26 to $3.48 excluding", "$10.260 billion to $10.360 billion", "$9.34 to $9.59 for the year", "includes $1.43 per share from tariff refunds"],
    PREV: ["$10.350 billion to $10.500 billion"],
    TENQ: ["the U.S. Supreme Court invalidated tariffs imposed under the IEEPA", "China Mainland | 519,686 | 465,362 | 22.2"],
    CALL: ["We failed to innovate swiftly, and our assortment got too broad", "became stale", "our market has become increasingly competitive", "leggings, which saw a further deterioration in trend relative to Q2",
           "noticeable SKU reduction starting in spring 2027", "down from 90 weeks", "our development cycle down to 50 weeks or less", "2027 will be a reset year", "positive impacts on revenue in 2028", "versus $5.01 a year ago", "versus $13.26 in 2025",
           "but slowed over the extended holiday weekend", "the U.S. is where we experienced the softness", "e-commerce was below expectations", "When we report Q4 earnings in March, we will share with you a framework that will guide the next 3 years"],
    CNBC: ["it was not immediately clear if that was comparable to the $1.11 expected", "Revenue: $2.34 billion vs. $2.31 billion expected", "previously held various executive roles at sneaker giant Nike", "since O'Neill took over as CEO of the company in early September"],
}


def main() -> None:
    c = Check("LULU", "57-lululemon-q3-2026-results.md", SOURCES,
              "500 2007 2009 2010 2013 2014 2016 2017 2018 2020 2021 2022 2023 2026 2027 2028 1 8 9 21 29")
    n = c.need
    c.row("Revenue", "$2,343M", "$2,566M", ch(2343.4, 2565.9))
    c.row("Gross profit", "$1,338M", "$1,426M", ch(1338.2, 1425.9))
    c.row("Operating income", "$266M", "$436M", ch(266.2, 435.9))
    c.row("Net income", "$191M", "$307M", ch(191.45, 306.8))
    c.row("Earnings per share", "$1.74", "$2.59", ch(1.74, 2.59))
    n("ans", "revenue fell 9% to $2.34 billion in the quarter to October 2026, with sales in the Americas down 16%")
    n("s rev", "$2,343 million, down 9% from $2,566 million a year earlier, against the $2.31 billion")
    n("s eps", "earnings of $1.74 a share, down from $2.59. That includes $0.56 from tariff refunds")
    n("s fc", "$10.26 to $10.36 billion for the year, cut from $10.35 to $10.50 billion")
    ex = 266.183 - 85.5
    n("ex op", f"about **${round(ex)} million**, down {-round(pct(ex, 435.886))}% instead of 39%. Earnings would have been about ${1.74 - 0.56:.2f} a share instead of $1.74")
    n("ref", "**$85.5 million**")
    n("ex gm", f"rose to 57.1% from 55.6%. Without the refunds it would have fallen, to about {(1338.193 - 85.5) / 2343.394 * 100:.1f}%")
    n("est", "had expected $1.11 a share")
    for r in ("| Americas | −16% | −19% |", "| China | +12% | +7% |", "| Rest of the world | +2% | −10% |", "| All of Lululemon | −9% | −13% |"):
        n(r, r)
    n("us", "revenue fell 17%. China, now 22% of its revenue")
    n("shoe", "$30 to $35 million")
    n("wk", "90 weeks to develop a product. She wants that down to 50 weeks or less")
    n("q4", "$3.03 to $3.13 billion, down 14% to 17%")
    n("q4e", "$3.03 to $3.29, or $3.26 to $3.48 without the cost of leaving shoes. A year earlier it was $5.01")
    n("fy", "$9.34 to $9.59 a share, down from $13.26 last year. That includes $1.43")
    n("cash", "**$1.2 billion** of cash at the end of the quarter. It spent $280 million buying back 2.6 million of its own shares, at an average of about $109 each. They closed at $89.94 on 21 December. Its board has allowed it to spend another $1.0 billion")
    n("inv", "**$2.0 billion**, the same as a year earlier, even though sales had fallen 9%. Counted in items, they were down 6%")
    p, o = c.close, c.ohlc["2026-12-09"]
    sx = pct(c.spx["2026-12-09"], c.spx["2026-12-08"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-08", "2026-12-09") and c.move > 0 and abs(sx) < 0.1
    rec = c.px["record_close"]
    lo = min((d for d in p if "2026-01-01" < d <= c.last_day), key=p.get)
    assert rec[0] == "2023-12-29" == c.f["ath_date"] and lo == c.last_day == "2026-12-21"
    n("ans sh", f"Its shares rose {c.move:.1f}% the next day, but have since fallen to their lowest close of the year")
    n("s sh", f"up {c.move:.1f}% on 9 December. By 21 December they were down {-c.ytd:.1f}% for the year")
    n("r1", f"closed at **${p['2026-12-08']:.2f}** on 8 December, before the results. On 9 December they opened {-pct(o['open'], p['2026-12-08']):.1f}% lower, then turned round and closed at **${o['close']:.2f}**, up **{c.move:.1f}%**")
    n("r2", f"They fell {-pct(p['2026-12-10'], p['2026-12-09']):.1f}% the day after, and closed at **${c.last:.2f}** on 21 December, their lowest close of 2026. They are down **{-c.ytd:.1f}%** this year")
    n("r3", f"**${rec[1]:.2f}**, on 29 December 2023. They are now **{-pct(c.last, rec[1]):.1f}%** below it")
    c.standard(43, "2016-03-30", "2026-09-03")
    assert [r["release"] for r in c.before if r["from"] != r["release"]] == ["2016-03-30", "2016-06-08"]
    n("small", f"So a {c.move:.1f}% rise is a small move for Lululemon on results: only {c.smaller()} of the 43 were smaller")
    b = c.f["big_falls"]
    d = [e["depth_pct"] for e in b]
    assert c.f["first_bar"] == "2007-07-27" and sorted(d).index(d[-1]) == 1 and b[-1]["trough_date"] == "2026-12-21" and all(e["recovery_date"] for e in b[:-1])
    # ---- added in the 23 December depth pass
    c.sources.setdefault('form-latest.txt', []).extend([
        'China Mainland | 519,686 | 465,362 | 22.2 | 18.1 | 54,324 | 12 | % | 5 | %',
        'Comparable sales increased 7%, or were flat on a constant dollar basis',
        'Segmented income from operations | $ | 210,175 | $ | 173,016',
        'Segmented income from operations | $ | 385,485 | $ | 517,488',
        'inclusive of $85.5 million of IEEPA tariff refunds',
        "Women's apparel | $ | 1,500,332 | $ | 1,644,952",
        "Men's apparel | 563,452 | 596,241",
        'Accessories and other categories | 279,610 | 324,727',
        'Company-operated stores | $ | 1,128,450 | $ | 1,206,558',
        'E-commerce | 918,783 | 1,066,750',
        'Selling, general and administrative expenses | $ | 1,070,139 | $ | 988,254',
        '45.7 | % | 38.5 | %',
        'an increase in brand and community expenses of $37.0 million',
        'an increase in employee costs of $33.0 million',
    ])
    c.sources.setdefault('call-fool.txt', []).extend([
        'we ended the quarter with 837 stores globally',
        'the addition of 41 net new lululemon stores since Q3 of 2025',
        "In Australia, we continue to see a heightened level of promotional activity in the market, which is impacting our business as we're maintaining our strategy of not running across-the-board promotional events",
        "we've got to get back to sweat",
        'When I would speak to guests, they said the same thing',
        'every store needs to earn its place',
        'we are slowing some openings',
        'capital expenditures to be approximately $635 million, down from our prior guidance of $680 million to $700 million',
        "we do expect we will experience a degree of operating margin pressure again in '27",
        'average price of $109 per share',
    ])
    c.sources.setdefault('news-cnbc.txt', []).extend([
        'It had already cut its full-year guidance twice this year before Tuesday',
    ])
    n("x0", 'revenue in China rose **5%**, and like-for-like sales did not grow at all')
    n("x1", f'earned **$210 million** of operating profit, up {round(pct(210175, 173016))}% from $173 million, while the Americas earned $385 million, down {-round(pct(385485, 517488))}% from $517 million')
    n("x2", f"| Women's clothes | $1,500M | {ch(1500332, 1644952)} |")
    n("x3", f"| Men's clothes | $563M | {ch(563452, 596241)} |")
    n("x4", f'| Accessories and other products | $280M | {ch(279610, 324727)} |')
    n("x5", f'fell {-round(pct(1128450, 1206558))}%, even though it had 41 more of them than a year earlier, 837 in all. Online sales fell {-round(pct(918783, 1066750))}%, to $919 million')
    n("x6", f'**$1,070 million** on running its shops, head office and marketing, up {round(pct(1070139, 988254))}% from $988 million. That took 45.7% of its sales, against 38.5%')
    n("x7", 'to about $635 million, from $680 to $700 million')
    n("x8", 'at an average of about $109 each. They closed at $89.94 on 21 December')
    n("squeeze", f"Gross profit fell by ${round((1425916 - 1338193) / 1000)} million while these costs rose by ${round((1070139 - 988254) / 1000)} million")
    c.finish()


if __name__ == "__main__":
    main()
