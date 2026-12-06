"""Assert every figure and quote in draft 42 (CrowdStrike, third quarter of fiscal 2027) against its source.

Same method as assert_crm.py:
  * SOURCE  — every raw number and phrase taken from CrowdStrike must appear, as written, in the saved document it is
    attributed to (the Q3 and Q2 FY27 releases, the Form 10-Q, the Zscaler deal release and 8-K), the results call as
    The Motley Fool transcribed it, and CNBC;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen: the reactions, the falls) and the traded prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_crwd.py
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
os.environ.setdefault("EARN_DATA", str(ROOT / "earn-dec-crwd-2026-DATA.json.gz"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from earn_figures import figures  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "42-crowdstrike-q3-fy27-results.md"
SRC = ROOT / "earn-2026-dec" / "crwd"
REL, Q2, TENQ, ZS, K8, CALL, CNBC = ("q3-release.txt", "q2-release.txt", "form-10q.txt", "zscaler-release.txt",
                                     "deal-8k.txt", "call-fool.txt", "news-cnbc.txt")
NASDAQ = "nasdaq-hist-CRWD-20261206.csv"


SOURCES = {
    REL: ["GAAP subscription gross margin was 79%, compared to 78% in the third quarter of fiscal 2026. Non-GAAP subscription gross margin was 82%, compared to 81%",
          "Achieves all-time record cash flow from operations of $665 million and all-time record free cash flow of $474 million",
          "Cash, cash equivalents and restricted cash, at end of period | $ | 5,529,465",
          "Repurchases of common stock | (175,622) | —", "Nine Months Ended October 31,",
          "Subscription | $ | 1,502,926 | $ | 1,168,705", "Total revenue | 1,583,419 | 1,234,244",
          "Loss from operations | (756) | (62,222)", "Non-GAAP income from operations | $ | 405,483 | $ | 264,586",
          "Net income (loss) attributable to CrowdStrike | $ | 24,856 | $ | (26,776)",
          "Non-GAAP diluted net income per share attributable to CrowdStrike common stockholders | $ | 0.34 | $ | 0.24",
          "Free cash flow | $ | 474,411 | $ | 295,880",
          "Total costs (recoveries) associated with the July 19 Incident and related matters, net | $ | 11,272 | $ | 26,173",
          "Annual Recurring Revenue (ARR) grew 27% year-over-year to $6.26 billion as of October 31, 2026, of which $419.2 million was net new ARR added in the quarter",
          "Increases FY27 net new ARR growth guidance by 1,060 basis points to 45% year-over-year growth at the midpoint",
          "Annual recurring revenue | $6,712.2 - $6,716.2 million | $6,712.2 - $6,716.2 million",
          "Total revenue | $1,638.1 - $1,644.1 million | $6,078.1 - $6,084.1 million",
          "Non-GAAP net income per share attributable to CrowdStrike common stockholders, diluted | $0.36 | $1.28",
          "After the close of trading on July 1, 2026, CrowdStrike effected a four-for-one stock split"],
    Q2: ["of which $332.8 million was net new ARR added in the quarter",
         "Annual recurring revenue | $6,184.4 - $6,188.4 million | $6,603.0 - $6,611.9 million",
         "Total revenue | $1,523.2 - $1,529.2 million | $5,991.1 - $6,011.1 million",
         "Increases FY27 net new ARR growth guidance by 630 basis points to 34% year-over-year growth at the midpoint"],
    TENQ: ["$265.3 million and $680.2 million were net new ARR added for the three and nine months ended October 31, 2025",
           "On July 19, 2024, the Company released a content configuration update for its Falcon sensor that resulted in system crashes for certain Windows systems"],
    ZS: ["Each outstanding share of Zscaler common stock will be exchanged for 1.135 shares of CrowdStrike common stock, representing an implied value of approximately $260.41 per Zscaler share, based on CrowdStrike's closing share price as of November 20, 2026",
         "This represents a premium of approximately 34% to Zscaler's closing share price as of November 20, 2026",
         "existing CrowdStrike shareholders are expected to own approximately 84.1% of the combined company",
         "The transaction is expected to close in the second half of CrowdStrike's fiscal year 2028",
         "Jay Chaudhry and his affiliates, representing approximately 34% of Zscaler outstanding shares, have entered into voting agreements in support of the transaction",
         "the combined company is expected to begin with more than $10 billion in ARR. Zscaler reported $3.9 billion of ARR as of its recently completed fiscal quarter",
         "revenue synergies to build progressively over the first 30 months following close, reaching approximately $1 billion in annualized run-rate revenue synergies",
         "$500 million in annualized run-rate cost synergies within 18 to 24 months following the close, primarily through optimization of its data center infrastructure, vendors",
         "an all-stock transaction that values Zscaler at approximately $43.9 billion"],
    K8: ["or by the Company in order to enter into a definitive agreement with respect to a superior proposal, the Company would be required to pay Parent a termination fee of $1,400,000,000"],
    CALL: ["up 41% over the prior year on a split-adjusted basis",
           "we now expect approximately $1.461 billion of net new ARR for fiscal 2027",
           "This translates to 45% year-over-year net new ARR growth, up from 34% just 1 quarter ago",
           "without assuming any contribution from the announced acquisition of Zscaler, we continue to expect fiscal 2028 net new ARR growth of at least 20% year-over-year from this substantially higher fiscal 2027 base",
           "Burt W. Podbere", "Jagtar (Jay) Chaudhry",
           "In our Q1 results, which we announced today, we delivered net new ARR growth of 22%, revenue growth of 20%",
           "ending ARR from accounts that have adopted the Falcon Flex subscription model surpassed $2.79 billion, up 100% year-over-year"],
    CNBC: ["Their combined market value exceeded $265 billion as of Friday's close, behind market leader Palo Alto Networks at $282 billion",
           "Last year, Google announced plans to acquire Wiz for $32 billion. In 2024 Cisco shelled about $28 billion for Splunk",
           "a $25 billion deal for CyberArk",
           "could bring more breadth in an era of vendor consolidation", "wrote analysts at JPMorgan",
           "That topped the 31 cents per share on $1.53 billion in revenue forecast by LSEG",
           "Shares of CrowdStrike dropped 9% on Monday, while Zscaler surged nearly 18%",
           "The deal marks CrowdStrike's biggest acquisition to date",
           "including earnings of 34 cents per share on $1.58 billion in revenue. That topped the 31 cents per share on $1.53 billion in revenue forecast by LSEG"],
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
    f = figures("CRWD")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    REV, REV0, SUB, SUB0 = 1583.419, 1234.244, 1502.926, 1168.705
    AOI, AOI0, FCF, FCF0 = 405.483, 264.586, 474.411, 295.880
    NNA, NNA_Q2, NNA0 = 419.2, 332.8, 265.3
    ch = lambda a, b: round(pct(a, b))  # noqa: E731
    assert (ch(REV, REV0), ch(SUB, SUB0), ch(AOI, AOI0), ch(FCF, FCF0), ch(NNA, NNA0)) == (28, 29, 53, 60, 58)
    need("t rev", "| Revenue | $1,583M | $1,234M | +28% |")
    need("t sub", "| Subscription revenue | $1,503M | $1,169M | +29% |")
    need("t oi", "| Operating profit (loss) | −$0.8M | −$62.2M | Smaller loss |")
    need("t aoi", "| Adjusted operating income | $405M | $265M | +53% |")
    need("t ni", "| Net income (loss) | $24.9M | −$26.8M | Turned to a profit |")
    need("t eps", "| Adjusted earnings per share | $0.34 | $0.24 | +41% |")
    need("t fcf", "| Free cash flow | $474M | $296M | +60% |")
    need("ans", "CrowdStrike's revenue rose 28% to $1,583 million in the quarter to October 2026, and it added a record $419 million of annual recurring revenue. It also agreed to buy Zscaler for about $43.9 billion in shares")
    need("s rev", "$1,583 million, up 28% from $1,234 million a year earlier, above the $1,523 million to $1,529 million CrowdStrike had forecast in August")
    need("s arr", "reached $6.26 billion, up 27%. The quarter added a record **$419.2 million** of it, 58% more than a year earlier")
    assert round(1461 / 1000, 2) == 1.46
    need("s fc", "CrowdStrike now expects to add about $1.46 billion of ARR this year, 45% more than last year, against the 34% growth it forecast in August")
    need("s zs", "an all-stock deal worth about **$43.9 billion**, CrowdStrike's largest")
    need("split", "CrowdStrike split each share into four in July 2026")
    need("split41", "CrowdStrike puts the rise in adjusted earnings per share at 41%, from unrounded figures")
    need("adj", "shows an adjusted operating income of $405 million and an operating loss of $0.8 million for the same quarter")
    need("ag1", "| Revenue | $1.53B | $1.58B |")
    need("ag2", "| Adjusted earnings per share | $0.31 | $0.34 |")
    need("gm", "79% of subscription revenue was left after the cost of providing them, against 78% a year earlier, or 82% against 81%")
    need("cash", "Cash from CrowdStrike's operations reached a record $665 million in the quarter, and free cash flow, what is left after spending on equipment and similar investment, a record $474 million. It ended October with $5.53 billion of cash")
    need("bb", "In the nine months to October it spent $175.6 million buying back its own shares, after none a year earlier")
    need("mv", "were worth more than $265 billion on the stock market at the close on 20 November, CNBC reported, behind Palo Alto Networks at $282 billion")
    need("deals", "including CyberArk for $25 billion. Google announced plans to buy Wiz for $32 billion, and Cisco paid about $28 billion for Splunk")
    need("outage", "It is still paying for its outage of 19 July 2024, when a faulty update to its software crashed Windows computers: costs linked to it were **$11.3 million** this quarter, against $26.2 million a year earlier")
    assert 6.26 > 6.1884 and round(6188.4 / 1000, 2) == 6.19
    need("nna", "This quarter's **$419.2 million** compares with $332.8 million in the quarter to July and $265.3 million a year earlier. Its total ARR of $6.26 billion was above the $6.19 billion it had forecast for the end of the quarter in August")
    need("flex", "ARR from customers on Flex reached **$2.79 billion**, double a year earlier, the company said on the call")
    need("fy28", "The finance chief, Burt Podbere, said CrowdStrike still expects net new ARR to grow at least 20% in its next financial year, to January 2028, from this year's higher level, without counting Zscaler")
    need("q4 rev", "revenue of $1,638 million to $1,644 million;")
    need("q4 eps", "adjusted earnings of 36 cents a share;")
    need("q4 arr", "ARR of $6,712 million to $6,716 million at the end of the year, up from the $6,603 million to $6,612 million it forecast in August")
    need("fy rev", "For the whole year it now expects revenue of $6,078 million to $6,084 million, against $5,991 million to $6,011 million in August")
    need("zs terms", "Zscaler's shareholders will receive **1.135 CrowdStrike shares** for each of theirs. At CrowdStrike's close on 20 November, that was worth about **$260.41** a Zscaler share, 34% more than Zscaler's own close that day, and about $43.9 billion in all. CrowdStrike's shareholders would own about 84.1% of the combined company")
    need("zs size", "Zscaler had $3.9 billion of ARR at the end of its latest quarter, so the combined company would start with more than $10 billion")
    need("zs rev", "About $1 billion a year of extra revenue within 30 months of completing the deal")
    need("zs cost", "About $500 million a year of savings within 18 to 24 months, mainly from data centres and suppliers")
    need("zs grow", "its chief executive, Jay Chaudhry, said its revenue grew 20% in its latest quarter, against CrowdStrike's 28%. He and his affiliates, who hold about 34% of Zscaler, have agreed to vote for the deal. If Zscaler's board backs a rival offer instead, Zscaler would pay CrowdStrike $1.4 billion")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"2019", "2020", "2021", "2022", "2023", "2024", "2025", "2026", "2027", "2028", "31", "1", "2", "3",
               "4", "19", "23", "30"}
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
    c20, c23, c30, c2, c3, c4, ye = (c["11/20/2026"], c["11/23/2026"], c["11/30/2026"], c["12/02/2026"],
                                     c["12/03/2026"], c["12/04/2026"], c["12/31/2025"])
    y26 = [d for d in c if d.endswith("2026")]
    rec_d, low_d = max(y26, key=c.get), min(y26, key=c.get)
    assert max(c, key=c.get) == rec_d == "10/06/2026" and low_d == "02/24/2026"
    rec = c[rec_d]
    mv = pct(c23, c20)
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-11-23" and (this["from"], this["to"]) == ("2026-11-20", "2026-11-23")
    assert abs(this["move"] - mv) < 0.02 and f["as_of"] == "2026-12-04"
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    sx = {r[0]: float(r[3]) for r in full["^GSPC"]}
    nx = {r[0]: float(r[3]) for r in full["^IXIC"]}
    spx, ndq = pct(sx["2026-11-23"], sx["2026-11-20"]), pct(nx["2026-11-23"], nx["2026-11-20"])
    spx0, ndq0 = pct(sx["2026-11-20"], sx["2026-11-19"]), pct(nx["2026-11-20"], nx["2026-11-19"])
    need("answer", f"Its shares fell {abs(mv):.1f}% that day, while the S&P 500 rose {spx:.1f}%")
    need("s sh", f"down **{abs(mv):.1f}%** on 23 November, on a day the S&P 500 rose {spx:.1f}% and the Nasdaq Composite {ndq:.1f}%. They have since risen above where they were before the results")
    assert c30 > c20 and c2 > c20
    r23 = nq["11/23/2026"]
    op, lo = float(r23["open"]), float(r23["low"])
    need("d23", f"On 23 November CrowdStrike's shares opened at **${op:.2f}**, {abs(pct(op, c20)):.1f}% below Friday's close of ${c20:.2f}, fell as low as ${lo:.2f}, and closed at **${c23:.2f}**, down **{abs(mv):.1f}%**. Zscaler's shares rose nearly 18%, CNBC reported")
    need("mkt", f"The S&P 500 rose **{spx:.1f}%** that day and the Nasdaq Composite **{ndq:.1f}%**, after falling {abs(spx0):.1f}% and {abs(ndq0):.1f}% on 20 November")
    assert all(c[d] < c20 for d in ("11/24/2026", "11/25/2026", "11/27/2026"))
    need("after", f"The shares closed at ${c30:.2f} on 30 November, above where they were before the results, rose {pct(c3, c2):.1f}% on 3 December, and closed at **${c4:.2f}** on 4 December. That is {abs(pct(c4, rec)):.1f}% below their record close of ${rec:.2f} on 6 October")
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    assert 3 < c4 / c[low_d] < 4
    need("ytd", f"They are up **{pct(c4, ye):.1f}%** on the year, and have more than tripled from their low of ${c[low_d]:.2f} on 24 February")
    worth = 1.135 * c4
    need("worth", f"At CrowdStrike's close on 4 December, 1.135 shares were worth **${worth:.2f}**, about {round(pct(worth, 260.41)):d}% more than when the deal was announced")
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 30 and before[0]["release"] == "2019-07-18" and before[-1]["release"] == "2026-08-26"
    assert all(r["from"] == r["release"] for r in before) and this["from"] != this["release"]
    need("rx n", f"We measured all {n} of CrowdStrike's results releases before this one, from July 2019 to August 2026. Every one came after the market closed; this was the first released before the open")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and {sum(abs(v) >= 10 for v in m)} by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"] == "2022-11-29" and b["release"] == "2026-08-26"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in November 2022")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in August 2026, after the last results")
    assert all(v != 0 for v in m)
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    bigger = sum(v < mv for v in m)
    need("usual", f"So an {abs(mv):.1f}% fall is a large move for CrowdStrike, but not an unusual one: {bigger} of the {n} earlier releases were followed by bigger falls")
    falls = f["big_falls"]
    assert len(falls) == 5 and f["fall_threshold"] == -30 and f["first_bar"][:7] == "2019-06"
    need("falls n", "CrowdStrike's shares have fallen 30% or more five times since June 2019, when they began trading")
    for e in falls:
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {my(e['recovery_date'])} |")
    assert all(e["recovery_date"] for e in falls)
    longest = max(falls, key=lambda e: (int(e["recovery_date"][:4]) * 12 + int(e["recovery_date"][5:7])) - (int(e["peak_date"][:4]) * 12 + int(e["peak_date"][5:7])))
    assert longest["peak_date"][:7] == "2021-11" and longest["recovery_date"][:7] == "2024-01"
    need("long", "All five got back to their record, the longest taking just over two years, from November 2021 to January 2024")
    out = [e for e in falls if e["peak_date"] < "2024-07-19" < e["trough_date"]]
    assert len(out) == 1 and out[0]["peak_date"][:4] == "2024"
    need("outage fall", "The 2024 fall includes the outage of 19 July 2024")


if __name__ == "__main__":
    main()
