"""Assert every figure and quote in draft 45 (Home Depot, third quarter of fiscal 2026) against its source.

Same method as assert_wmt.py:
  * SOURCE  — every raw number and phrase taken from Home Depot must appear, as written, in the saved document it
    is attributed to (the Q3 and Q2 fiscal 2026 releases, the 10-Q, the leadership 8-K and release), the results
    call as The Motley Fool transcribed it, and CNBC;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen: the reactions, the falls counting
    dividends) and the traded prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_hd.py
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

DRAFT = Path(__file__).resolve().parents[1] / "45-home-depot-q3-2026-results.md"
SRC = ROOT / "earn-2026-dec" / "hd"
REL, Q2, TENQ, CEO, CEO8K, CALL, CNBC = ("q3-release.txt", "q2-release.txt", "form-10q.txt", "ceo-release.txt",
                                         "ceo-8k.txt", "call-fool.txt", "news-cnbc.txt")
NASDAQ = "nasdaq-hist-HD-20261206.csv"

SOURCES = {
    REL: ["the world's largest home improvement retailer",
          "Repayments of long-term debt | (4,910) | (3,404)", "Cash dividends | (6,968) | (6,863)",
          "Merchandise inventories | 27,603 | 26,203",
          "Net sales | $ | 43,398 | $ | 41,352 | 4.9 | %", "Gross profit | 14,220 | 13,815 | 2.9",
          "Operating income | 5,479 | 5,353 | 2.4", "Net earnings | $ | 3,713 | $ | 3,601 | 3.1 | %",
          "Diluted earnings per share | $ | 3.72 | $ | 3.62 | 2.8",
          "Adjusted diluted earnings per share (Non-GAAP) | $ | 3.86 | $ | 3.74 | 3.2 | % | $ | 12.22 | $ | 11.99",
          "Operating margin (1) | 12.6 | % | 12.9 | %",
          "Comparable sales (% change) | 2.2 | % | 0.2 | %",
          "Comparable customer transactions (% change) (1) | (0.5) | % | (1.6) | %",
          "Comparable average ticket (% change) (1) | 3.0 | % | 1.8 | %",
          "Average ticket (1) | $ | 93.09 | $ | 90.39",
          "•Total sales growth of approximately 4.5% •Comparable sales growth of approximately 1.4%",
          "•Operating margin of approximately 12.4%",
          "•Adjusted(1) diluted earnings-per-share to grow approximately 2.0% from $14.69 in fiscal 2025",
          "acquired intangible asset amortization"],
    Q2: ["•Total sales growth of approximately 2.5% to 4.5% •Comparable sales growth of approximately flat to 2.0%",
         "•Operating margin of approximately 12.4% to 12.6%",
         "•Adjusted(1) diluted earnings-per-share to grow approximately flat to 4.0% from $14.69 in fiscal 2025"],
    TENQ: ["In March 2024, we paused share repurchases and have not resumed share repurchase activity as of November 1, 2026. As of November 1, 2026, approximately $11.7 billion of the $15.0 billion share repurchase authorization remained available",
            "The decrease in ROIC was primarily driven by higher average equity due to our ongoing pause in share repurchases",
           "sales from our acquisitions of GMS, which was acquired on September 4, 2025, and Mingledorff’s, which was acquired on May 11, 2026",
           "a leading distributor of specialty building products",
           "a leading wholesale distributor of HVAC equipment, parts, and supplies",
           "Online sales represented 16.5% of net sales during the third quarter of fiscal 2026 and increased by 12.8%",
           "reflects incremental cost pressures related to fuel, energy, and other product input costs, as well as the inclusion of GMS in our consolidated results for the full third quarter of fiscal 2026",
           "a leading specialty trade distributor of roofing and building products"],
    CEO: ["appointed Richard McPhail as chief executive officer and elected him to the company’s board, effective November 23, 2026",
          "Ann-Marie Campbell Promoted to President and COO; Jordan Broggi Appointed as EVP and CFO",
          "McPhail joined the company in 2005"],
    CEO8K: ["concluded his temporary medical leave"],
    CALL: ["we posted our highest comp sales growth in 4 years",
           "By the way, we posted the highest online comp in 5 years this quarter",
           "In the U.S., our Northern and Western divisions posted positive comps, and the Southern division was essentially flat. Mexico, Canada and SRS also posted positive comps",
           "13 of our 16 merchandising departments posted positive comps",
           "All of our Pro cohorts positively comped in the quarter",
           "Richard McPhail: I think it's still appropriate given inflation levels now to think of 3% comp as that fulcrum point on operating expense leverage",
           "given the fact our investments are working, the right equation has been to reinvest that productivity",
           "we paid approximately $2.3 billion in dividends to our shareholders",
           "we invested approximately $955 million back into our business in the form of capital expenditures",
           "merchandise inventories were $27.6 billion, up approximately $1.4 billion compared to the third quarter of 2025",
           "return on invested capital was 24.5%, down from 26.3% in the third quarter of fiscal 2025",
           "we opened 8 net new stores, bringing our total store count to 2,372",
           "we're on track to meet the $400 million goal that we laid out for 2026, and we look to double that in '27",
           "with comps of positive 1.1% in August, positive 3.8% in September and positive 1.8% in October",
           "customers continue to engage in smaller repair and maintenance projects",
           "Big-ticket comp transactions, or those over $1,000, were positive 4.5%",
           "Our big-ticket performance was driven by strength in power and appliances",
           "There was a spike in both the 10-year and the 30-year fixed-rate mortgage during the third quarter. Your trends peaked in September, moderated in October",
           "the first few weeks of November are consistent with that guidance",
           "we made a few acquisitions during the year, notably building up our HVAC vertical at SRS. And so that sort of tipped the margin guidance down to the lower level",
           "strength in categories that are accretive to sales and accretive to earnings, but just carry a different margin",
           "For the year, we expect SRS to deliver low single-digit percent organic sales growth",
           "the interim Office of the CEO structure we put in place during my leave will conclude",
           "I will continue to serve as Chair of our Board", "William Bastek",
           "Executive Vice President of Merchandising - Billy Bastek"],
    CNBC: ["Earnings per share: $3.86 adjusted vs. $3.84 expected",
           "comparable sales rose 2.2% during the period, compared with estimates of up 1.8%, according to StreetAcc",
           "Revenue: $43.4 billion vs. $42.80 billion expected",
           "Decker, CEO since 2022, had been on temporary medical leave since August",
           "Richard McPhail, will become CEO"],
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
    f = figures("HD")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    S, S0, OI, OI0, NE, NE0, GP, GP0 = 43398, 41352, 5479, 5353, 3713, 3601, 14220, 13815
    c1 = lambda a, b: round(pct(a, b), 1)  # noqa: E731
    assert (c1(S, S0), c1(OI, OI0), c1(NE, NE0), c1(3.72, 3.62), c1(3.86, 3.74)) == (4.9, 2.4, 3.1, 2.8, 3.2)
    assert (round(GP / S * 100, 1), round(GP0 / S0 * 100, 1)) == (32.8, 33.4)
    assert (round(OI / S * 100, 1), round(OI0 / S0 * 100, 1)) == (12.6, 12.9)
    need("t s", "| Sales | $43,398M | $41,352M | +4.9% |")
    need("t oi", "| Operating income | $5,479M | $5,353M | +2.4% |")
    need("t ne", "| Net earnings | $3,713M | $3,601M | +3.1% |")
    need("t eps", "| Earnings per share | $3.72 | $3.62 | +2.8% |")
    need("t aeps", "| Adjusted earnings per share | $3.86 | $3.74 | +3.2% |")
    need("ans", "Home Depot's sales rose 4.9% to $43.4 billion in the quarter to 1 November 2026, and sales at its existing stores rose 2.2%, its fastest in four years. The same morning it named its finance chief, Richard McPhail, chief executive")
    need("s sales", "$43.4 billion, up 4.9%. Comparable sales, at stores and websites open for a year or more, rose 2.2%")
    need("s eps", "adjusted earnings rose to $3.86 a share from $3.74, against $3.84 expected (LSEG)")
    need("s gm", "32.8% against 33.4%")
    need("s ceo", "Richard McPhail replaced Ted Decker on 23 November")
    need("ag1", "| Revenue | $42.80B | $43.40B |")
    need("ag2", "| Adjusted earnings per share | $3.84 | $3.86 |")
    need("ag3", "| Comparable sales growth | 1.8% | 2.2% |")
    need("on5", "online comparable sales grew the most in five years")
    need("dept", "Of Home Depot's 16 merchandising departments, 13 grew comparable sales")
    need("fulc", "\"to think of 3% comp as that fulcrum point on operating expense leverage.\" In other words, at comparable sales growth below about 3%, as this year's 1.4%")
    need("cash", "In the quarter Home Depot paid about $2.3 billion in dividends and spent about $955 million on its stores and other investment.")
    need("debt", "In the nine months to November it repaid $4.9 billion of long-term debt")
    need("inv", "It ended the quarter with $27.6 billion of inventory, about $1.4 billion more than a year earlier")
    assert 27603 - 26203 == 1400
    need("roic", "over the past 12 months was 24.5%, against 26.3% a year earlier")
    need("bb", "It paused buying back its own shares in March 2024 and has not started again; $11.7 billion of the $15.0 billion its board approved is unused")
    need("roic2", "mainly, it said, because pausing buy-backs has left it with more equity")
    need("st", "It opened a net 8 stores in the quarter, for 2,372 in all")
    need("xs", "is on track to reach the $400 million it targeted with SRS for 2026")
    need("acq", "GMS, a building-materials distributor bought in September 2025, and Mingledorff's, an air-conditioning and heating distributor bought in May 2026")
    need("om", "Operating income was 12.6% of sales, against 12.9% a year earlier")
    need("c1", "| Comparable sales growth | 2.2% | 0.2% |")
    need("c2", "| Comparable customer transactions | −0.5% | −1.6% |")
    need("c3", "| Comparable average ticket | +3.0% | +1.8% |")
    need("c4", "| Average ticket | $93.09 | $90.39 |")
    assert c1(93.09, 90.39) == 3.0
    need("big", "though purchases over $1,000 rose 4.5% in number, led by power tools and appliances")
    need("online", "Online sales rose 12.8% and made up 16.5% of sales")
    need("months", "Comparable sales rose 1.1% in August, 3.8% in September and 1.8% in October")
    need("f1", "| Sales growth | 2.5% to 4.5% | about 4.5% |")
    need("f2", "| Comparable sales growth | flat to 2.0% | about 1.4% |")
    need("f3", "| Operating margin | 12.4% to 12.6% | about 12.4% |")
    need("f4", "| Adjusted earnings per share growth | flat to 4.0% | about 2.0% |")
    need("fy", "| Forecast for the year to January 2027 | In August | Now |")
    fy = 14.69 * 1.02
    q4, q40 = fy - 12.22, 14.69 - 11.99
    assert (round(fy, 2), round(q4, 2), round(q40, 2)) == (14.98, 2.76, 2.70)
    need("q4", f"Adjusted earnings of 2.0% more than last year's $14.69 would be about ${fy:.2f} a share. Home Depot has earned $12.22 so far, which leaves about **${q4:.2f}** for the quarter to January, against ${q40:.2f} a year earlier")
    need("srs", "to low single-digit growth in sales from businesses it already owned")
    need("ceo1", "Ted Decker, chief executive since 2022, had been on medical leave since August")
    need("ceo2", "He joined Home Depot in 2005")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"1981", "1983", "1985", "1987", "1988", "1990", "1991", "1992", "1993", "1996", "1999", "2009",
               "2012", "2016", "2020", "2021", "2022", "2024", "2026", "2027", "1", "4", "16", "17", "23", "12",
               "30"}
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
    c16, c17, c4, ye = c["11/16/2026"], c["11/17/2026"], c["12/04/2026"], c["12/31/2025"]
    y26 = [d for d in c if d.endswith("2026")]
    rec_d, low_d = max(c, key=c.get), min(y26, key=c.get)
    assert rec_d == "12/06/2024" and low_d == "10/05/2026"
    rec, low = c[rec_d], c[low_d]
    mv = pct(c17, c16)
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-11-17" and (this["from"], this["to"]) == ("2026-11-16", "2026-11-17")
    assert abs(this["move"] - mv) < 0.02 and f["as_of"] == "2026-12-04"
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    sx = {r[0]: float(r[3]) for r in full["^GSPC"]}
    nx = {r[0]: float(r[3]) for r in full["^IXIC"]}
    spx, ndq = pct(sx["2026-11-17"], sx["2026-11-16"]), pct(nx["2026-11-17"], nx["2026-11-16"])
    assert mv < spx < 0 and ndq < 0
    need("answer", f"Its shares fell {abs(mv):.1f}% that day")
    need("s sh", f"down **{abs(mv):.1f}%** on 17 November, while the S&P 500 fell {abs(spx):.1f}%")
    op = float(nq["11/17/2026"]["open"])
    need("d17", f"On 17 November Home Depot's shares opened at **${op:.2f}**, {abs(pct(op, c16)):.1f}% below the previous close of ${c16:.2f}, and closed at **${c17:.2f}**, down **{abs(mv):.1f}%**. The S&P 500 fell {abs(spx):.1f}% and the Nasdaq Composite {abs(ndq):.1f}% that day")
    need("now", f"By 4 December they had risen to **${c4:.2f}**. They are up **{pct(c4, ye):.1f}%** on the year and {pct(c4, low):.1f}% above their lowest close this year, ${low:.2f} on 5 October, but still **{abs(pct(c4, rec)):.1f}%** below their record close of **${rec:.2f}** on 6 December 2024")
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 43 and before[0]["release"][:7] == "2016-02" and before[-1]["release"][:7] == "2026-08"
    assert all(r["from"] != r["release"] for r in rx)
    need("rx n", f"We measured all {n} of Home Depot's results releases before this one, from February 2016 to August 2026. Home Depot reports before the market opens")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and none by 10% or more")
    assert sum(abs(v) >= 10 for v in m) == 0
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"][:7] == "2022-02" and b["release"][:7] == "2021-11"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in February 2022")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in November 2021")
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    bigger = sum(abs(v) > abs(mv) for v in m)
    assert bigger < n / 2 and med < abs(mv)
    need("usual", f"So a {abs(mv):.1f}% fall is a little larger than usual for Home Depot: {bigger} of the {n} earlier releases moved the shares more")
    falls = f["big_falls"]
    assert len(falls) == 8 and f["fall_threshold"] == -30 and f["first_bar"][:7] == "1981-09"
    need("falls n", "Counting dividends, Home Depot's shares have fallen 30% or more eight times since September 1981, as far back as our price history goes")
    for e in falls[:-1]:
        assert e["recovery_date"]
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {my(e['recovery_date'])} |")
    last = falls[-1]
    assert not last["recovery_date"] and last["peak_date"][:7] == "2024-12"
    need("fall last", f"| {my(last['peak_date'])} | {my(last['trough_date'])} | −{abs(last['depth_pct']):.1f}% | Not yet |")
    assert falls[4]["peak_date"][:7] == "1999-12" and falls[4]["recovery_date"][:7] == "2012-08"
    assert all(falls[4]["recovery_date"][:4] > str(int(e["peak_date"][:4]) + 12) or e is not falls[4] for e in falls)
    need("long", "seven before it all got back, but one took more than 12 years, from December 1999 to August 2012")
    need("latest", "the shares have not been back at their December 2024 record for almost two years")


if __name__ == "__main__":
    main()
