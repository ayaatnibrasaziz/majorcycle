"""Assert every figure and quote in draft 39 (Salesforce, third quarter of fiscal 2027) against its source.

Same method as assert_panw.py:
  * SOURCE  — every raw number and phrase taken from Salesforce must appear, as written, in the saved document it is
    attributed to (the Q3 FY27, Q2 FY27 and Q4 FY26 releases, the Form 10-Q), the results call as The Motley Fool
    transcribed it, and CNBC;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen: the reactions, the falls) and the traded
    prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_crm.py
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
os.environ.setdefault("EARN_DATA", str(ROOT / "earn-dec-crm-2026-DATA.json.gz"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from earn_figures import figures  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "39-salesforce-q3-fy27-results.md"
SRC = ROOT / "earn-2026-dec" / "crm"
REL, Q2, Q4, TENQ, CALL, CNBC = ("q3-release.txt", "q2-release.txt", "q4fy26-release.txt", "form-10q.txt",
                                 "call-fool.txt", "news-cnbc.txt")
NASDAQ = "nasdaq-hist-CRM-20261206.csv"

REV, REV0, OI, OI0, NI, NI0 = 11630, 10259, 2657, 2188, 2034, 2086
SOURCES = {
    REL: ["Total revenues | 11,630 | 10,259", "Subscription and support | $ | 11,100 | $ | 9,726",
          "Income from operations | 2,657 | 2,188", "Net income | $ | 2,034 | $ | 2,086",
          "Diluted net income per share (3) | $ | 2.47 | $ | 2.19",
          "Non-GAAP diluted net income per share | $ | 4.14 | $ | 3.25",
          "GAAP operating margin (4) | 22.8 | % | 21.3 | %", "Interest expense | (467) | (67)",
          "Gains on strategic investments, net | 482 | 263",
          "Income before provision for income taxes | 2,717 | 2,512", "Provision for income taxes | (683) | (426)",
          "Shares used in computing diluted net income per share | 823 | 952",
          "Stock-based compensation expense (2)(3) | 1.21 | 0.85", "Amortization of purchased intangibles (1) | 0.56 | 0.41",
          "Subscription and support | 95 | % | 95 | %",
          "Revenue of $11.6 billion, up 13% Y/Y and in CC, including $470 million Informatica contribution",
          'Current remaining performance obligation ("cRPO") of $33.6 billion, up 14% year-over-year ("Y/Y") and 15% in constant currency',
          "Apps | 9% | 8% | 7%", "Data 360, Platform, and Other | 26% | 20% | 13%",
          "Initiates fourth quarter FY27 revenue guidance of $12.14 billion to $12.29 billion, up 8% - 10% Y/Y",
          "Current remaining performance obligation growth(3) | Approximately 9% | Approximately 10% CC",
          "Diluted net income per share | $1.42 - $1.44 | $3.39 - $3.41",
          "now expects full year FY27 revenue of $46.25 billion to $46.40 billion",
          "Raises midpoint of FY27 revenue guidance by $75M, $175M in CC",
          "Operating margin | 20.0% | 34.3%",
          "With the U.S. dollar strengthening in Q3, Salesforce now expects a reduced currency tailwind",
          "Free cash flow | $ | 1,466 | $ | 2,177 | $ | 9,120 | $ | 9,079",
          "Maintains full year FY27 operating cash flow growth guidance and free cash flow growth guidance of approximately 4% - 5% Y/Y",
          "Payments of dividends and dividend equivalents | (366) | (395)",
          "Noncurrent debt | 39,295 | 10,439", "Debt, current | 0 | 4,000",
          "assumes no change to the value of our strategic investment portfolio",
          "third quarter fiscal 2027 ended October 31, 2026"],
    Q2: ["Total revenues | 11,345 | 10,236", "including $456 million Informatica contribution",
         "Initiates third quarter FY27 revenue guidance of $11.42 billion to $11.5 billion",
         "now expects full year FY27 revenue of $46.1 billion to $46.4 billion",
         "Operating margin | 20.1% | 34.3%", "keeping us on track for second-half organic revenue reacceleration"],
    Q4: ["Total revenues | 11,201 | 9,993", "Fourth quarter revenue of $11.2 billion, up 12% Y/Y and 10% in CC, including $399 million Informatica contribution"],
    TENQ: ["The acquisition of Informatica in November 2025 contributed approximately $470 million",
           "In September 2026, the Company acquired all outstanding stock of Intercom, Inc. (“Fin”)",
           "autonomous, end-to-end AI service agents", "The Company has included the financial results of Fin, which were not material",
           "Total | $ | 3,389", "In September 2026, the Company acquired all outstanding stock of Contentful Global",
           "The acquisition date fair value of the consideration transferred for Contentful was $1.5 billion",
           "holders of Braze Class A common stock will receive $47.50 in cash per share",
           "The transaction represents an equity value of approximately $6.0 billion",
           "The acquisition is expected to close in the Company’s fiscal year 2028",
           "The Company expects to fund the transaction with cash on the Company’s balance sheet",
           "In March 2026, the Company issued $25.0 billion aggregate principal amount of unsecured Senior Notes",
           "The Company used the net proceeds from the March 2026 Notes to fund an accelerated share repurchase program",
           "bringing the total number of shares repurchased under the ASR Agreements to approximately 133 million shares at an average price per share of $187.91",
           "In October 2026, upon final settlement of the ASR Agreements",
           "There is a disproportionate weighting toward annual billings in the fourth quarter",
           "our first quarter is typically our largest collections and operating cash flow quarter",
           "Generally, our second or third quarter has historically been our smallest operating cash flow quarter",
           "operating cash flows may be adversely impacted by acquisitions due to transaction costs, financing costs such as interest expense"],
    CALL: ["The reacceleration in organic growth that we have committed to is here",
           "There is a 4-point lapping impact from Informatica", "One is early renewals timing",
           "those are things that don't really impact cRPO", "Fin, that revenue is recognized 100% based on consumption",
           "approximately $2 billion of renewals are available in February",
           "some customers may want to do it, some customers may want to wait until the renewal date",
           "President and Chief Operating Officer - Miguel Milano"],
    CNBC: ["Earnings per share: $4.14 adjusted vs. $3.44 expected", "Revenue: $11.63 billion vs. $11.47 billion expected",
           "Analysts polled by LSEG had expected $3.55 in earnings per share on $12.34 billion in revenue",
           "Analysts polled by StreetAccount had anticipated about 11%",
           "Salesforce shares were down more than 10% in premarket trading on Thursday"],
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
    f = figures("CRM")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    assert (round(pct(REV, REV0)), round(pct(OI, OI0)), round(pct(NI, NI0))) == (13, 21, -2)
    assert (round(pct(2.47, 2.19)), round(pct(4.14, 3.25)), round(pct(823, 952))) == (13, 27, -14)
    assert round(22.8 - 21.3, 1) == 1.5 and round(pct(11100, 9726)) == 14
    need("t rev", "| Revenue | $11,630M | $10,259M | +13% |")
    need("t oi", "| Operating income | $2,657M | $2,188M | +21% |")
    need("t om", "| Operating margin | 22.8% | 21.3% | +1.5 points |")
    need("t ni", "| Net income | $2,034M | $2,086M | −2% |")
    need("t eps", "| Earnings per share | $2.47 | $2.19 | +13% |")
    need("t aeps", "| Adjusted earnings per share | $4.14 | $3.25 | +27% |")
    need("ng", "It leaves out the cost of the shares it pays its staff in, $1.21 a share this quarter, and an accounting charge for the companies it has bought, $0.56 a share")
    need("ss", "rose 14% to $11,100 million and was 95% of the total")
    need("s rev", "**Revenue:** $11,630 million, up 13% from $10,259 million a year earlier")
    org, org2 = pct(REV - 470, REV0), pct(11345 - 456, 10236)
    assert (round(org, 1), round(org2, 1)) == (8.8, 6.4)
    need("s info", "which added $470 million. Leaving that out, revenue rose 8.8%, faster than the 6.4% of the quarter before")
    need("s ni", "net income fell 2%, to $2,034 million, while earnings per share rose 13%, because Salesforce has 14% fewer shares after a $25 billion buyback")
    need("s fc", "revenue of $12.14 billion to $12.29 billion for the quarter to January, up 8% to 10%")
    need("s crpo", "grow about 9%, down from 14%")
    need("info 470", "Salesforce says Informatica added $470 million of revenue in the quarter")
    need("org", "Leaving that out, revenue rose 8.8%. Done the same way, the quarter before grew 6.4%: $11,345 million less Informatica's $456 million, against $10,236 million")
    need("fin", "Fin, a maker of AI agents for customer service, for $3.4 billion, and Contentful")
    need("cont", "for $1.5 billion")
    need("seg", "grew 9% at constant exchange rates. The rest, its data, platform and other services, which now includes Informatica, grew 26%")
    need("bond", "In March 2026 Salesforce borrowed $25.0 billion by selling bonds")
    need("asr", "It bought about 133 million shares at an average of $187.91 each")
    need("shares", "it had 823 million shares in the quarter, against 952 million a year earlier, 14% fewer")
    assert round(pct(2717, 2512)) == 8
    need("int", "raised Salesforce's interest bill to $467 million in the quarter from $67 million, so a 21% rise in operating income became an 8% rise in profit before tax, to $2,717 million")
    need("tax", "The tax charge then rose to $683 million from $426 million, and net income fell 2%")
    need("eps why", "so earnings per share rose 13%, and adjusted earnings per share 27%")
    need("gains", "Profit also included $482 million of gains on Salesforce's investments in other companies, up from $263 million")
    assert round((39295) / 1000, 1) == 39.3 and round((10439 + 4000) / 1000, 1) == 14.4
    need("debt", "Salesforce's borrowing stood at $39.3 billion at the end of October, against $14.4 billion at the end of January")
    lo, hi = pct(12140, 11201), pct(12290, 11201)
    assert 8 <= lo < 9 and 9 < hi <= 10
    need("q4", "Salesforce expects revenue of $12.14 billion to $12.29 billion for the three months to January 2027, up 8% to 10%")
    need("q4 info", "A year earlier that quarter already included $399 million from Informatica")
    need("crpo", "to grow about 9%, or about 10% at constant exchange rates. This quarter it grew 14% to $33.6 billion, or 15% at constant exchange rates")
    need("4pt", "Informatica takes about 4 points off the growth rate")
    need("renew", "said about $2 billion of contracts come up for renewal in February")
    need("est", "Analysts had expected adjusted earnings per share of $3.44 and revenue of $11.47 billion, according to LSEG data reported by CNBC. Salesforce reported $4.14 and $11,630 million")
    need("est q4", "analysts had expected adjusted earnings per share of $3.55 and revenue of $12.34 billion. Salesforce forecast $3.39 to $3.41 and $12.14 billion to $12.29 billion, both below")
    need("est crpo", "had expected the growth in signed contracts to be about 11%, against Salesforce's 9%")
    assert REV - (11420 + 11500) / 2 == 170 and (46250 + 46400) / 2 - (46100 + 46400) / 2 == 75
    need("beat", "In August Salesforce forecast revenue of $11.42 billion to $11.50 billion for this quarter. It reported $11,630 million, about $170 million above the middle of that range. For the full year it raised the middle of its revenue forecast by $75 million")
    need("fc1", "| Revenue | $46.1B to $46.4B | $46.25B to $46.40B |")
    need("fc2", "| Operating margin (adjusted) | 34.3% | 34.3% |")
    assert 75 < 170
    need("cc", "it raised the middle of its forecast by $175 million")
    assert round(pct(1466, 2177)) == -33
    need("fcf", "was $1,466 million in the quarter, down 33% from $2,177 million")
    need("fcf9", "Over the nine months to October free cash flow was $9,120 million, against $9,079 million a year earlier, and Salesforce kept its forecast of about 4% to 5% growth for the year. It paid $366 million in dividends in the quarter")
    need("braze", "for $47.50 a share in cash, about $6.0 billion in all")
    need("next fc", "comes in around 9%, as Salesforce expects")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"2025", "2026", "2027", "2004", "2016", "31", "2", "3", "12", "1", "4", "360", "2028", "2006", "2008",
               "2009", "2011", "2012", "2020", "2021", "2022", "2024", "2005"}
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
    iso = lambda d: f"{d[6:]}-{d[:2]}-{d[3:5]}"  # noqa: E731
    c2, c3, c4, ye = c["12/02/2026"], c["12/03/2026"], c["12/04/2026"], c["12/31/2025"]
    rec_d = max(c, key=c.get)
    rec = c[rec_d]
    low_d = min((d for d in c if d.endswith("2026")), key=c.get)
    assert (rec_d, low_d) == ("12/04/2024", "06/22/2026")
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
    assert spx > 0 and ndq > 0
    need("answer move", f"Its shares fell {abs(mv):.1f}% the next day, after being down as much as {abs(pct(float(nq['12/03/2026']['low']), c2)):.1f}%")
    need("s move", f"down {abs(mv):.1f}% on 3 December, to ${c3:.2f}, while the S&P 500 rose {spx:.1f}%")
    r3 = nq["12/03/2026"]
    need("day", f"Salesforce closed at ${c2:.2f} on 2 December, before its results")
    need("day2", f"They opened at ${float(r3['open']):.2f}, fell as low as ${float(r3['low']):.2f}, {abs(pct(float(r3['low']), c2)):.1f}% below the previous close, and then recovered to close at ${c3:.2f}, down {abs(mv):.1f}%. The S&P 500 rose {spx:.1f}% and the Nasdaq Composite {ndq:.1f}% the same day")
    need("d4", f"The next day, 4 December, the shares fell another {abs(pct(c4, c3)):.1f}%, to ${c4:.2f}, on a day the S&P 500 fell {abs(pct(sx["2026-12-04"], sx["2026-12-03"])):.1f}% and the Nasdaq Composite {abs(pct(nx["2026-12-04"], nx["2026-12-03"])):.1f}%")
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    need("ytd", f"That leaves them {abs(pct(c4, ye)):.1f}% lower since the end of 2025 and {abs(pct(c4, rec)):.1f}% below their record close of ${rec:.2f} on 4 December 2024. They are {pct(c4, c[low_d]):.1f}% above their lowest close this year, ${c[low_d]:.2f} on 22 June 2026")
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 43 and before[0]["release"] == "2016-02-24" and before[-1]["release"] == "2026-08-26"
    assert all(r["from"] == r["release"] for r in before)
    need("rx n", f"We measured all {n} of Salesforce's results releases before this one, from February 2016 to August 2026")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and {sum(abs(v) >= 10 for v in m)} by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"] == "2024-05-29" and b["release"] == "2020-08-25"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in May 2024")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in August 2020")
    assert all(v != 0 for v in m)
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    aug = before[-1]
    assert sorted(m, reverse=True)[1] == aug["move"]
    need("rx aug", f"in August 2026, sent the shares up **{aug['move']:.1f}%**, their second-largest rise on results")
    more = sum(abs(v) > abs(mv) for v in m)
    assert abs(mv) > med
    need("usual", f"So a {abs(mv):.1f}% fall is larger than Salesforce's usual move: {more} of the {n} earlier results moved the shares more")
    falls = f["big_falls"]
    assert len(falls) == 8 and f["fall_threshold"] == -35 and f["first_bar"] == "2004-06-23"
    need("falls n", "Counting dividends, Salesforce's shares have fallen 35% or more eight times since June 2004, when they began trading and our price history starts")
    for e in falls:
        back = my(e["recovery_date"]) if e["recovery_date"] else "Not yet"
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {back} |")
    done = [e for e in falls if e["recovery_date"]]
    assert len(done) == 7 and falls[-1]["recovery_date"] is None
    span = lambda e: (int(e["recovery_date"][:4]) - int(e["peak_date"][:4])) * 12 + int(e["recovery_date"][5:7]) - int(e["peak_date"][5:7])  # noqa: E731
    longest = max(done, key=span)
    assert longest["peak_date"][:7] == "2021-11" and 27 <= span(longest) <= 30
    need("longest", "The first seven all got back to their record. The longest took about two and a half years, from November 2021 to March 2024")
    last = falls[-1]
    deeper = [e for e in falls[:-1] if e["depth_pct"] < last["depth_pct"]]
    assert [e["peak_date"][:4] for e in deeper] == ["2008"]
    need("deepest", "The latest fall, from December 2024 to June 2026, is the deepest since 2008")


if __name__ == "__main__":
    main()
