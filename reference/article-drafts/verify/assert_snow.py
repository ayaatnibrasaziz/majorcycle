"""Assert every figure and quote in draft 40 (Snowflake, third quarter of fiscal 2027) against its source.

Same method as assert_crm.py:
  * SOURCE  — every raw number and phrase taken from Snowflake must appear, as written, in the saved document it is
    attributed to (the Q3 and Q2 FY27 releases, the Form 10-Q, the Form 8-K on its finance chief), the results call
    as The Motley Fool transcribed it, CNBC and SiliconANGLE;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen from Nasdaq's traded prices, which for a
    company that has never paid a dividend or split are its adjusted prices: the reactions, the falls) and the
    traded prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_snow.py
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
os.environ.setdefault("EARN_DATA", str(ROOT / "earn-dec-snow-2026-DATA.json.gz"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from earn_figures import figures  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "40-snowflake-q3-fy27-results.md"
SRC = ROOT / "earn-2026-dec" / "snow"
REL, Q2, TENQ, K8, CALL, CNBC, SA = ("q3-release.txt", "q2-release.txt", "form-10q.txt", "cfo-8k.txt",
                                     "call-fool.txt", "news-cnbc.txt", "news-siliconangle.txt")
NASDAQ = "nasdaq-hist-SNOW-20261206.csv"

# Thousands, from the release's statements and reconciliations.
REV, REV0, PR, PR0 = 1735375, 1212909, 1681723, 1158377
OL, OL0, AOI, AOI0 = -224513, -329473, 288207, 131313
NL, NL0, SBC = -228789, -293957, 470867
PGP, PGP0, APGP, APGP0 = 1164563, 837567, 1221600, 879165
PRO_FORMA0 = 1218689
SOURCES = {
    REL: ["Revenue | $ | 1,735,375 | $ | 1,212,909", "Product revenue | $ | 1,681,723 | 97% | $ | 1,158,377",
          "Operating loss | (224,513) | (329,473)", "Non-GAAP operating income | $ | 288,207 | 17% | $ | 131,313",
          "Net loss attributable to Snowflake Inc. | $ | (228,789) | $ | (293,957)",
          "Net loss per share attributable to Snowflake Inc. common stockholders—basic and diluted | $ | (0.65) | $ | (0.87)",
          "Non-GAAP net income per share attributable to Snowflake Inc. common stockholders—diluted | $ | 0.57 | $ | 0.35",
          "Stock-based compensation-related charges(3) | 470,867 | 442,392",
          "GAAP product gross profit | $ | 1,164,563 | $ | 837,567",
          "Non-GAAP product gross profit | $ | 1,221,600 | $ | 879,165",
          "Product gross profit | $1,164.6 | 69.2 | % | $1,221.6 | 72.6 | %",
          "Operating income (loss) | ($224.5) | (12.9 | %) | $288.2 | 16.6 | %",
          "Non-GAAP weighted-average shares used in computing non-GAAP net income per share attributable to Snowflake Inc. common stockholders—diluted(5) | 387,442",
          "Net revenue retention rate of 129%",
          "906 customers with trailing 12-month product revenue greater than $1 million, representing 32% year-over-year growth",
          "A record 78 customers crossed $1 million in trailing 12-month product revenue this quarter",
          "Remaining performance obligations of $9.57 billion, representing 21% year-over-year growth",
          "Snowflake accelerated for the fourth straight quarter, growing product revenue 45% year-over-year to $1.68 billion, up from 29% a year ago",
          "Product revenue of $1,719 million to $1,724 million, representing 40% to 41% year-over-year growth",
          "Product revenue(4) of $6,232 million, representing 39% year-over-year growth, up from previous guidance of $6,070 million",
          "Non-GAAP product gross margin(2) of 73.5%",
          "$2.3 billion aggregate principal amount of 0.00% convertible senior notes due October 15, 2029 and $2.0 billion aggregate principal amount of 0.00% convertible senior notes due October 15, 2031",
          "repurchase $261.8 million in aggregate principal amount of the 2027 Notes for $548.4 million",
          "Cash and cash equivalents | $ | 4,850,102 | $ | 2,828,163", "Short-term investments | 542,410 | 1,201,523",
          "Long-term investments | 2,168,843 | 755,013",
          "multi-billion dollar commitment in Azure spend over approximately five years",
          "third quarter of fiscal 2027, ended October 31, 2026"],
    Q2: ["Product revenue of $1.49 billion in the second quarter, representing 37% year-over-year growth",
         "Product revenue of $1,588 million to $1,593 million, representing 37% to 38% year-over-year growth",
         "Product revenue of $6,070 million, representing 36% year-over-year growth",
         "Non-GAAP product gross margin2 of 74.0%"],
    TENQ: ["Product revenue (in millions) | $ | 1,681.7 | $ | 1,491.9 | $ | 1,334.3 | $ | 1,226.6 | $ | 1,158.4",
           "Free cash flow (non-GAAP) (in millions)(2)(3) | $ | 165.8 | $ | 83.8 | $ | 232.8 | $ | 765.1 | $ | 113.6",
           "Net revenue retention rate(4) | 129 | % | 126 | % | 126 | % | 125 | % | 125 | %",
           "Remaining performance obligations (in millions)(5) | $ | 9,569.1 | $ | 9,004.3 | $ | 9,205.2 | $ | 9,771.5 | $ | 7,880.6",
           "of which we expect approximately 55% to be recognized as revenue in the 12 months ending October 31, 2027",
           "Revenue | $ | 1,218,689 | $ | 4,673,119 | $ | 3,418,231",
           "On February 2, 2026, the Company acquired all of the outstanding capital stock of Observe, Inc. (Observe)",
           "The results of operations of Observe from the date of acquisition, which were not material",
           "represented approximately 78% and 72% of cost of product revenue for the three months ended October 31, 2026 and 2025",
           "primarily due to increased consumption of our platform by existing customers",
           "Impairments related to strategic investments in non-marketable equity securities | (48,700) | (500)",
           "Other income (expense), net consists primarily of (i) net realized and unrealized gains (losses) on our strategic investments"],
    K8: ["Brian Robins notified Snowflake Inc. (the “Company”) that he would step down as the Company’s Chief Financial Officer",
         "Brad Floering was appointed by the Company’s Board of Directors (the “Board”) to succeed Mr. Robins as the Company’s new Chief Financial Officer and principal financial officer, effective as of December 1, 2026"],
    CALL: ["Much of the strength is attributable to outperformance in our AI workload, which carries a lower contribution margin",
           "Customer booking behavior is consistent with our expectations",
           "customers reference their trailing consumption to inform their contract size",
           "in fiscal year '19, our product gross margin was sitting at 58%",
           "from fiscal year '19 to fiscal year '23, we improved it to 75%",
           "getting better deals with the providers, the foundation labs as well as the hyperscalers",
           "Open-source models that we can host ourselves on GPUs",
           "we've added only 353 net new employees compared to approximately 1,200 additions in the year ago period. We added 19 net new employees in the quarter",
           "This includes approximately 1 percentage point of growth from our acquisition of Observe",
           "Microsoft has agreed to support joint go-to-market efforts",
           "We expect capacity from these cloud providers in Q4",
           "Customers who have been with us for less than 24 months are excluded from our net revenue retention metric"],
    CNBC: ["Earnings per share: 57 cents adjusted vs. 60 cents expected", "Revenue: $1.74 billion vs. $1.65 expected",
           "Snowflake shares rose 10% in extended trading",
           "The sum was up 21% but below the $10.19 billion consensus among analysts polled by StreetAccount",
           "Brad Floering, an executive at the company since 2017",
           "Brian Robins, who has been its chief financial officer since September 2025, is leaving for personal reasons"],
    SA: ["which came to $1.68 billion, above the $1.59 billion target",
         "between $1.719 billion and $1.724 billion, well above the $1.652 billion consensus estimate"],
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
    f = figures("SNOW")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    M = lambda v: f"${round(v / 1000):,}M"  # noqa: E731
    assert (round(pct(REV, REV0)), round(pct(PR, PR0)), round(pct(AOI, AOI0)), round(pct(0.57, 0.35))) == (43, 45, 119, 63)
    assert round(pct(165.8, 113.6)) == 46
    need("t rev", f"| Revenue | {M(REV)} | {M(REV0)} | +43% |")
    need("t pr", f"| Product revenue | {M(PR)} | {M(PR0)} | +45% |")
    need("t ol", f"| Operating loss | −{M(-OL)[0:]} | −{M(-OL0)} | Smaller loss |")
    need("t aoi", f"| Operating income (adjusted) | {M(AOI)} | {M(AOI0)} | +119% |")
    need("t nl", f"| Net loss | −{M(-NL)} | −{M(-NL0)} | Smaller loss |")
    need("t eps", "| Loss per share | −$0.65 | −$0.87 | Smaller loss |")
    need("t aeps", "| Adjusted earnings per share | $0.57 | $0.35 | +63% |")
    need("t fcf", "| Free cash flow | $166M | $114M | +46% |")
    sbc = SBC / REV * 100
    assert round(sbc) == 27
    need("sbc", f"it charged **${round(SBC / 1000)} million** for that in the quarter, 27% of revenue")
    need("s rev", f"**Revenue:** {M(REV)[:-1]} million, up 43% from {M(REV0)[:-1]} million a year earlier")
    need("s pr", f"rose 45% to {M(PR)[:-1]} million, after 37% in the quarter before")
    org = pct(REV, PRO_FORMA0)
    assert round(org, 1) == 42.4
    need("s org", "Counting it in the year-earlier quarter too, revenue still rose 42.4%")
    need("s loss", f"of ${round(-NL / 1000)} million, smaller than the ${round(-NL0 / 1000)} million a year earlier")
    need("s aeps", "it made $0.57 a share, below the $0.60 analysts expected")
    need("s sh", "then 5.1% lower at the close on 3 December, at $283.61")
    for q, v, g in [("October 2025", 1158.4, 29), ("July 2026", 1491.9, 37), ("October 2026", 1681.7, 45)]:
        need(f"g {q}", f"| {q} | ${round(v):,}M | {g}% |")
    need("nrr", "rose to **129%**, from 125% a year earlier. **906** customers paid it more than $1 million over the past year, up 32%, and 78 crossed that mark")
    rpo, rpo0, rpoj = 9569.1, 7880.6, 9771.5
    assert round(pct(rpo, rpo0)) == 21 and 21 * 2 < 45 and rpo < rpoj
    need("rpo", "was **$9.57 billion**, up 21% on a year earlier")
    need("rpo2", "below the $10.19 billion analysts expected (StreetAccount), and lower than the **$9.77 billion** it stood at in January")
    need("rpo55", "Snowflake expects about 55% of the $9.57 billion to become revenue within 12 months")
    need("cloud", "was **78%** of the cost of product revenue in the quarter, up from 72% a year earlier")
    gm, gm0, agm, agm0 = PGP / PR * 100, PGP0 / PR0 * 100, APGP / PR * 100, APGP0 / PR0 * 100
    assert (round(gm, 1), round(gm0, 1), round(agm, 1), round(agm0, 1)) == (69.2, 72.3, 72.6, 75.9)
    need("gm", "its product gross margin fell to **69.2%** from 72.3%, and on its adjusted measure to **72.6%** from 75.9%")
    need("gm fy", "It now expects an adjusted product gross margin of 73.5% for the year, down from 74.0% in September")
    need("gm hist", "Snowflake's product gross margin was 58% in its financial year 2019 and 75% by 2023")
    need("hc", "Snowflake added 19 staff in the quarter and 353 so far this financial year, against about 1,200")
    aom0 = AOI0 / REV0 * 100
    assert round(aom0, 1) == 10.8
    need("aom", "its adjusted operating margin rose to **16.6%** from 10.8%")
    need("miss", "Analysts expected adjusted earnings of $0.60 a share (LSEG), and Snowflake made **$0.57**")
    need("imp", "by **$48.7 million** in the quarter, against $0.5 million a year earlier")
    per = 48700 / 387442
    assert round(per, 2) == 0.13 and per > 0.60 - 0.57
    need("imp2", "that write-down is about 13 cents for each share in the adjusted figure, more than the three-cent miss")
    need("e rev", "| Revenue | $1.65B | $1.74B |")
    need("e pr", "| Product revenue | $1.59B | $1.68B |")
    need("e eps", "| Adjusted earnings per share | $0.60 | $0.57 |")
    need("e rpo", "| Remaining performance obligations | $10.19B | $9.57B |")
    need("e q4", "| Product revenue, next quarter (forecast) | $1.652B | $1.719B to $1.724B |")
    need("q4", "Snowflake expects product revenue of **$1,719 million to $1,724 million**, 40% to 41% more than a year earlier")
    need("fy", "it now expects **$6,232 million**, up from $6,070 million in September. Snowflake said Observe adds about one percentage point")
    need("q4c", "The next-quarter forecast is above analysts' $1.652 billion")
    lo, hi, ly = pct(1719, 1681.7), pct(1724, 1681.7), pct(1226.6, 1158.4)
    assert (round(lo, 1), round(hi, 1), round(ly, 1)) == (2.2, 2.5, 5.9)
    need("seq", "it is growth of only **2.2% to 2.5%**. A year ago the same quarter grew **5.9%** on the one before")
    a, b, act = pct(1588, 1491.9), pct(1593, 1491.9), pct(1681.7, 1491.9)
    beat = 1681.7 - (1588 + 1593) / 2
    assert (round(a, 1), round(b, 1), round(act, 1), round(beat)) == (6.4, 6.8, 12.7, 91)
    need("sept", "In September it forecast $1,588 million to $1,593 million for this quarter, growth of 6.4% to 6.8% on the quarter before; it delivered 12.7%, about $91 million above the middle of its range")
    need("cv", "Snowflake borrowed **$4.3 billion** by selling bonds that pay no interest and can turn into shares, due in 2029 and 2031")
    assert 548.4 / 261.8 > 2
    need("cv27", "it paid $548 million for $262 million of them, more than twice their face value")
    cash = (4850102 + 542410 + 2168843) / 1e6
    cash0 = (2828163 + 1201523 + 755013) / 1e6
    assert (round(cash, 2), round(cash0, 2)) == (7.56, 4.78)
    need("cash", "Its cash and investments rose to **$7.56 billion**, from $4.78 billion in January")
    need("cfo", "Brian Robins, was stepping down for personal reasons, after about 15 months in the job. Brad Floering, at Snowflake since 2017, took over on 1 December")
    need("msft", "Snowflake committed to spend several billion dollars on Microsoft's Azure cloud over about five years")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"2025", "2026", "2027", "2020", "2021", "2024", "31", "2", "3", "4", "10", "16", "12", "1", "9"}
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
    c2, c3, c4, ye = c["12/02/2026"], c["12/03/2026"], c["12/04/2026"], c["12/31/2025"]
    rec_d = max(c, key=c.get)
    rec = c[rec_d]
    y26 = [d for d in c if d.endswith("2026")]
    low_d, hi_d = min(y26, key=c.get), max(y26, key=c.get)
    assert (rec_d, low_d, hi_d) == ("11/16/2021", "04/10/2026", "10/09/2026")
    mv = pct(c3, c2)
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-12-02" and (this["from"], this["to"]) == ("2026-12-02", "2026-12-03")
    assert abs(this["move"] - mv) < 0.01 and f["as_of"] == "2026-12-04"
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    sx = {r[0]: float(r[3]) for r in full["^GSPC"]}
    nx = {r[0]: float(r[3]) for r in full["^IXIC"]}
    spx, ndq = pct(sx["2026-12-03"], sx["2026-12-02"]), pct(nx["2026-12-03"], nx["2026-12-02"])
    spx4, ndq4 = pct(sx["2026-12-04"], sx["2026-12-03"]), pct(nx["2026-12-04"], nx["2026-12-03"])
    assert spx > 0 and ndq > 0 and spx4 < 0 and ndq4 < 0
    need("answer", f"rose 10% after hours and closed {abs(mv):.1f}% lower the next day")
    r3 = nq["12/03/2026"]
    op, lo = float(r3["open"]), float(r3["low"])
    assert op > c2 and lo < c3 < c2
    need("day", f"Snowflake's shares closed at **${c2:.2f}** on 2 December. After the results they rose about 10% in late trading. On 3 December they opened at **${op:.2f}**, {pct(op, c2):.1f}% higher, then turned: they fell as low as ${lo:.2f}, {abs(pct(lo, c2)):.1f}% down, and closed at **${c3:.2f}**, down **{abs(mv):.1f}%**. The S&P 500 rose {spx:.1f}% that day and the Nasdaq Composite {ndq:.1f}%")
    need("d4", f"On 4 December the shares rose {pct(c4, c3):.1f}% to **${c4:.2f}**, while the S&P 500 fell {abs(spx4):.1f}% and the Nasdaq {abs(ndq4):.1f}%")
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    s_low = pct(sx["2026-04-10"], sx["2025-12-31"])
    assert abs(s_low) < 1
    need("y1", f"The shares fell **{abs(pct(c[low_d], ye)):.1f}%** from the end of 2025 to ${c[low_d]:.2f} on 10 April, while the S&P 500 was almost flat, then more than tripled, up **{pct(c[hi_d], c[low_d]):.1f}%**, to ${c[hi_d]:.2f} on 9 October")
    assert c[hi_d] / c[low_d] > 3
    need("y2", f"They have since fallen {abs(pct(c4, c[hi_d])):.1f}% from there, and are up **{pct(c4, ye):.1f}%** on the year. They remain **{abs(pct(c4, rec)):.1f}%** below their record close of ${rec:.2f}, on 16 November 2021")
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 24 and before[0]["release"] == "2020-12-02" and before[-1]["release"] == "2026-09-02"
    assert all(r["from"] == r["release"] for r in before)
    need("rx n", f"We measured all {n} of Snowflake's results releases before this one, from December 2020 to September 2026")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and {sum(abs(v) >= 10 for v in m)} by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"] == "2024-02-28" and b["release"] == "2026-05-27"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in February 2024")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in May 2026")
    assert all(v != 0 for v in m)
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    sep = before[-1]
    need("rx sep", f"in September 2026, sent the shares up **{sep['move']:.1f}%**")
    more = sum(abs(v) > abs(mv) for v in m)
    assert abs(mv) < med
    need("usual", f"So a {abs(mv):.1f}% fall is a small move for Snowflake: {more} of the {n} earlier results moved the shares more")
    falls = f["big_falls"]
    assert len(falls) == 3 and f["fall_threshold"] == -20 and f["first_bar"] == "2020-09-16"
    need("falls n", "Snowflake's shares have fallen 20% or more three times since they began trading in September 2020")
    for e in falls:
        back = my(e["recovery_date"]) if e["recovery_date"] else "Not yet"
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {back} |")
    assert falls[-1]["recovery_date"] is None and falls[-1]["peak_date"] == "2021-11-16"
    need("five", "the shares have not been back to their November 2021 record in more than five years, even after tripling this year")


if __name__ == "__main__":
    main()
