"""Assert every figure and quote in draft 47 (ANZ, full year to September 2026) against its source.

Same method as assert_wbc.py:
  * SOURCE  — every raw number and phrase taken from ANZ must appear, as written, in the saved document it is
    attributed to (the Results Announcement, the media release, ANZ's own transcript of the briefing), and the
    day's share-price fall in AAP's report;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen, dividend-adjusted). AAP's traded close of
    $39.05 on 9 November is checked against our adjusted close with the 83-cent dividend (ex 12 November) taken
    back out; closes from 12 November on carry no later dividend, so they are traded prices;
  * RESULTS DATES — every date in `earn_figures.RELEASES["ANZ.AX"]` must be an Appendix 4D/4E lodgement in the
    saved ASX announcement lists, lodged before 10am, and none may be missing;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_anz.py
"""

from __future__ import annotations

import gzip
import json
import os
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
os.environ.setdefault("EARN_DATA", str(ROOT / "earn-dec-banks-2026-DATA.json.gz"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from earn_figures import RELEASES, figures  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "47-anz-fy26-results.md"
SRC = ROOT / "earn-2026-dec" / "anz"
RES, LAY, MED, TR, AAP = ("results-raw.txt", "results-layout.txt", "media-release.txt", "transcript-raw.txt",
                          "news-aap.txt")

SOURCES = {
    RES: ["17,894 1,949 2,636 22,479 (11,074) 11,405 (582) 10,823 (3,194) (38) 7,591",
          "17,961 1,901 2,037 21,899 (12,880) 9,019 (441) 8,578 (2,750) (41) 5,787",
          "252.6 249.4", "194.7 193.2", "83 83 166 68.8%", "83 83 166 83.9%",
          "10.6% 11.6% 0.56% 1.63% 4.83% 1.53% 2.29%", "8.1% 8.8% 0.43% 1.24% 4.69% 1.55% 2.26%",
          "17,894 1,949 2,299 22,142 (11,197) 10,945 (582) 10,363 (3,055) (38) 7,270",
          "17,961 1,901 2,324 22,186 (13,023) 9,163 (441) 8,722 (2,790) (41) 5,891",
          "recognised a pre-tax charge of $585 million (after-tax: $414 million) across the Group for staff redundancies",
          "resolve five matters", "$271 million (after-tax: $264 million) comprising $240 million of ASIC penalties",
          "pre-tax charge of $285 million (after-tax: $285 million) in respect of an impairment of the Group's equity accounted investment in PT Bank Pan Indonesia Tbk (PT Panin)",
          "Payment Acceptance Australia Pty Ltd, formerly Worldline Australia Pty Ltd (ANZ Worldline), prior to obtaining control via the acquisition of the remaining 51% of its ordinary shares on 31 July 2026",
          "Record date for determining entitlements",
          "Sep 26 $M 1,708 1,655 2,427 1,429 546 48 (222) 7,591",
          "Sep 25 $M 771 1,456 2,447 1,622 418 43 (970) 5,787",
          "This was recognised across the Australia Retail and Institutional divisions",
          "Operating expenses increased driven by provision for the New Zealand loan information litigation",
          "$105 million of provision for the New Zealand loan information litigation",
          "ANZBGL Group CET1 ratio decreased -4 bps to 11.99% during the September 2026 full year",
          "The Group ceased the remaining $826 million share buy-back on 13 October 2025",
          "2025 final dividend: partially franked at 70%",
          "ANZ intends to purchase ANZ ordinary shares on market to satisfy its obligations under the DRP"],
    LAY: ["(1,109)", "6,896", "ex-Sig.", "13 November 2026", "18 December 2026"],
    MED: ["Statutory Profit for the full year ended 30 September 2026 of $7,270 million and a Cash Profit2 of $7,591 million",
          "Cash Profit was up 31% on the prior year ended 30 September 2025. Excluding the impact of FY25 significant items3, Cash Profit was up 10%",
          "realising a productivity benefit of $902 million",
          "However, for some customers, financial pressure did become more evident in the second half",
          "We declared a final dividend of 83 cents per share at a franking rate of 80%, increased from 75% in the first half. The full year dividend is 166 cents per share",
          "the integration of Suncorp Bank and the single customer front-end for our retail and small business customers by June 2027 and September 2027 respectively",
          "The total credit impairment charge for the full year was $582 million"],
    TR: ["expenses reduced by 7% ahead of our initial market guidance of 3%",
         "to reduce approximately 3,500 roles and a further 1,000 managed service contractors. That program is now complete",
         "Our cost-to-income ratio improved 416 basis points to 49.26%",
         "We delivered a 5% increase in revenue while resetting our cost base down 16%",
         "90-day plus delinquencies increased by 12 basis points to 95 basis points over the last six months",
         "Australian mortgage individual provision losses remained low at $8 million for the half",
         "87% of customers ahead on repayments",
         "we expect FY27 total expenses to remain flat to the pro forma FY26 cost base of $11.26 billion",
         "into account our expected fullyear cost of the ANZ Worldline ownership",
         "we expect first-half 27 NIM ex-markets to remain broadly stable half-on-half",
         "you announced you were looking for 12% ROTE by 2028 and 13% by 2030",
         "So, if you see our ROTE is 11.56% in '26",
         "we're not changing in any way or form our guidance", "If the revenue is not there, we will not spend",
         "Farhan Faruqui", "Nuno Matos",
         "two divisions which performed consistently well, institutional and New Zealand, while Australia retail and business and private bank had underperformed",
         "By the end of September '26, in line with our commitment, we delivered 60% of this program. We now target 85% by March '27, and we are on track for full customer migration by June '27",
         "no longer accepting new lending applications. We are redirecting those customers with new lending needs to ANZ",
         "modern, digital single-customer front-end to 7.7 million retail customers, and more than 600,000 small business customers by the end of September '27",
         "At the end of September '26, we delivered 45% of the program, again, on track, and our plan is to get to 80% by March '27",
         "we certainly expect, at this point, for our investment spend to remain at about $1.5 billion",
         "all those spends will be then redirected into growth",
         "At the FY25 result you delivered a 12.03% CET1",
         "Victor German: (Macquarie, Analyst)"],
    AAP: ["Investors seemed to think otherwise, with ANZ shares dropping 3.2 per cent to $39.05",
          "Australia's fourth-largest bank",
          "has delivered its highest cash profit in three years",
          "ANZ's cash earnings had beaten consensus expectations, with better cost controls more than offsetting slightly below-forecast revenue, Citi analysts said",
          "increased to its highest level in five years",
          "75 per cent had a savings buffer of at least three months, Mr Faruqui said",
          "ANZ's customers in the agriculture, transport and logistics sectors showed signs of emerging stress"],
}


def norm(s: str) -> str:
    s = s.replace("\\\"", '"').replace("‘", "'")
    return re.sub(r"\s+", " ", s).replace("’", "'").replace("“", '"').replace("”", '"').replace("�", "")


def pct(a: float, b: float) -> float:
    return (a / b - 1) * 100


def check_releases(bad: list) -> None:  # noqa: ANN001
    found = []
    for y in range(2016, 2027):
        for line in (SRC / f"asx-ann-{y}.txt").read_text(encoding="utf-8").splitlines():
            m = re.match(r"(\d\d)/(\d\d)/(\d{4}) (\d+):(\d\d) (AM|PM) \| .*(Appendix 4[DE])", line)
            if m and "Pillar" not in line:
                assert m.group(6) == "AM" and int(m.group(4)) < 10, line
                found.append(f"{m.group(3)}-{m.group(2)}-{m.group(1)}")
    if sorted(found) != RELEASES["ANZ.AX"]:
        bad.append(("asx", f"release dates differ: {sorted(set(found) ^ set(RELEASES['ANZ.AX']))}"))


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    raw = DRAFT.read_text(encoding="utf-8")
    text = norm(raw[raw.index("## The answer"):raw.index("## Fact-check sheet")])
    f = figures("ANZ.AX")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))
    check_releases(bad)

    c0 = lambda a, b: round(pct(a, b))  # noqa: E731
    assert (c0(22479, 21899), c0(11074, 12880), c0(582, 441), c0(7591, 5787), c0(252.6, 194.7)) == (3, -14, 32, 31, 30)
    assert c0(7270, 5891) == 23 and 5787 + 1109 == 6896 and c0(7591, 6896) == 10
    need("t1", "| Operating income | $22,479M | $21,899M | +3% |")
    need("t2", "| Operating expenses | $11,074M | $12,880M | −14% |")
    need("t3", "| Credit impairment charge | $582M | $441M | +32% |")
    need("t4", "| Cash profit | $7,591M | $5,787M | +31% |")
    need("t5", "| Cash earnings per share | 252.6c | 194.7c | +30% |")
    need("t6", "| Dividend per share | 166c | 166c | 0% |")
    need("ans", "ANZ's cash profit rose 31% to $7.59 billion in the year to 30 September 2026, but most of that rise came from costs it booked a year earlier. Leaving those out, profit rose 10%")
    assert (7591 - 6896) < (7591 - 5787) / 2  # "most of that rise": 695 of 1,804 is underlying, the rest is the one-offs
    need("s1", "cash profit, the measure ANZ prefers, was **$7,591 million**, up 31%. Statutory profit was $7,270 million, up 23%")
    need("s2", "a year earlier ANZ booked $1,109 million of one-off charges, for job cuts, a penalty and write-downs. Without them, cash profit rose **10%**")
    need("s3", "operating expenses fell 14%. ANZ said it saved $902 million, after cutting about 3,500 roles")
    need("s4", "166 cents for the year, the same as a year earlier")
    need("sig", "included **$585 million** for staff redundancies, **$271 million** to settle five matters with ASIC")
    need("sig2", "**$285 million** to write down ANZ's stake in an Indonesian bank, PT Panin. Together they took $1,109 million off that year's cash profit, leaving it at $5,787 million instead of $6,896 million. Against $6,896 million, this year's $7,591 million is a rise of 10%")
    need("nii", "Net interest income, from lending and deposits, was $17,894 million, against $17,961 million")
    need("nim", "slipped to 1.53% from 1.55%")
    need("opex", "ANZ's expenses fell 7%")
    need("guide", "against the 3% it had first told investors to expect")
    need("cti", "improved by 4.16 percentage points to 49.26%")
    need("retail", "revenue rose 5% while costs fell 16%")
    need("imp", "rose to $582 million from $441 million")
    assert round(0.95 - 0.12, 2) == 0.83
    need("arrears", "the share of balances more than 90 days behind rose to 0.95% from 0.83% six months earlier")
    need("losses", "$8 million in the half. Faruqui said 87% of those customers were ahead on their repayments and 75% had savings to cover at least three months")
    need("five", "its highest level in five years, according to AAP")
    div = [("Australia Retail", 1708, 771), ("Business & Private Bank", 1655, 1456), ("Institutional", 2427, 2447),
           ("New Zealand", 1429, 1622), ("Suncorp Bank", 546, 418), ("Pacific", 48, 43)]
    assert sum(a for _, a, _ in div) - 222 == 7591 and sum(b for _, _, b in div) - 970 == 5787
    for nm, a, b in div:
        ch = round(pct(a, b))
        need(f"div {nm}", f"| {nm} | ${a:,}M | ${b:,}M | {'+' if ch > 0 else '−'}{abs(ch)}% |")
    need("div gc", "| Group Centre | −$222M | −$970M | |")
    need("div tot", "| Total | $7,591M | $5,787M | +31% |")
    need("nz", "New Zealand fell 12%. Its costs included a $105 million provision")
    need("sun", "By September it had finished 60% of that work; it aims for 85% by March 2027 and for every customer to be moved by June 2027")
    need("fe", "for 7.7 million retail customers and more than 600,000 small business customers by September 2027. That was 45% done in September 2026, with 80% planned by March 2027")
    need("inv", "about $1.5 billion a year on investment")
    need("cet", "was 11.99% in September, against 12.03% a year earlier")
    assert round(12.03 - 0.04, 2) == 11.99
    need("bb", "In October 2025 ANZ stopped its share buy-back with $826 million still to go")
    need("frank", "The final dividend of 83 cents is 80% franked, against 75% for the interim dividend and 70% a year earlier. It is paid on 18 December")
    need("cost27", "flat on $11.26 billion")
    need("wl", "took full control of on 31 July 2026")
    need("rote", "of 12% by 2028 and 13% by 2030. It was 11.56% this year")
    need("proj", "Integrating Suncorp Bank by June 2027, and a single customer front-end for its retail and small business customers by September 2027")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"1988", "1990", "1992", "1993", "2007", "2009", "2012", "2016", "2019", "2020", "2021", "2022",
               "2025", "2026", "2027", "30", "9", "6", "12", "4", "40", "200", "83", "1,000", "3,500"}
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
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    a = {r[0]: float(r[3]) for r in full["ANZ.AX"]}
    ax = {r[0]: float(r[3]) for r in full["^AXJO"]}
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-11-09" and (this["from"], this["to"]) == ("2026-11-06", "2026-11-09")
    mv = this["move"]
    # AAP's traded $39.05 against our adjusted close. The 83c dividend went ex on 12 Nov, so every earlier close is
    # scaled by fac = 1 - 0.83 / (traded close on 11 Nov); since traded = adjusted / fac, that solves to
    # fac = adj11 / (adj11 + 0.83).
    fac = a["2026-11-11"] / (a["2026-11-11"] + 0.83)
    assert abs(a["2026-11-09"] / fac - 39.05) < 0.005, a["2026-11-09"] / fac
    axm = pct(ax["2026-11-09"], ax["2026-11-06"])
    assert mv < 0 < axm and round(abs(mv), 1) == 3.2
    need("answer", f"Its shares fell {abs(mv):.1f}% on the day")
    need("s sh", f"down **{abs(mv):.1f}%** on 9 November, while the S&P/ASX 200 rose {axm:.1f}%")
    need("d9", f"On 9 November ANZ's shares closed at **$39.05**, down **{abs(mv):.1f}%**, AAP reported, while the S&P/ASX 200 rose **{axm:.1f}%**")
    c4 = a["2026-12-04"]
    assert f["as_of"] == "2026-12-04" and f["ath_date"] == "2026-12-04" and abs(f["ath_close"] - c4) < 1e-9
    need("now", f"They closed at **${c4:.2f}** on 4 December, which, counting dividends, is their highest close on record. Counting dividends they are up **{f['ytd']:.1f}%** this year")
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 21 and before[0]["release"] == "2016-05-03" and before[-1]["release"] == "2026-05-01"
    assert all(r["from"] != r["release"] for r in rx)
    need("rx n", f"We measured all {n} of ANZ's results releases before this one, half-year and full-year, from May 2016 to May 2026")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    assert sum(abs(v) >= 5 for v in m) == 1
    need("rx 5", f"Only 1 of the {n} moved the shares by 5% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"][:7] == "2022-10" and b["release"][:7] == "2016-05"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in October 2022")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in May 2016")
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    worse = sum(v < mv for v in m)
    assert worse == 3 and abs(w["move"] - mv) < 0.2
    need("usual", f"So a {abs(mv):.1f}% fall is a large move for ANZ: only {worse} of the {n} earlier releases were followed by a bigger fall, and none by much")
    falls = f["big_falls"]
    assert len(falls) == 3 and f["fall_threshold"] == -40 and f["first_bar"][:7] == "1988-01"
    need("falls n", "Counting dividends, ANZ's shares have fallen 40% or more three times since January 1988, as far back as our price history goes")
    for e in falls:
        assert e["recovery_date"]
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {my(e['recovery_date'])} |")
    assert falls[1]["peak_date"][:7] == "2007-10" and falls[1]["recovery_date"][:7] == "2012-08"
    need("long", "All three got back to their record, the longest taking almost five years, from October 2007 to August 2012")


if __name__ == "__main__":
    main()
