"""Assert every figure and quote in draft 48 (Macquarie, half year to September 2026) against its source.

Same method as assert_wbc.py:
  * SOURCE  — every raw number and phrase taken from Macquarie must appear, as written, in the saved document it is
    attributed to (the Interim Report, the result announcement, the presentation, Macquarie's own transcript);
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen, dividend-adjusted). The $3.25 dividend
    went ex on 11 November (record date 12 November), so the 4 December close is a traded price;
  * RESULTS DATES — every date in `earn_figures.RELEASES["MQG.AX"]` must be an Appendix 4D/4E lodgement in the
    saved ASX announcement lists, lodged before 10am, and none may be missing;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_mqg.py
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

DRAFT = Path(__file__).resolve().parents[1] / "48-macquarie-1h27-results.md"
SRC = ROOT / "earn-2026-dec" / "mqg"
REP, MED, PRES, TR, WEB = ("macquarie-group-hy27-interim-report.txt", "media-release.txt",
                          "macquarie-group-hy27-presentation.txt", "macquarie-group-hy27-transcript.txt", "results-page.txt")
CB, ASX26 = "news-capitalbrief.txt", "asx-ann-2026.txt"

SOURCES = {
    MED: ["1H27 net profit of $A2,478 million, up 50% on 1H26 and down 22% on 2H26",
          "delivering the last result before her retirement today",
          "Macquarie Asset Management (MAM) delivered a net profit contribution3 of $A1,509 million, up 28 per cent from $A1,175 million in 1H26. The result was primarily driven by the gain on sale of Macquarie AirFinance, partially offset by lower performance fees due to the timing of asset realisations",
          "Banking and Financial Services (BFS) delivered a net profit contribution of $A841 million, up six per cent from $A793 million in 1H26",
          "partially offset by lower margins",
          "Commodities and Global Markets (CGM) delivered a net profit contribution of $A2,034 million, up 83 per cent from $A1,113 million in 1H26. The result was driven by higher net interest and trading income across all major business lines, due to increased client activity and trading opportunities",
          "as well as asset sales in Asset Finance",
          "Macquarie Capital delivered a net profit contribution of $A278 million, down 61 per cent from $A711 million in 1H26. The result reflected lower investment-related income primarily driven by timing of asset realisations and lower mergers and acquisitions fees",
          "was 12.9 per cent (Harmonised1: 17.7 per cent) at 30 September 2026, up from 12.8 per cent",
          "Total deposits increased to $A244.2 billion at 30 September 2026, up 10 per cent from $A221.5 billion at 31 March 2026",
          "1H27 interim ordinary dividend of $A3.25 per share (35 per cent franked), up on the 1H26 interim ordinary dividend of $A2.80 per share (35 per cent franked) and down on the 2H26 final ordinary dividend of $A4.20 per share",
          "The record date for the interim ordinary dividend is 12 November 2026",
          "Greg Ward, Managing Director and Chief Executive Officer Designate",
          "This represents a payout ratio of 50 per cent. Macquarie's dividend policy is an annual payout ratio of 50 to 70 per cent",
          "the payment date is 17 December 2026",
          "at a discount to the prevailing market price5 of 1.5 per cent",
          "A further $A16.3 billion of new term funding",
          "over the last 39 years, including for the last eight years as CEO"],
    CB: ["NPAT: $2.47 billion (HY26: $1.65 billion; Visible Alpha consensus: $2.32 billion)",
         "Revenue: $9.56 billion (HY26: $8.69 billion; VA consensus: $9.34 billion)",
         "Interim dividend: $3.25 (VA consensus: $3.30)"],
    ASX26: ["09/11/2026 8:16 AM | Confirmation of Appointment of Managing Director and CEO",
            "23/07/2026 8:05 AM | Shemara W. to retire. Greg Ward to become MD and CEO"],
    PRES: ["Total staff1 19,361 of which 50% based outside of Australia",
           "21% of total income 30% of total income 10% of total income 39% of total income",
           "Home loan portfolio4 of $A198.2b, up 9% on 31 Mar 26, representing approximately",
           "7.6% of the Australian market",
           "BFS deposits8 of $A236.2b, up 10% on 31 Mar 26",
           "Net credit and other impairment charges of $A77m, up from $A24m in 1H26",
           "Base fees expected to be broadly in line, excluding the contribution in FY26 of the public investments business in North America and Europe",
           "Net Other Operating Income1 is expected to be up, subject to timing of asset realisations",
           "Market dynamics and portfolio mix to continue to drive lower margins",
           "Net operating income is expected to be slightly up, excluding the impact from the divestment",
           "Transaction activity and investment-related income is expected to be down",
           "In Aug 26, Macquarie reported a breach of prudential obligations related to the capital treatment of MGL's structural interest rate risk hedging. The capital treatment has been corrected and Macquarie has applied a $A100m governance-related overlay",
           "1H27 $Am 9,568 (6,317) 3,251 (730) 22.5 (43) 2,478 13.8 14.8 $A6.52 $A3.25 2H26 $Am 10,786 (6,509) 4,277 (1,089) 25.5 4 3,192 18.3 19.4 $A8.41 $A4.20 1H26 $Am 8,691 (6,239) 2,452 (771) 31.4 (26) 1,655 9.6 10.2 $A4.37"],
    REP: ["Cents 651.9 649.3"],
    TR: ["because of some one-offs that happened in this half plus things in the previous half",
         "the composition and the nature of income with some realisations",
         "a year of second half realisations",
         "maintain a cautious stance and a conservative approach to capital, funding, and liquidity",
         "in February next year at our operational briefing",
         "given that it is her last day as CEO",
         "really reflecting our view of the Australian macroeconomic environment and potential impact on house prices",
         "Andrew Triggs (JP Morgan)",
         "there is a reasonable amount of step-up required in performance fees and MacCap realisation activity in the second half",
         "In fact, there was no significant realisations and that's not from failed transactions",
         "transaction timing is hard to forecast",
         "We can hold on for a while because across the whole business it's not make or break",
         "never sold a share",
         "having been CFO for a long time"],
    WEB: ["global financial services organisation with Australian heritage",
          "A global business offering capital and financing, risk management, market access, physical execution and logistics solutions to its diverse client base, across commodities, financial markets and asset finance",
          "A retail banking and financial services business serving the Australian market",
          "A global adviser and specialist principal investor"],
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
            m = re.match(r"(\d\d)/(\d\d)/(\d{4}) (\d+):(\d\d) (AM|PM) \| Macquarie Group Appendix 4[DE]", line)
            if m:
                assert m.group(6) == "AM" and int(m.group(4)) < 10, line
                found.append(f"{m.group(3)}-{m.group(2)}-{m.group(1)}")
    if sorted(found) != RELEASES["MQG.AX"]:
        bad.append(("asx", f"release dates differ: {sorted(set(found) ^ set(RELEASES['MQG.AX']))}"))


def main() -> None:
    sys.stdout.reconfigure(encoding="utf-8")
    raw = DRAFT.read_text(encoding="utf-8")
    text = norm(raw[raw.index("## The answer"):raw.index("## Fact-check sheet")])
    f = figures("MQG.AX")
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
    assert (c0(2478, 1655), c0(2478, 3192)) == (50, -22)
    assert (c0(2034, 1113), c0(1509, 1175), c0(841, 793), c0(278, 711)) == (83, 28, 6, -61)
    need("t1", "| Net operating income | $9,568M | $10,786M | $8,691M |")
    need("t2", "| Operating expenses | $6,317M | $6,509M | $6,239M |")
    need("t3", "| Profit | $2,478M | $3,192M | $1,655M |")
    need("t4", "| Earnings per share | $6.52 | $8.41 | $4.37 |")
    need("t5", "| Return on equity | 13.8% | 18.3% | 9.6% |")
    need("t6", "| Dividend per share | $3.25 | $4.20 | $2.80 |")
    need("b1", "| Commodities and Global Markets | $2,034M | $1,113M | +83% |")
    need("b2", "| Macquarie Asset Management | $1,509M | $1,175M | +28% |")
    need("b3", "| Banking and Financial Services | $841M | $793M | +6% |")
    need("b4", "| Macquarie Capital | $278M | $711M | −61% |")
    need("ans", "Macquarie's profit rose 50% to $2,478 million in the six months to 30 September 2026, but fell 22% from the six months before. A large part came from selling its aircraft leasing business")
    need("s1", "$2,478 million, up 50% on the same half a year earlier, and down 22% on the six months to March 2026")
    need("s2", "whose contribution rose 83%")
    need("s3", "$3.25 a share, up from $2.80 a year earlier and down from $4.20 in May")
    need("tax", "Macquarie paid 22.5% of its profit in tax, against 31.4% a year earlier")
    need("cet1", "rose to 12.9% from 12.8% in March. Macquarie's total deposits rose 10% in six months to $244.2 billion, and it raised $16.3 billion of new term funding")
    need("cons s", "above the $2.32 billion analysts expected, according to Visible Alpha")
    need("cons", "Analysts had expected profit of $2.32 billion, net operating income of $9.34 billion and a dividend of $3.30 a share")
    need("cons2", "Macquarie reported $2,478 million and $9,568 million, both above, and a dividend of $3.25, a little below")
    assert 2478 > 2320 and 9568 > 9340 and 3.25 < 3.30
    assert 39 + 30 + 21 + 10 == 100
    need("geo", "Australia provided 39% of the income its businesses earned, Europe, the Middle East and Africa 30%, the Americas 21% and Asia 10%. Half of its 19,361 staff work outside Australia")
    need("hl", "Its home loans grew 9% in six months to $198.2 billion, about 7.6% of the Australian market, and its deposits 10% to $236.2 billion")
    need("ecl", "rose to $77 million from $24 million a year earlier")
    need("div", "The $3.25 dividend is 35% franked and pays out 50% of the half's profit. Macquarie's policy is to pay out 50% to 70% of each year's profit. It is paid on 17 December")
    need("drp", "at a 1.5% discount")
    need("ovl", "added a $100 million overlay to its capital")
    need("ceo", "Wikramanayake, chief executive for eight years and at Macquarie for 39, retired on results day; Macquarie announced it in July. Greg Ward, its chief executive designate, was confirmed in the role on 9 November")
    need("fy", "how it expects each business to do in the year to March 2027")
    assert c0(244.2, 221.5) == 10
    need("mac", "fell 61%, with fewer assets sold and lower fees from mergers and acquisitions")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"70", "1996", "2001", "2002", "2004", "2007", "2009", "2015", "2016", "2020", "2021", "2022", "2025",
               "2026", "2027", "30", "6", "5", "200", "4", "40", "1H27"}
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
    a = {r[0]: float(r[3]) for r in full["MQG.AX"]}
    ax = {r[0]: float(r[3]) for r in full["^AXJO"]}
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-11-06" and (this["from"], this["to"]) == ("2026-11-05", "2026-11-06")
    mv = this["move"]
    axm = pct(ax["2026-11-06"], ax["2026-11-05"])
    assert mv < axm < 0
    need("answer", f"Its shares fell {abs(mv):.1f}% that day")
    need("s sh", f"down **{abs(mv):.1f}%** on 6 November, while the S&P/ASX 200 fell {abs(axm):.1f}%")
    need("d6", f"On 6 November Macquarie's shares fell **{abs(mv):.1f}%**, while the S&P/ASX 200 fell **{abs(axm):.1f}%**")
    c4 = a["2026-12-04"]
    assert f["as_of"] == "2026-12-04" and f["ath_date"] == "2026-08-06"
    need("now", f"They closed at **${c4:.2f}** on 4 December. Counting dividends, that is up **{f['ytd']:.1f}%** this year, and **{abs(f['below_ath']):.1f}%** below their record close on 6 August 2026")
    m = [r["move"] for r in before]
    n = len(before)
    assert n == 21 and before[0]["release"] == "2016-05-06" and before[-1]["release"] == "2026-05-08"
    assert all(r["from"] != r["release"] for r in rx)
    need("rx n", f"We measured all {n} of Macquarie's results releases before this one, half-year and full-year, from May 2016 to May 2026")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    assert sum(abs(v) >= 10 for v in m) == 0
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and none by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"][:7] == "2022-05" and b["release"][:7] == "2020-05"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in May 2022")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in May 2020")
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    worse = sum(v < mv for v in m)
    need("usual", f"So a {abs(mv):.1f}% fall is a large move for Macquarie: only {worse} of the {n} earlier releases were followed by a bigger fall")
    last = before[-2]
    assert last["release"] == "2025-11-07" and last["move"] < 0
    need("last", f"It also fell on its last half-year results, by {abs(last['move']):.1f}% in November 2025")
    falls = f["big_falls"]
    assert len(falls) == 3 and f["fall_threshold"] == -40 and f["first_bar"][:7] == "1996-07"
    need("falls n", "Counting dividends, Macquarie's shares have fallen 40% or more three times since July 1996, as far back as our price history goes")
    for e in falls:
        assert e["recovery_date"]
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {my(e['recovery_date'])} |")
    assert falls[1]["peak_date"][:7] == "2007-05" and falls[1]["recovery_date"][:7] == "2015-02"
    need("long", "All three got back to their record, but one took almost eight years, from May 2007 to February 2015")


if __name__ == "__main__":
    main()
