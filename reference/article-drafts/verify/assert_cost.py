"""Assert every figure and quote in draft 53 (Costco, first quarter of fiscal 2027). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, TENQ, CALL, CNBC = "release.txt", "form-latest.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["Net sales | $ | 74,355 | $ | 65,978", "Membership fees | 1,412 | 1,329", "Total revenue | 75,767 | 67,307", "Operating income | 2,920 | 2,463",
          "NET INCOME | $ | 2,514 | $ | 2,001", "Diluted | $ | 5.66 | $ | 4.50", "U.S. | 12.2%", "Canada | 5.9%", "Other International | 9.9%", "Total Company | 11.0%",
          "U.S. | 8.3%", "Canada | 4.8%", "Other International | 7.3%", "Total Company | 7.7%", "Reported | 19.6%",
          "tax benefits of $56 million, $0.13 per diluted share, relating to stock-based compensation, and $153 million, $0.34 per diluted share, due to the deductibility of the $30 per share special dividend",
          "a benefit of $0.26 per diluted share from IEEPA tariff refunds", "Costco currently operates 951 warehouses, including 655 in the United States and Puerto Rico", "15 in Australia",
          "Cash and cash equivalents | $ | 22,333", "Dividend payable | 13,314", "November 22,2026"],
    TENQ: ["special cash dividend of $30 per share, which was paid on December 4, 2026", "for an aggregate payment of $13,314",
           "In February 2026, the U.S. Supreme Court ruled that the IEEPA tariffs were unlawful", "Beginning in February 2025, the United States imposed tariffs", "we received $305 in tariff refunds"],
    CALL: ["up 13.5% and 13.6%, respectively", "$0.16 per diluted share related to stock-based compensation", "Traffic or shopping frequency increased 4.5% worldwide",
           "Our average ticket or transaction was up 6.2% worldwide and 3% excluding gas price inflation", "Gas comps were positive low 40s, driven by higher gas prices",
           "coming in at 11.23% compared to 11.32% last year", "84.6 million total paid members, up 4% versus last year", "43.5 million paid executive memberships, up 9.6%",
           "our U.S. and Canada renewal rate was 92.4%, up 10 basis points from last quarter, and the worldwide rate came in at 90%, up 20 basis points", "executive members who spend 3x more on average than a Gold Star member",
           "total refunds received to $489 million, representing more than 90% of the total IEEPA tariff refunds expected", "our commitment is to give the majority of tariff refunds back to members",
           "The net impact in Q2 will be negative", "Q2 will be the last quarter in which we expect there will be an impact",
           "this will lower EPS by $0.18 to $0.20 per share in Q2, $0.22 to $0.24 per share in Q3 and $0.31 to $0.34 per share in Q4", "we opened 12 new warehouses",
           "remains at 33 warehouses, including 5 relocations, and we remain on a path to reach 1,000 warehouses by the end of fiscal year 2028", "on Wednesday, January 6, after market close"],
    CNBC: ["ahead of Wall Street expectations of $75.04 billion, according to estimates compiled by LSEG", "EPS was a slight miss compared to the LSEG estimate", "Costco reports its monthly sales on a rolling basis"],
}


def main() -> None:
    c = Check("COST", "53-costco-q1-fy27-results.md", SOURCES,
              "1986 1987 1991 1995 1997 1998 2000 2002 2006 2008 2009 2010 2016 2018 2021 2022 2023 2026 2028 4 6 10 11 12 15 16 21 22")
    n = c.need
    c.row("Net sales", "$74,355M", "$65,978M", ch(74355, 65978))
    c.row("Membership fees", "$1,412M", "$1,329M", ch(1412, 1329))
    c.row("Operating income", "$2,920M", "$2,463M", ch(2920, 2463))
    c.row("Net income", "$2,514M", "$2,001M", ch(2514, 2001))
    c.row("Earnings per share", "$5.66", "$4.50", ch(5.66, 4.50))
    assert 0.45 < (0.73 - 0.16) / (5.66 - 4.50) < 0.55 and round(0.13 + 0.34 + 0.26, 2) == 0.73
    n("ans", f"Costco's sales rose {pct(74355, 65978):.1f}% to $74.4 billion in the quarter to November 2026, and its profit rose {round(pct(2514, 2001))}%, though about half of that rise")
    n("s sales", "$74,355 million, up 12.7% from $65,978 million a year earlier. Total revenue, which includes membership fees, was $75.77 billion, against the $75.04 billion")
    n("s comp", "up 11.0%. Leaving out changes in petrol prices and exchange rates, they rose 7.7%")
    n("s ni", "net income rose 26% to $2,514 million. Leaving out one-off gains in both years, it rose 13.5%")
    n("s div", "$30 a share on 4 December, $13.3 billion in all")
    n("one", "worth **$0.73** a share between them")
    for v in ("**$0.34** from tax", "**$0.26** from tariff refunds", "**$0.13** from tax on shares paid to staff. A year earlier the same item was worth $0.16"):
        n(v, v)
    a, b = 5.66 - 0.73, 4.50 - 0.16
    n("adj", f"earnings per share rose **{pct(a, b):.1f}%**, to ${a:.2f} from ${b:.2f}")
    for r in ("| United States | +12.2% | +8.3% |", "| Canada | +5.9% | +4.8% |", "| Other countries | +9.9% | +7.3% |", "| All of Costco | +11.0% | +7.7% |"):
        n(r, r)
    n("traffic", "rose **4.5%**, and the average amount spent on each rose 6.2%, or 3% without petrol prices and currency. Online sales rose **19.6%**")
    n("gas", "rose by more than 40%")
    assert round((74355 - 66002) / 74355 * 100, 2) == 11.23
    n("gm", "**11.23%**, slightly less than the 11.32% of a year earlier")
    n("fee", f"**$1,412 million**, which is only {round(1412 / 75767 * 100)}% of revenue but equal to about {round(1412 / 2920 * 100)}% of operating income")
    n("mem", "84.6 million paid memberships, up 4%")
    n("ren", "92.4% of members in the US and Canada renewed, and 90.0% worldwide")
    n("exec", "43.5 million, up 9.6%")
    n("tar", "**$305 million** in the quarter, including interest, and **$489 million** in total. It says that is more than 90%")
    n("sd", "took **$13.3 billion** out of its bank account on 4 December. It had $22.3 billion of cash")
    n("sd2", "**$0.18 to $0.20** a share next quarter, $0.22 to $0.24 the quarter after, and $0.31 to $0.34")
    n("wh", "opened 12 warehouses in the quarter and runs **951** around the world, including 655 in the US and 15 in Australia. It plans to open 33 this financial year, five of them replacing older ones, and says it is on track to reach 1,000")
    p, o = c.close, c.ohlc["2026-12-11"]
    sx = pct(c.spx["2026-12-11"], c.spx["2026-12-10"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-10", "2026-12-11") and c.move < 0 < sx
    rec = c.px["record_close"]
    assert rec[0] == "2026-11-16" and c.last_day == "2026-12-21"
    below, mv = -pct(c.last, rec[1]), -c.move
    n("ans sh", f"Its shares fell {mv:.1f}% the next day")
    n("s sh", f"down {mv:.1f}% on 11 December, and {below:.1f}% below their November record")
    n("r1", f"closed at **${p['2026-12-10']:,.2f}** on 10 December, before the results. On 11 December they opened {pct(o['open'], p['2026-12-10']):.1f}% higher and closed at **${o['close']:,.2f}**, down **{mv:.1f}%**. The S&P 500 rose {sx:.1f}% the same day. They kept slipping, to ${p['2026-12-15']:,.2f} on 15 December, and closed at **${c.last:,.2f}** on 21 December")
    n("r2", f"up **{c.ytd:.1f}%** this year, or {c.f['ytd']:.1f}% counting dividends, and **{below:.1f}%** below their record close of **${rec[1]:,.2f}** on 16 November")
    n("r3", f"Counting dividends, they are {-c.f['below_ath']:.1f}% below their record")
    c.standard(43, "2016-03-03", "2026-09-24")
    n("usual", f"A {mv:.1f}% fall is an ordinary move: {c.smaller()} of the 43 were smaller")
    b_ = c.f["big_falls"]
    assert c.f["first_bar"] == "1986-07-09" and all(e["recovery_date"] for e in b_)
    # ---- added in the 23 December depth pass
    c.sources.setdefault('call-fool.txt', []).extend([
        'comp sales were exceptionally strong, up over 30% during the quarter with gas, pharmacy and travel leading the way',
        'Nonfoods comp sales were up high single digits. Top performing departments were gift cards, housewares, sporting goods',
        'Fresh comparable sales were up mid- to high single digits, led by meat and bakery',
        'Food and sundries comp sales grew mid-single digits',
        'reached $100 billion in annual sales in fiscal year 2026',
        'KS Organic Extra Virgin Olive Oil from $16.89 to $15.59',
        'KS Macadamia Nuts from $15.69 to $13.99',
        'inflation during Q1 remained in the low single digits',
        'nuts, rice, beef ribeyes and berries was largely offset by decreases in items such as eggs, coffee, oils and bacon',
        "there's an outsized impact when we open warehouses in Asia, and we haven't done that for a period of time, and there isn't a plan this year to do that",
        "being the sort of around the level that we're expecting right now",
        "Walmart's recent bundling with Sam's membership alongside its Walmart+ feature for only $120",
        'we will also have some exclusive executive benefits coming forward',
        'you paid over $30 billion in special dividends over the last 15 years or so',
        'Our first priority is to invest in the business to drive growth',
        'Capital expenditure was $2.18 billion in quarter 1',
        'CapEx for the full year will be approximately $7.5 billion',
    ])
    c.sources.setdefault('prev-release.txt', []).extend([
        'Net sales | $ | 93,873 | $ | 84,432 | $ | 297,247',
    ])
    c.sources.setdefault('form-latest.txt', []).extend([
        'A quarterly cash dividend of $1.47 per share was declared on October 14, 2026',
        'The dividend was $1.30 per share in the first quarter of 2026',
        'authorized a new share-repurchase program in the amount of $4,000',
    ])
    n("x0", 'up more than 30% together')
    assert 0.32 < 100000 / 297247 < 0.35
    n("x2", 'reached **$100 billion** of sales in the last financial year, about a third')
    n("x3", 'from $16.89 to $15.59 in the quarter, and its macadamia nuts from $15.69 to $13.99')
    n("x4", 'Paid membership is growing 4% a year')
    n("x5", "Sam's Club warehouses, for $120")
    n("x6", 'more than $30 billion over about 15 years')
    n("x7", f'It spent ${2180 / 1000:.1f} billion on new and existing buildings and equipment in the quarter, and plans about **$7.5 billion**')
    n("x8", f'**$1.47** a share each quarter, up {round(pct(1.47, 1.30))}% from $1.30')
    n("x9", 'buy back up to $4 billion of its shares')
    c.finish()


if __name__ == "__main__":
    main()
