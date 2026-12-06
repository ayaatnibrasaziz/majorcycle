"""Assert every figure and quote in draft 44 (Walmart, third quarter of fiscal 2027) against its source.

Same method as assert_crm.py:
  * SOURCE  — every raw number and phrase taken from Walmart must appear, as written, in the saved document it is
    attributed to (the Q3 and Q2 FY27 releases), the results call as The Motley Fool transcribed it, and
    CNBC;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen: the reactions, the falls counting
    dividends) and the traded prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_wmt.py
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
from recovery_episodes import episodes  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "44-walmart-q3-fy27-results.md"
SRC = ROOT / "earn-2026-dec" / "wmt"
REL, Q2, CALL, CNBC = "q3-release.txt", "q2-release.txt", "call-fool.txt", "news-cnbc.txt"
NASDAQ = "nasdaq-hist-WMT-20261206.csv"

SOURCES = {
    REL: ["Membership fee revenue grew 17% globally•Launched new membership bundle in the U.S., combining Walmart+ and Sam's Club Plus for $120 annually",
          "Repurchased 67.0 million shares YTD, or $7.8 billion3", "$22.4 billion remaining of the $30 billion authorization approved in February 2026",
          "Inventory of $70.6 billion, an increase of $5.3 billion, or 8.1%", "Inventory increased 5.2% reflecting strategic initiatives as well as cost inflation",
          "ROI at 15.4%", "Dividends paid | (5,913) | (5,630)",
          "Total revenues | 188,835 | 179,496 | 5.2 | %", "Operating income | 7,770 | 6,696 | 16.0 | %",
          "Consolidated net income attributable to Walmart | $ | 4,945 | $ | 6,143 | (19.5 | %)",
          "Diluted net income per common share attributable to Walmart | 0.62 | 0.77 | (19.5 | %)",
          "Other (gains) and losses | 341 | (2,081)", "Adjusted EPS | $0.65", "Adjusted EPS | $0.62",
          "Global eCommerce sales grew 17%", "Walmart U.S. eCommerce grew 23%",
          "Global advertising business2 up 25%. Walmart U.S. advertising2 up 37%",
          "Net sales | $125.0 | $120.7 | $4.3 | 3.6%", "Comp sales (ex. fuel)2 | 2.9% | 4.5%",
          "eCommerce contribution to comp | ~530 bps | ~440 bps",
          "Operating income growth affected by the lapping of a $0.7 billion share-based compensation charge at PhonePe",
          "Adjusted operating income (cc)4 | $ | 7,663 | NP | $ | 7,263 | NP | 5.5 | %",
          "Net sales (cc) | $ | 34,660 | 3.3 | % | $ | 185,541 | 4.4 | %",
          "Net sales | $25.9 | $23.6 | $2.4 | 10.0%", "Operating income | $0.5 | $0.7 | $(0.1) | (15.8%)",
          "allocation impact of the bundled membership",
          "Net sales | $35.9 | $33.5 | $2.3 | 7.0%", "Net sales (cc)1 | $34.7 | $33.5 | $1.1 | 3.3%",
          "Timing of BBD negatively affected net sales growth by about 500 bps with a corresponding benefit expected in Q4",
          "Net sales (cc) | Increase 3.5% to 4.5% | Increase 4.0% to 5.0% | Increase 4.9% to 5.2%",
          "Adj. operating income (cc) | Increase 6.0% to 8.0% | Increase 7.0% to 8.5% | Increase 8.0% to 8.6%",
          "Adj. EPS | $2.75 to $2.85 | $2.80 to $2.87 | $2.84 to $2.89",
          "Payments for property and equipment (capital expenditures) | (22,621) | (18,627)",
          "Free cash flow | $ | 6,815 | $ | 8,825", "with strength in store-fulfilled delivery"],
    Q2: ["Net sales (cc) | Increase 3.0% to 3.75%", "Operating income (cc) | Increase 2.0% to 4.0%",
         "Adjusted EPS | $0.62 to $0.64"],
    CALL: ["the gains we saw in food in particular were some of the largest that we have seen in three years",
           "John David Rainey: Simeon, good to speak with you",
           "During the quarter, we issued approximately $6.5 billion in long-term debt",
           "MFP impacted the reported Q3 comp by approximately 125 basis points, which was partially offset by approximately 60 basis points of growth, primarily from higher GLP-1 sales",
           "Excluding health and wellness, the Walmart U.S. comp increased 3.6%",
           "we are actually getting to a point where we are pretty close to break-even without advertising",
           "between diesel and transportation, it will be over $2 billion of incremental costs that we have had to navigate this year",
           "using the tariff refunds we received. We now have approximately 7,700 rollbacks across categories in the U.S.",
           "John David Rainey"],
    CNBC: ["Earnings per share: 65 cents adjusted vs. 64 cents expected",
           "Revenue: $188.84 billion vs. $187.27 billion expected"],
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
    f = figures("WMT")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    REV, REV0, OI, OI0, NI, NI0 = 188835, 179496, 7770, 6696, 4945, 6143
    c1 = lambda a, b: round(pct(a, b), 1)  # noqa: E731
    assert (c1(REV, REV0), c1(OI, OI0), c1(NI, NI0), c1(0.62, 0.77), c1(0.65, 0.62)) == (5.2, 16.0, -19.5, -19.5, 4.8)
    need("t rev", "| Revenue | $188,835M | $179,496M | +5.2% |")
    need("t oi", "| Operating income | $7,770M | $6,696M | +16.0% |")
    need("t ni", "| Net income | $4,945M | $6,143M | −19.5% |")
    need("t eps", "| Earnings per share | $0.62 | $0.77 | −19.5% |")
    need("t aeps", "| Adjusted earnings per share | $0.65 | $0.62 | +4.8% |")
    need("ans", "Walmart's revenue rose 5.2% to $188.8 billion in the quarter to October 2026, a little above analysts' estimates, and it raised its forecasts for the year again")
    need("s rev", "$188.8 billion, up 5.2%. Adjusted earnings were 65 cents a share, against 64 cents expected (LSEG)")
    need("s online", "online sales grew 17% around the world and 23% in Walmart's US stores business")
    need("s ads", "Walmart's advertising business grew 25%, and 37% in the US")
    need("gains", "A year earlier their value rose and added **$2,081 million** to profit; this quarter they lost $341 million. Adjusted earnings leave such gains and losses out, and rose 4.8%")
    need("phonepe", "Operating income rose 16.0% partly because a year earlier Walmart took a $0.7 billion charge at PhonePe")
    need("adj oi", "at constant exchange rates, operating income rose 5.5%")
    need("ag1", "| Revenue | $187.27B | $188.84B |")
    need("ag2", "| Adjusted earnings per share | $0.64 | $0.65 |")
    need("food", "The finance chief said the market share Walmart gained in food was \"some of the largest that we have seen in three years.\"")
    need("mem", "fees from memberships rose 17% around the world. In the quarter Walmart launched a $120-a-year bundle")
    need("bb", "So far this year Walmart has bought back 67.0 million of its own shares for $7.8 billion, and has $22.4 billion left of the $30 billion its board approved in February. It has paid $5.9 billion in dividends, against $5.6 billion a year earlier. In the quarter it borrowed about $6.5 billion")
    need("inv", "It held $70.6 billion of inventory, $5.3 billion or 8.1% more than a year earlier. In the US stores business it rose 5.2%")
    need("roi", "was 15.4%")
    need("guide q3", "sales would grow 3.0% to 3.75% this quarter, operating income 2.0% to 4.0%, and adjusted earnings would be 62 to 64 cents a share")
    need("q3 sales", "sales up **4.4%** at constant exchange rates;")
    need("q3 oi", "adjusted operating income up **5.5%** at constant exchange rates;")
    need("q3 eps", "adjusted earnings of **65 cents**.")
    need("us t1", "| Sales | $125.0B | $120.7B |")
    need("us t2", "| Comparable sales growth, without fuel | 2.9% | 4.5% |")
    need("us t3", "| Of which, from online sales | about 5.3 points | about 4.4 points |")
    assert 2.9 - 5.3 < 0
    need("comp", "Comparable sales, at stores and websites open for a year or more, grew 2.9%")
    need("comp2", "added about 5.3 percentage points of that. So the rest of its comparable sales were lower than a year earlier")
    need("mfp", "took about 125 basis points (1.25 percentage points) off the comparison, partly offset by higher sales of GLP-1 weight-loss and diabetes drugs. Leaving out health and wellness, comparable sales grew 3.6%")
    need("be", "Walmart's US online business is now \"pretty close to break-even,\" Rainey said")
    need("sams", "sold 10.0% more, but its operating income fell 15.8%")
    need("intl", "**International** sales rose 7.0%, or 3.3% at constant exchange rates")
    need("bbd", "which took about 5 percentage points off International's growth")
    need("fc1", "| Sales growth | 3.5–4.5% | 4.0–5.0% | 4.9–5.2% |")
    need("fc2", "| Adjusted operating income growth | 6.0–8.0% | 7.0–8.5% | 8.0–8.6% |")
    need("fc3", "| Adjusted earnings per share | $2.75–2.85 | $2.80–2.87 | $2.84–2.89 |")
    need("diesel", "Rainey said diesel and transport would add more than $2 billion of costs this year")
    need("rollbacks", "now has about 7,700 price cuts in its US stores")
    need("capex", "Its capital spending so far this year was $22.6 billion, against $18.6 billion a year earlier, so its free cash flow fell to $6.8 billion from $8.8 billion")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"1972", "1974", "1977", "1983", "1984", "1987", "1989", "1990", "1991", "1993", "1996", "1997",
               "1999", "2000", "2011", "2015", "2016", "2017", "2022", "2025", "2026", "2027", "31", "1", "2",
               "3", "4", "1"}
    for n in sorted(set(re.findall(num, text)) - checked - ALLOWED):
        miss.append(("unchecked number", f"{n} appears in the draft but no check produces it"))
    corpus = " ".join(norm((SRC / fn).read_text(encoding="utf-8", errors="replace")) for fn in SOURCES)
    for q in re.findall(r'"([^"]+)"', text):
        if len(q) >= 8 and norm(q).rstrip(",.") not in corpus:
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
    c18, c19, c4, ye = c["11/18/2026"], c["11/19/2026"], c["12/04/2026"], c["12/31/2025"]
    y26 = [d for d in c if d.endswith("2026")]
    rec_d, low_d = max(c, key=c.get), min(y26, key=c.get)
    assert rec_d == "05/19/2026" and low_d == "08/27/2026"
    rec, low = c[rec_d], c[low_d]
    mv = pct(c19, c18)
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-11-19" and (this["from"], this["to"]) == ("2026-11-18", "2026-11-19")
    assert abs(this["move"] - mv) < 0.02 and f["as_of"] == "2026-12-04"
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    sx = {r[0]: float(r[3]) for r in full["^GSPC"]}
    nx = {r[0]: float(r[3]) for r in full["^IXIC"]}
    spx, ndq = pct(sx["2026-11-19"], sx["2026-11-18"]), pct(nx["2026-11-19"], nx["2026-11-18"])
    assert spx < mv < 0 and ndq < 0
    need("answer", f"Its shares fell {abs(mv):.1f}% that day, while the S&P 500 fell {abs(spx):.1f}%")
    need("s sh", f"down **{abs(mv):.1f}%** on 19 November, on a day the S&P 500 fell {abs(spx):.1f}% and the Nasdaq Composite {abs(ndq):.1f}%")
    op = float(nq["11/19/2026"]["open"])
    need("d19", f"On 19 November Walmart's shares opened at **${op:.2f}**, {abs(pct(op, c18)):.1f}% below the previous close of ${c18:.2f}, and closed at **${c19:.2f}**, down **{abs(mv):.1f}%**. It was a weak day for the market: the S&P 500 fell **{abs(spx):.1f}%** and the Nasdaq Composite **{abs(ndq):.1f}%**")
    may, aug = before[-2], before[-1]
    assert may["release"] == "2026-05-21" and aug["release"] == "2026-08-20" and may["move"] < 0 and aug["move"] < 0
    need("prev", f"they fell {abs(may['move']):.1f}% in May and {abs(aug['move']):.1f}% in August. After August they fell to **${low:.2f}** on 27 August, their lowest close this year")
    need("now", f"At **${c4:.2f}** on 4 December they are up **{pct(c4, ye):.1f}%** on the year and {pct(c4, low):.1f}% above that low, and {abs(pct(c4, rec)):.1f}% below their record close of **${rec:.2f}** on 19 May")
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 43 and before[0]["release"] == "2016-02-18" and before[-1]["release"] == "2026-08-20"
    assert all(r["from"] != r["release"] for r in rx)
    need("rx n", f"We measured all {n} of Walmart's results releases before this one, from February 2016 to August 2026. Walmart reports before the market opens")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and {sum(abs(v) >= 10 for v in m)} by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"] == "2022-05-17" and b["release"] == "2017-11-16"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in May 2022")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in November 2017")
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    need("usual", f"So a {abs(mv):.1f}% fall is a small move for Walmart: {sum(abs(v) < abs(mv) for v in m)} of the {n} earlier releases moved the shares less")
    falls = f["big_falls"]
    assert len(falls) == 7 and f["fall_threshold"] == -30 and f["first_bar"][:7] == "1972-08"
    need("falls n", "Counting dividends, Walmart's shares have fallen 30% or more seven times since August 1972, as far back as our price history goes")
    for e in falls:
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {my(e['recovery_date'])} |")
    assert all(e["recovery_date"] for e in falls)
    assert falls[5]["peak_date"][:7] == "1999-12" and falls[5]["recovery_date"][:7] == "2011-11"
    need("long", "All seven got back to their record, but one took almost 12 years, from December 1999 to November 2011")
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        d = json.load(fh)
    since = [e for e in episodes(d["full"]["WMT"], d["as_of"]) if e["peak_date"] > "2015-12-31"]
    deep = min(since, key=lambda e: e["depth_pct"])
    assert deep["peak_date"][:4] == "2022"
    need("since2015", f"Since the 2015 fall, the deepest has been {abs(deep['depth_pct']):.1f}%, in 2022")


if __name__ == "__main__":
    main()
