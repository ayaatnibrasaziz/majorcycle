"""Assert every figure and quote in draft 46 (Target, third quarter of 2026) against its source.

Same method as assert_wmt.py:
  * SOURCE  — every raw number and phrase taken from Target must appear, as written, in the saved document it
    is attributed to (the Q3 and Q2 2026 releases, the February 2026 8-K), the results
    call as The Motley Fool transcribed it, and CNBC;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen: the reactions, the falls counting
    dividends) and the traded prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_tgt.py
"""

from __future__ import annotations

import csv
import gzip
import json
import os
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.environ.setdefault("EARN_DATA", str(ROOT / "earn-dec-retail-2026-DATA.json.gz"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from earn_figures import figures  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "46-target-q3-2026-results.md"
SRC = ROOT / "earn-2026-dec" / "tgt"
REL, Q2, FEB, CALL, CNBC = "q3-release.txt", "q2-release.txt", "feb2026-leadership-8k-ex99.txt", "call-fool.txt", "news-cnbc.txt"
NASDAQ = "nasdaq-hist-TGT-20261206.csv"

SOURCES = {
    REL: ["more than 2,000 U.S. stores",
          "Adjusted SG&A expenses (b) | 5,922 | 21.9 | 5,375 | 21.3",
          "This increase in Adjusted SG&A rate reflects the impact of higher incentive compensation, additional store labor hours, as well as planned investments in new and existing stores",
          "Operating income margin rate of 6.2 percent, which included 1.1 percentage points of benefit from the tariff refunds, increased meaningfully from the prior-year GAAP operating income margin rate of 3.8 percent and Adjusted operating income rate of 4.4 percent",
          "Third quarter capital expenditures of $1.4 billion were $0.4 billion higher than last year",
          "The Company paid dividends of $527 million in the third quarter, compared with $518 million last year, reflecting a 1.8 percent increase in the dividend per share",
          "The Company repurchased $251 million of its shares in the third quarter, retiring 1.6 million shares of common stock at an average price of $155.49. As of the end of the quarter, the Company had approximately $8.0 billion of remaining capacity",
          "after-tax return on invested capital (ROIC) was 16.5 percent, compared with 13.4 percent", "Inventory | 16,144 | 12,304 | 14,896",
          "Net sales | $ | 27,067 | $ | 25,270 | 7.1 | %", "Operating income | 1,672 | 948 | 76.4",
          "Net earnings | $ | 1,211 | $ | 689 | 75.8 | %", "Diluted earnings per share | $ | 2.65 | $ | 1.51 | 74.8 | %",
          "Adjusted EPS | $ | 2.65 | $ | 1.78 | 48.8 | %", "Adjusted EPS | $ | 8.47 | $ | 5.13",
          "Diluted earnings per share | $ | 2.65 | $ | 1.51 | 74.8 | % | $ | 8.47",
          "excluded non-recurring costs related to our business transformation initiative",
          "International Emergency Economic Powers Act (IEEPA) tariff refunds",
          "Third quarter 2026 results include $301 million of pretax tariff refund benefits within gross margin and operating income. These gains contributed $228 million to net earnings and $0.50 to both GAAP and Adjusted EPS",
          "Excluding tariff refunds, GAAP EPS would have increased 42 percent, and Adjusted EPS would have increased 21 percent",
          "Third quarter gross margin rate was 30.5 percent, expanding 2.3 percentage points and reflecting 1.1 percentage points of benefit from tariff refunds. Excluding tariff refunds, third quarter gross margin rate would have expanded approximately 1.2 percentage points over the prior year rate of 28.2 percent, reflecting the comparison against last year’s elevated markdowns and tariff rates",
          "partially offset by elevated freight and fuel-related costs, continued investments in value",
          "Comparable sales change | 5.6 | % | (2.7) | %", "Number of transactions (traffic) | 5.0 | (2.2)",
          "Average transaction amount | 0.6 | (0.5)", "Stores originated comparable sales change | 4.6 | % | (3.8) | %",
          "Digitally originated comparable sales change | 9.8 | 2.4",
          "Apparel & accessories | $ | 3,691 | $ | 3,838", "Beauty | 3,525 | 3,232", "Food & beverage | 6,406 | 6,008",
          "Hardlines (Fun 101) | 4,046 | 3,190", "Advertising revenue (a) | 296 | 241",
          "a 19.3 percent increase in non-merchandise sales", "Roundel ad revenue, Target Circle Card profit sharing revenue",
          "•Full-year net sales growth in a range around 6 percent, one percentage point higher than the prior guidance range",
          "•Full-year 2026 operating income margin rate in a range around 6.2 percent",
          "An updated GAAP and Adjusted EPS guidance range of $10.65 to $11.40, which includes approximately $2.14 in tariff refund benefits recognized to date",
          "the Company expects to invest between $5 billion and $6 billion in capital expenditures in 2027",
          "The Company's guidance excludes any potential future tariff refunds"],
    Q2: ["•Full-year net sales growth in a range around 5 percent",
         "•Full-year 2026 operating income margin rate in a range around 6 percent",
         "An updated GAAP and Adjusted EPS guidance range of $9.90 to $10.90, which includes second quarter tariff refund benefits of approximately $1.65"],
    FEB: ["Target Announces Executive Leadership Changes to Accelerate Growth, Confirms Q4 Financial Guidance"],
    CALL: ["While sales did slow down a bit in October, we've since seen sales accelerate again in November",
           "Our underperformance really comes down to 2 categories: women's fashion and shoes",
           "We're reducing style counts by approximately 20%",
           "Year-to-date sales in Fun 101 have grown in the high teens, of which about 40% of this growth is from trading cards. However, even when excluding the benefit from trading cards, Fun 101 is still delivering double-digit growth",
           "this year, we've opened 32 new stores, our largest number since 2009",
           "Michael Fiddelke, Chief Executive Officer; Cara Sylvester, Chief Merchandising Officer; Lisa Roath, Chief Operating Officer",
           "on-shelf availability improved by more than a full percentage point compared with last year",
           "We've expanded our modern science-led purchasing and replenishment capabilities from approximately 40% of our assortment last year to more than 90% today",
           "Altogether this year, we've entered 11 new markets",
           "we anticipate a similar level of repurchases in the fourth quarter, consistent with our commitment to maintain our middle A credit ratings. We ended the quarter with inventory of $16.1 billion, up approximately 8% from last year. The increase is in support of anticipated sales growth over the holiday season, investments to continue to improve on-shelf availability in our fastest-turning categories",
           "Chief Financial Officer - Jim Lee"],
    CNBC: ["Earnings per share: $2.65 vs. $2.07 expected", "Revenue: $27.07 billion vs. $26.56 billion expected",
           "Comparable sales rose 5.6%, compared with StreetAccount estimates of up 3.8%"],
}


def norm(s: str) -> str:
    s = s.replace("\\\"", '"')
    return re.sub(r"\s+", " ", s).replace("’", "'").replace("“", '"').replace("”", '"').replace("�", "")


def pct(a: float, b: float) -> float:
    return (a / b - 1) * 100


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    raw = DRAFT.read_text(encoding="utf-8")
    text = norm(raw[raw.index("## The answer"):raw.index("## Fact-check sheet")])
    f = figures("TGT")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    c1 = lambda a, b: round(pct(a, b), 1)  # noqa: E731
    assert (c1(27067, 25270), c1(1672, 948), c1(1211, 689)) == (7.1, 76.4, 75.8)
    need("t s", "| Sales | $27,067M | $25,270M | +7.1% |")
    need("t oi", "| Operating income | $1,672M | $948M | +76.4% |")
    need("t ne", "| Net earnings | $1,211M | $689M | +75.8% |")
    need("t eps", "| Earnings per share | $2.65 | $1.51 | +74.8% |")
    need("t aeps", "| Adjusted earnings per share | $2.65 | $1.78 | +48.8% |")
    need("ans", "Target's sales rose 7.1% to $27.1 billion in the quarter to 31 October 2026, and comparable sales rose 5.6% because more people shopped there. Earnings of $2.65 a share included $0.50 of tariff refunds")
    need("s stores", "Target, which runs more than 2,000 stores across the US")
    need("s sales", "$27.1 billion, up 7.1%. Comparable sales, at stores and websites open for more than a year, rose 5.6%, against 3.8% expected (StreetAccount)")
    need("s shop", "the number of transactions rose 5.0%. The amount spent on each rose 0.6%")
    need("s eps", "earnings of $2.65 a share, against $1.51 a year earlier and $2.07 expected (LSEG). Refunds of US tariffs added $0.50 of that")
    need("s fc", "to sales growth of around 6% for the year")
    need("ag1", "| Revenue | $26.56B | $27.07B |")
    need("ag2", "| Earnings per share | $2.07 | $2.65 |")
    need("ag3", "| Earnings per share without tariff refunds | | $2.15 |")
    need("ag4", "| Comparable sales growth | 3.8% | 5.6% |")
    need("sga", "Selling, general and administrative expenses were 21.9% of sales, against an adjusted 21.3% a year earlier")
    need("om", "rose to 6.2% from an adjusted 4.4%. Without the refunds it would have been about 5.1%")
    assert round(6.2 - 1.1, 1) == 5.1
    need("osa", "The chief operating officer, Lisa Roath, said on-shelf availability \"improved by more than a full percentage point\"")
    need("lee", "The finance chief, Jim Lee, said it expects to buy back a similar amount")
    need("sci", "now covers \"more than 90%\" of what it sells, up from about 40% a year earlier")
    need("cx", "Target spent $1.4 billion on stores and other investment in the quarter, $0.4 billion more than a year earlier. This year it has opened stores in 11 new markets")
    need("div", "In the quarter Target paid $527 million in dividends, against $518 million a year earlier, after raising its dividend per share by 1.8%. It bought back $251 million of its own shares, 1.6 million at an average of $155.49, and has about $8.0 billion left")
    need("inv", "It held $16.1 billion of inventory, about 8% more than a year earlier")
    assert round(pct(16144, 14896)) == 8
    need("roic", "Its return on invested capital over the past 12 months, after tax, was 16.5%, against 13.4% a year earlier")
    need("ref q", "$301 million before tax, or $0.50 a share")
    need("ref y", "about $2.14 a share")
    ex = 2.65 - 0.50
    assert round(ex, 2) == 2.15 and round(pct(ex, 1.78)) == 21 and ex > 2.07
    need("ex", "Without the refunds, earnings would have been $2.15 a share. That is 21% more than last year's adjusted $1.78")
    assert round(30.5 - 1.1, 1) == 29.4
    need("gm", "The refunds added 1.1 percentage points to the gross margin")
    need("gm2", "Without them it would have been about 29.4%, against 28.2% a year earlier")
    need("cs1", "| All | +5.6% | −2.7% |")
    need("cs2", "| Number of transactions | +5.0% | −2.2% |")
    need("cs3", "| Amount per transaction | +0.6% | −0.5% |")
    need("cs4", "| In stores | +4.6% | −3.8% |")
    need("cs5", "| Online | +9.8% | +2.4% |")
    cats = (c1(4046, 3190), c1(3525, 3232), c1(6406, 6008), c1(3691, 3838))
    assert cats == (26.8, 9.1, 6.6, -3.8), cats
    need("cats", "rose **26.8%**. Beauty rose 9.1% and food and drink 6.6%. Clothing and accessories fell 3.8%")
    need("fun", "which Target calls Fun 101")
    need("cards", "trading cards made up about 40% of Fun 101's growth so far this year")
    need("nonmerch", "rose 19.3%. Advertising revenue, mostly from Target's Roundel business, was $296 million, against $241 million")
    need("f1", "| Sales growth | around 5% | around 6% |")
    need("f2", "| Operating margin | around 6% | around 6.2% |")
    need("f3", "| Earnings per share | $9.90 to $10.90 | $10.65 to $11.40 |")
    need("f4", "| Of which, tariff refunds | about $1.65 | about $2.14 |")
    lo, hi, alo, ahi = 10.65 - 2.14, 11.40 - 2.14, 9.90 - 1.65, 10.90 - 1.65
    assert lo > alo and abs(hi - ahi) <= 0.011
    need("exfc", f"the forecast for earnings is **${lo:.2f} to ${hi:.2f}** a share, against ${alo:.2f} to ${ahi:.2f} in August")
    need("q4", f"Target has earned $8.47 a share so far this year, which leaves **${10.65 - 8.47:.2f} to ${11.40 - 8.47:.2f}** for the quarter to January")
    need("capex", "**$5 billion to $6 billion**")
    need("stores", "opened 32 new stores this year, its most since 2009")
    need("style", "Target is cutting the number of styles it sells \"by approximately 20%.\"")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"1973", "1974", "1975", "1987", "1989", "2000", "2001", "2002", "2004", "2007", "2009", "2012",
               "2016", "2019", "2021", "2022", "2025", "2026", "2027", "31", "18", "4", "40"}
    for n in sorted(set(re.findall(num, text)) - checked - ALLOWED):
        miss.append(("unchecked number", f"{n} appears in the draft but no check produces it"))
    corpus = " ".join(norm((SRC / fn).read_text(encoding="utf-8", errors="replace")) for fn in SOURCES)
    for q in re.findall(r'"([^"]+)"', text):
        if len(q) >= 5 and norm(q).rstrip(",.") not in corpus:
            miss.append(("quote", f"not word for word in any saved source: {q!r}"))
    print(f"{len(want) - len([x for x in miss if x[0] != 'unchecked number'])} of {len(want)} draft figures found; "
          f"{sum(len(v) for v in SOURCES.values())} source phrases, {len(bad)} failed (as at {f['as_of']})")
    for lbl, s in bad + miss:
        print(f"  MISSING {lbl}: {s!r}")
    sys.exit(1 if bad or miss else 0)


def measured(f: dict, need) -> None:  # noqa: ANN001
    MON = "January February March April May June July August September October November December".split()
    my = lambda d: f"{MON[int(d[5:7]) - 1]} {d[:4]}"  # noqa: E731
    with open(SRC / NASDAQ, encoding="utf-8") as fh:
        nq = {r["date"]: r for r in csv.DictReader(x for x in fh if not x.startswith("#"))}
    c = {k: float(v["close"]) for k, v in nq.items()}
    c17, c18, c4, ye = c["11/17/2026"], c["11/18/2026"], c["12/04/2026"], c["12/31/2025"]
    y26 = [d for d in c if d.endswith("2026")]
    iso = lambda d: d[6:] + d[:2] + d[3:5]  # noqa: E731
    rec_d, hi26 = max(c, key=c.get), max(y26, key=c.get)
    lo_d = min((d for d in c if iso(d) > iso(rec_d)), key=c.get)
    assert rec_d == "11/16/2021" and hi26 == "12/04/2026"
    rec = c[rec_d]
    mv = pct(c18, c17)
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-11-18" and (this["from"], this["to"]) == ("2026-11-17", "2026-11-18")
    assert abs(this["move"] - mv) < 0.02 and f["as_of"] == "2026-12-04"
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    sx = {r[0]: float(r[3]) for r in full["^GSPC"]}
    nx = {r[0]: float(r[3]) for r in full["^IXIC"]}
    spx, ndq = pct(sx["2026-11-18"], sx["2026-11-17"]), pct(nx["2026-11-18"], nx["2026-11-17"])
    assert spx < 0 < mv and ndq > 0
    need("answer", f"Its shares rose {mv:.1f}% that day")
    need("s sh", f"up **{mv:.1f}%** on 18 November, while the S&P 500 fell {abs(spx):.1f}%")
    op, hi = float(nq["11/18/2026"]["open"]), float(nq["11/18/2026"]["high"])
    need("d18", f"On 18 November Target's shares opened at **${op:.2f}**, {pct(op, c17):.1f}% above the previous close of ${c17:.2f}, rose as high as ${hi:.2f}, and closed at **${c18:.2f}**, up **{mv:.1f}%**. The S&P 500 fell {abs(spx):.1f}% and the Nasdaq Composite rose {ndq:.1f}% that day")
    need("now", f"By 4 December they had risen to **${c4:.2f}**, their highest close this year. They are up **{pct(c4, ye):.1f}%** on the year, but still **{abs(pct(c4, rec)):.1f}%** below their record close of **${rec:.2f}** on 16 November 2021")
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 43 and before[0]["release"][:7] == "2016-02" and before[-1]["release"][:7] == "2026-08"
    assert "2026-02-11" not in [r["release"] for r in rx]
    assert all(r["from"] != r["release"] for r in rx)
    need("rx n", f"We measured all {n} of Target's results releases before this one, from February 2016 to August 2026. Target reports before the market opens")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and {sum(abs(v) >= 10 for v in m)} by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"][:7] == "2022-05" and b["release"][:7] == "2019-08"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in May 2022")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in August 2019")
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    bigger = sum(abs(v) > abs(mv) for v in m)
    assert med > abs(mv)
    need("usual", f"So a {mv:.1f}% rise is a smaller move than usual for Target: {bigger} of the {n} earlier releases moved the shares more")
    falls = f["big_falls"]
    assert len(falls) == 6 and f["fall_threshold"] == -40 and f["first_bar"][:7] == "1973-02"
    need("falls n", "Counting dividends, Target's shares have fallen 40% or more six times since February 1973, as far back as our price history goes")
    for e in falls[:-1]:
        assert e["recovery_date"]
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {my(e['recovery_date'])} |")
    last = falls[-1]
    assert not last["recovery_date"] and last["peak_date"][:7] == "2021-11" and last["trough_date"] == "2025-11-20"
    need("fall last", f"| {my(last['peak_date'])} | {my(last['trough_date'])} | −{abs(last['depth_pct']):.1f}% | Not yet |")
    assert lo_d == "11/20/2025" and c4 / c[lo_d] > 2
    need("low", f"the shares reached their lowest point on 20 November 2025, at ${c[lo_d]:.2f}, and have more than doubled since")
    durs = [(int(e["recovery_date"][:4]) - int(e["peak_date"][:4]), e) for e in falls[:-1]]
    longest = max(durs, key=lambda x: x[0])[1]
    assert longest["peak_date"][:7] == "2007-07" and longest["recovery_date"][:7] == "2012-08"
    need("long", "The five before it all got back, the longest taking five years, from July 2007 to August 2012")


if __name__ == "__main__":
    main()
