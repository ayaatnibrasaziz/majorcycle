"""Assert every figure and quote in draft 41 (Marvell, third quarter of fiscal 2027) against its source.

Same method as assert_crm.py:
  * SOURCE  — every raw number and phrase taken from Snowflake must appear, as written, in the saved document it is
    attributed to (the Q3 and Q2 FY27 releases, the Form 10-Q, the Lumentum deal release), the results call as The
    Motley Fool transcribed it, and Reuters;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen: the reactions, the falls counting
    dividends) and the traded prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_mrvl.py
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
os.environ.setdefault("EARN_DATA", str(ROOT / "earn-dec-mrvl-2026-DATA.json.gz"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from earn_figures import figures  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "41-marvell-q3-fy27-results.md"
SRC = ROOT / "earn-2026-dec" / "mrvl"
REL, Q2, TENQ, LITE, CALL, RTR = ("q3-release.txt", "q2-release.txt", "form-10q.txt", "lumentum-release.txt",
                                  "call-fool.txt", "news-reuters.txt")
NASDAQ = "nasdaq-hist-MRVL-20261206.csv"

SOURCES = {
    REL: ["Cash flow from operations for the third quarter was $775.5 million, a record high",
          "Repurchases of common stock | (200.0 | ) | (1,300.0 | )", "Dividend payments to stockholders | (53.9 | ) | (50.8 | )",
          "October 31, 2026 | January 31, 2026", "Cash and cash equivalents | $ | 3,922.0 | $ | 2,638.8",
          "Net revenue | $ | 3,155.2 | $ | 2,739.3 | $ | 2,074.5", "Operating income | 643.9 | 459.7 | 357.8",
          "Net income | $ | 693.1 | $ | 308.0 | $ | 1,901.3",
          "Net income per share — diluted | $ | 0.75 | $ | 0.33 | $ | 2.20",
          "Non-GAAP diluted net income per share | $ | 1.11 | $ | 0.94 | $ | 0.76",
          "Gain on sale of business | — | — | (1,830.4 | )",
          "Data center | $ | 2,650.4 | $ | 2,171.5 | $ | 1,517.9 | 75 | % | 22 | %",
          "Communications and other | 504.8 | 567.8 | 556.6 | (9 | )% | (11 | )%",
          "Data center | 84 | % | 79 | % | 73 | %",
          "Non-GAAP gross margin | 58.4 | % | 58.9 | % | 59.7 | %",
          "Net revenue is expected to be $3.900 billion +/- 5%.", "Non-GAAP gross margin is expected to be 59.0% to 60.0%.",
          "automotive ethernet business sale on August 14, 2025",
          "we are targeting combined company non-GAAP EPS of over $35, meaningfully higher than our stand-alone target of over $30",
          "we’re increasingly optimistic about our goal to close by the end of calendar 2027",
          "Enterprise networking", "Carrier infrastructure", "Consumer ·",
          "$5.2 million above the mid-point of the Company’s guidance provided on August 27, 2026"],
    Q2: ["Net revenue is expected to be $3.150 billion +/- 5%.", "Non-GAAP gross margin is expected to be 57.5% to 58.5%."],
    TENQ: ["Customer A | 22% | 11% | 18% | 14%", "Distributor A | 46% | 38% | 45% | 36%",
           "issued a warrant to a customer for the purchase of up to 59.0 million shares",
           "at an exercise price of $206.58 per share. The warrant has an exercise term of seven years",
           "vest primarily based on the customer’s achievement of qualifying product revenue milestones and are recognized as a reduction to revenue as qualifying revenues are recognized during the vesting term",
           "a total fair value of $8.1 billion",
           "On March 31, 2026, the Company completed the issuance and sale of 2.0 million shares of Series A Convertible Preferred Stock",
           "to NVIDIA Corporation (“NVIDIA”), for an aggregate purchase price of $2.0 billion",
           "initial conversion price of approximately $91.84 per share into an aggregate maximum of approximately 21.8 million shares of common stock"],
    LITE: ["a fixed exchange ratio of 4.500 shares of Marvell common stock for each share of Lumentum common stock",
           "The transaction has an implied enterprise value of $115 billion for Lumentum, representing approximately $1,132 per share of Lumentum common stock",
           "as of October 28, 2026, the last trading day before market speculation regarding a potential transaction began",
           "current Marvell stockholders will own approximately 67% of the combined company",
           "The transaction is expected to close in the first half of calendar year 2028",
           "high-performance lasers"],
    CALL: ["Against the backdrop of increasing investor concerns regarding the sustainability of AI demand, we are seeing the opposite with a significant upward revision",
           "We expect data center to remain the primary growth driver with revenue expected to rise 100% year-over-year in fiscal 2028, above the more than 80% growth implied by our Investor Day outlook",
           "Now let's turn to our custom business within Data Center",
           "We remain confident that this business will more than double year-over-year in fiscal 2028, followed by even stronger growth in fiscal 2029 when we expect revenue to more than triple and exceed $12 billion",
           "In XPUs, we are looking forward to revenue contribution starting from our new Tier 1 XPU program next year",
           "Within scale-out switching, our business remains on track to more than double this year",
           "We expect this growth rate to further accelerate and more than double again in fiscal 2028",
           "The transition from copper to optics in scale-up networks is happening now",
           "Matthew (Matt) J. Murphy: Thanks, Ross",
           "sequential growth of nearly 24% and year-over-year growth of more than 75%",
           "We now expect fiscal 2028 revenue of over $22 billion, representing more than 80% year-over-year growth",
           "raise our fiscal 2028 revenue target from $18 billion to $20 billion",
           "a total increase of more than $4 billion since our last earnings call", "On October 6, we held our Investor Day",
           "more than $1 billion in run rate cost synergies we expect to achieve approximately 1 year after the close"],
    RTR: ["Its shares fell 1.5% in extended trading",
          "Fourth-quarter revenue is expected to be $3.9 billion, plus or minus 5%, compared with analysts’ average estimate of $3.75 billion, according to data compiled by LSEG"],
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
    f = figures("MRVL")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    REV, REV0, DC, DC0, OT, OT0 = 3155.2, 2074.5, 2650.4, 1517.9, 504.8, 556.6
    OI, OI0, NI, NI0 = 643.9, 357.8, 693.1, 1901.3
    ch = lambda a, b: round(pct(a, b))  # noqa: E731
    assert (ch(REV, REV0), ch(DC, DC0), ch(OT, OT0), ch(OI, OI0), ch(NI, NI0), ch(0.75, 2.20), ch(1.11, 0.76)) == (52, 75, -9, 80, -64, -66, 46)
    need("t rev", "| Revenue | $3,155M | $2,075M | +52% |")
    need("t dc", "| Data centre revenue | $2,650M | $1,518M | +75% |")
    need("t ot", "| Other revenue | $505M | $557M | −9% |")
    need("t oi", "| Operating income | $644M | $358M | +80% |")
    need("t ni", "| Net income | $693M | $1,901M | −64% |")
    need("t eps", "| Earnings per share | $0.75 | $2.20 | −66% |")
    need("t aeps", "| Adjusted earnings per share | $1.11 | $0.76 | +46% |")
    need("ans", "Marvell's revenue rose 52% to a record $3,155 million in the quarter to October 2026, and it forecast $3.9 billion")
    need("s rev", "a record $3,155 million, up 52% from $2,075 million a year earlier. Marvell had already given this figure on 2 November")
    need("s dc", "revenue from data centres rose 75% to $2,650 million, 84% of the total")
    need("s fc", "$3.9 billion for the quarter to January, give or take 5%, against the $3.75 billion analysts expected (LSEG). For its next financial year Marvell now expects more than $22 billion")
    assert 22 == 2 * 11
    need("s cust", "a single customer bought 22% of everything Marvell sold in the quarter, twice its share a year earlier, and Marvell gave a customer the right to buy up to 59 million of its shares")
    need("gain", "added a **$1,830 million** gain to profit in that quarter. Adjusted earnings per share, which leaves out such gains and the cost of paying staff in shares, rose 46%")
    need("other", "brought in 9% less than a year earlier, and data centres went from 73% of revenue to 84%")
    need("q4", "Marvell's forecast for the quarter to January is **$3.9 billion**, give or take 5%. That would be nearly 24% more than this quarter and more than 75% more than a year earlier")
    assert round(pct(3900, REV), 1) == 23.6
    need("q4 lseg", "it is above the $3.75 billion analysts expected, according to LSEG data reported by Reuters")
    assert 22 - 4 == 18
    need("fy28", "Marvell expects revenue of more than **$22 billion** in its next financial year, to January 2028, more than 80% above this one. That target was $18 billion at its August results and $20 billion at its investor day on 6 October")
    need("q3 vs fc", "Marvell gave $3,150 million, give or take 5%, as its forecast for this quarter in August, and reported $3,155 million")
    assert 57.5 < 58.4 > 58.0 and 58.4 < 59.7
    need("gm", "Its adjusted gross margin was **58.4%**, above the middle of its 57.5% to 58.5% range, though below the 59.7% of a year earlier. It expects 59.0% to 60.0% next quarter")
    need("custA", "bought **22%** of its revenue in the quarter, up from 11% a year earlier. A single distributor, which sells Marvell's chips on to others, accounted for **46%**, up from 38%")
    need("warrant", "the right to buy up to **59.0 million** Marvell shares at **$206.58** each, over seven years")
    need("warrant2", "Marvell valued the warrant at **$8.1 billion**")
    need("nvda", "**$2.0 billion** that NVIDIA paid in March for preferred shares in Marvell, which can turn into about 21.8 million ordinary shares at about $91.84 each")
    need("lite", "**4.5 Marvell shares** for each Lumentum share. At the prices on 28 October, the last trading day before talk of a deal began, that valued Lumentum at about **$1,132 a share** and the whole business at $115 billion, including its debt. Marvell's current shareholders would own about 67%")
    need("syn", "more than $1 billion a year of cost savings within a year of completing it, and is aiming for adjusted earnings of more than $35 a share in its financial year 2031, against more than $30 without Lumentum")
    need("close", "complete the deal by the end of 2027, earlier than the first half of 2028 it gave on 2 November")

    need("g dc", "revenue up 100%, above the growth of more than 80% implied by its investor day outlook in October")
    need("g cu", "to \"more than double,\" and then to \"more than triple and exceed $12 billion\" the year after")
    need("g sw", "to more than double this year and again next year")
    need("cash", "Marvell's operations brought in a record $775.5 million of cash in the quarter. It spent $200 million buying back its own shares, against $1,300 million a year earlier, and paid $53.9 million in dividends. It ended October with $3,922 million of cash, against $2,639 million at the start of its financial year")
    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"2025", "2026", "2027", "2028", "2000", "2016", "2023", "2021", "2024", "2001", "2005", "2006", "2008",
               "2020", "31", "1", "2", "3", "4"}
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
    c30, c1, c2, c3, c4, ye = c["11/30/2026"], c["12/01/2026"], c["12/02/2026"], c["12/03/2026"], c["12/04/2026"], c["12/31/2025"]
    y26 = [d for d in c if d.endswith("2026")]
    rec_d, low_d = max(y26, key=c.get), min(y26, key=c.get)
    assert max(c, key=c.get) == rec_d == "06/04/2026" and low_d == "02/04/2026"
    nov_d = min((d for d in y26 if d.startswith("11/")), key=c.get)
    assert nov_d == "11/20/2026"
    rec = c[rec_d]
    mv = pct(c2, c1)
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-12-01" and (this["from"], this["to"]) == ("2026-12-01", "2026-12-02")
    assert abs(this["move"] - mv) < 0.02 and f["as_of"] == "2026-12-04"
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    sx = {r[0]: float(r[3]) for r in full["^GSPC"]}
    nx = {r[0]: float(r[3]) for r in full["^IXIC"]}
    spx, ndq = pct(sx["2026-12-02"], sx["2026-12-01"]), pct(nx["2026-12-02"], nx["2026-12-01"])
    assert abs(spx) < 0.05 and round(ndq, 1) == -0.4
    need("answer", f"Its shares barely moved the next day, up {mv:.1f}%, after falling by more than half since June")
    r2 = nq["12/02/2026"]
    op, lo = float(r2["open"]), float(r2["low"])
    need("s sh", f"up {mv:.1f}% on 2 December, after opening {abs(pct(op, c1)):.1f}% lower. They are {abs(pct(c4, rec)):.1f}% below their June record")
    need("d1", f"Marvell's shares rose {pct(c1, c30):.1f}% on 1 December, before its results, to **${c1:.2f}**. They fell 1.5% in late trading after the results, Reuters reported. On 2 December they opened at **${op:.2f}**, {abs(pct(op, c1)):.1f}% lower, fell as low as ${lo:.2f}, and then recovered to close at **${c2:.2f}**, up **{mv:.1f}%**. The S&P 500 was flat and the Nasdaq Composite fell {abs(ndq):.1f}% the same day")
    need("d34", f"On 3 December the shares rose {pct(c3, c2):.1f}%, and on 4 December they fell {abs(pct(c4, c3)):.1f}% to **${c4:.2f}**")
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    assert c[rec_d] / c[low_d] > 4
    nx28 = pct(nx["2026-11-02"], nx["2026-10-28"])
    need("year", f"Marvell's shares more than quadrupled from their low of ${c[low_d]:.2f} on 4 February to a record close of **${rec:.2f}** on 4 June. They were still at ${c['10/28/2026']:.2f} on 28 October. By the day the Lumentum deal was announced, 2 November, they had fallen **{abs(pct(c['11/02/2026'], c['10/28/2026'])):.1f}%**, to ${c['11/02/2026']:.2f}, while the Nasdaq Composite fell {abs(nx28):.1f}%, and they kept falling to **${c[nov_d]:.2f}** on 20 November, {abs(pct(c[nov_d], rec)):.1f}% below the record")
    need("ytd", f"They are up **{pct(c4, ye):.1f}%** on the year, but **{abs(pct(c4, rec)):.1f}%** below that record")
    worth = 4.5 * c4
    need("worth", f"At Marvell's close on 4 December, 4.5 shares were worth **${worth:.2f}**, about {round(-pct(worth, 1132)):d}% less than at the start")
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 43 and before[0]["release"] == "2016-07-19" and before[-1]["release"] == "2026-08-27"
    pre = [r for r in before if r["from"] != r["release"]]
    assert [r["release"] for r in pre] == ["2016-09-06"]
    need("rx n", f"We measured all {n} of Marvell's results releases before this one, from July 2016 to August 2026. Marvell reports after the market closes, except once in September 2016, when it reported before the open")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and {sum(abs(v) >= 10 for v in m)} by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"] == "2025-03-05" and b["release"] == "2023-05-25"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in March 2025")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in May 2023")
    assert all(v != 0 for v in m)
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    less = sum(abs(v) < abs(mv) for v in m)
    need("usual", f"So a {mv:.1f}% rise is one of Marvell's smallest moves on results: only {less} of the {n} moved less")
    falls = f["big_falls"]
    assert len(falls) == 5 and f["fall_threshold"] == -40 and f["first_bar"] == "2000-06-30"
    need("falls n", "Counting dividends, Marvell's shares have fallen 40% or more five times since June 2000, when they began trading")
    for e in falls:
        back = my(e["recovery_date"]) if e["recovery_date"] else "Not yet"
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {back} |")
    assert falls[-1]["recovery_date"] is None and all(e["recovery_date"] for e in falls[:-1])
    long_ = falls[1]
    assert long_["peak_date"][:7] == "2006-01" and long_["recovery_date"][:7] == "2020-05"
    need("long", "The first four all got back to their record, but one took more than 14 years, from January 2006 to May 2020")
    last = falls[-1]
    assert abs(last["depth_pct"] - falls[2]["depth_pct"]) < 1 and abs(last["depth_pct"] - falls[3]["depth_pct"]) < 1
    assert last["peak_date"] == "2026-06-04" and last["trough_date"] == "2026-11-20"
    need("fast", "The latest fall is as deep as the two before it, and it happened in under six months")


if __name__ == "__main__":
    main()
