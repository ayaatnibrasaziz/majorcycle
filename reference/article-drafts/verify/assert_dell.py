"""Assert every figure and quote in draft 43 (Dell, third quarter of fiscal 2027) against its source.

Same method as assert_crm.py:
  * SOURCE  — every raw number and phrase taken from Dell must appear, as written, in the saved document it is
    attributed to (the Q3 and Q2 FY27 releases, the 2018 Form 8-K), the results call as The Motley Fool
    transcribed it, and CNBC;
  * DERIVED — every comparison is recomputed here from those raw numbers;
  * MEASURED — share-price history from `earn_figures.figures()` (frozen: the reactions, the falls counting
    dividends, cut to the Class C shares) and the traded prices from Nasdaq's saved history;
  * EVERY number in the body must be one this file checks;
  * EVERY quotation must appear word for word in a saved source.

    python -I reference/article-drafts/verify/assert_dell.py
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
os.environ.setdefault("EARN_DATA", str(ROOT / "earn-dec-dell-2026-DATA.json.gz"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from earn_figures import figures  # noqa: E402

DRAFT = Path(__file__).resolve().parents[1] / "43-dell-q3-fy27-results.md"
SRC = ROOT / "earn-2026-dec" / "dell"
REL, Q2, K18, CALL, CNBC = "q3-release.txt", "q2-release.txt", "classc-8k-2018.txt", "call-fool.txt", "news-cnbc.txt"
NASDAQ = "nasdaq-hist-DELL-20261206.csv"

SOURCES = {
    REL: ["Net revenue | $ | 54,937 | $ | 27,005 | 103%", "Operating income | $ | 7,442 | $ | 2,119 | 251%",
          "Net income | $ | 5,673 | $ | 1,548 | 266%", "Earnings per share — diluted | $ | 8.82 | $ | 2.28 | 287%",
          "Non-GAAP operating income | $ | 7,826 | $ | 2,503 | 213%",
          "Non-GAAP earnings per share — diluted | $ | 9.45 | $ | 2.59 | 265%",
          "AI-Optimized Servers | $ | 22,031 | $ | 5,641 | 291%", "Traditional Servers and Networking | 15,013 | 4,484 | 235%",
          "Storage | 4,930 | 3,982 | 24%", "Total ISG net revenue | $ | 41,974 | $ | 14,107 | 198%",
          "% of ISG net revenue | 17.0 | % | 12.4 | %", "% of total reportable segment operating income | 91 | % | 70 | %",
          "Commercial | $ | 11,300 | $ | 10,621 | 6%", "Consumer | 1,586 | 1,857 | (15)%",
          "Total CSG net revenue | $ | 12,886 | $ | 12,478 | 3%", "CSG operating income | $ | 704 | $ | 748 | (6)%",
          "We ended the quarter with a record $132.3 billion AI backlog after booking $60.2 billion of orders",
          "non-GAAP operating expenses fell to 7% of revenue, the lowest in our 42-year history",
          "said David Kennedy, chief financial officer", "said Jeff Clarke, vice chairman and chief operating officer",
          "Revenue | $ | 56.3 | 69 | %", "Non-GAAP diluted EPS | $ | 8.40 | 116 | %",
          "Revenue | $ | 192.0 | $ | 202.0 | 78 | %", "AI-Optimized Servers revenue | $ | 74.0 | $ | 78.0 | 216 | %",
          "Non-GAAP diluted EPS | $ | 25.50 | $ | 29.68 | 188 | %",
          "Dell Technologies returned a record $4.9 billion to shareholders in the third quarter through share repurchases and dividends",
          "approved the repurchase of an additional $25.0 billion of shares"],
    Q2: ["Revenue | $ | 49.0 | 81 | %", "Revenue | $ | 167.0 | $ | 192.0 | 69 | %",
         "AI-Optimized Servers revenue | $ | 60.0 | $ | 74.0 | 200 | %", "Non-GAAP diluted EPS | $ | 17.90 | $ | 25.50 | 148 | %",
         "booked a record $60.9 billion in orders, recognized a record $16.4 billion in revenue and exited the quarter with a record $95 billion backlog"],
    K18: ["began trading on the NYSE on a when-issued basis as of the opening of trading on December 26, 2018 and on a regular-way basis as of the opening of trading on December 28, 2018"],
    CALL: ["Operating income rate increased 490 basis points to 14.2% of revenue, driven primarily by scale and pricing discipline",
           "Most of these benefits are structural and are reflected in our higher fourth quarter margin rate expectations. However, rates will sequentially moderate as the benefit from a stronger North America sales mix normalizes",
           "David Kennedy: Thanks, Jeff",
           "given the significant inflation that's occurred over the past year",
           "there's nothing that suggests that we're going to see price declines in enterprise NAND and DRAM for servers",
           "As more DRAM wafer capacity is set forth for GPUs and specifically building HBM, it comes at the expense of all other types of memory",
           "We think that crunch continues clearly into '27",
           "I don't know of a customer that's on the sideline",
           "an 18G server can consolidate 12 to 14 of our old 14G servers",
           "We shipped more cores and more -- or excuse me, more bits of DRAM per server than we did last quarter and last year. And we shipped more bytes of storage in the servers we shipped this quarter than we did last quarter and last year",
           "cash flow from operations of $4.5 billion, driven primarily by sequential revenue growth and higher profitability. We ended the quarter with $16.3 billion in cash and investments, up $2 billion sequentially",
           "Over the past 3 quarters, revenue was $145.8 billion, up 82%. Diluted EPS grew 231% to $21.32. We generated record cash flow from operations of $10.8 billion and returned an all-time record $11.2 billion",
           "we are seeing increased demand for CPU-based compute to support AI and inference workloads",
           "customers are prioritizing their budgets near term to servers and storage, electing to defer some PC-related refresh",
           "We've had no customers reschedule business",
           "Every AI order is vetted for access to capital, end customer quality, trade and export compliance and access to land and power",
           "It's always and exclusively short term in nature",
           "our financing receivables balance grew a modest $500 million quarter-on-quarter against the backdrop of shipping a record $22 billion of AI shipments",
           "without asking you for a formal fiscal '28 guide"],
    CNBC: ["Dell shares rose in extended trading", "EPS: $9.45, adjusted, versus $6.59 expected",
           "Revenue: $54.94 billion, versus $49.32 billion expected",
           "Analysts polled by LSEG were looking for $7.50 per share on $53.61 billion in revenue",
           "It reported $12.89 billion in sales, which was below LSEG expectations of $14.33 billion"],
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
    f = figures("DELL")
    want: list[tuple[str, str]] = []
    bad: list[tuple[str, str]] = []

    def need(label: str, s: str) -> None:
        want.append((label, s))

    for fn, phrases in SOURCES.items():
        hay = norm((SRC / fn).read_text(encoding="utf-8", errors="replace"))
        for p in phrases:
            if norm(p) not in hay:
                bad.append((fn, p))

    REV, REV0, OI, OI0, NI, NI0 = 54937, 27005, 7442, 2119, 5673, 1548
    ch = lambda a, b: round(pct(a, b))  # noqa: E731
    assert (ch(REV, REV0), ch(OI, OI0), ch(NI, NI0), ch(8.82, 2.28), ch(9.45, 2.59)) == (103, 251, 266, 287, 265)
    need("t rev", "| Revenue | $54,937M | $27,005M | +103% |")
    need("t oi", "| Operating income | $7,442M | $2,119M | +251% |")
    need("t ni", "| Net income | $5,673M | $1,548M | +266% |")
    need("t eps", "| Earnings per share | $8.82 | $2.28 | +287% |")
    need("t aeps", "| Adjusted earnings per share | $9.45 | $2.59 | +265% |")
    seg = [("AI servers", 22031, 5641), ("Other servers and networking", 15013, 4484), ("Storage", 4930, 3982),
           ("Personal computers for businesses", 11300, 10621), ("Personal computers for consumers", 1586, 1857)]
    for name, a, b in seg:
        c = ch(a, b)
        need(f"seg {name}", f"| {name} | ${a:,}M | ${b:,}M | {'+' if c > 0 else '−'}{abs(c)}% |")
    need("ans", "Dell's revenue more than doubled, up 103% to $54.9 billion in the quarter to October 2026, and it raised its forecast for the year to $202 billion")
    need("s rev", "a record $54.9 billion, up 103% from $27.0 billion a year earlier, and well above the $49.0 billion Dell had forecast in August")
    assert 3.5 < 22031 / 5641 < 4
    need("s ai", "nearly quadrupled, up 291% to $22.0 billion, and Dell ended the quarter with **$132.3 billion** of AI server orders still to deliver")
    need("s pc", "revenue rose 3%, and sales to consumers fell 15%")
    need("s fc", "revenue of $202 billion for the year, up from $192 billion in August")
    need("ag1", "| Revenue | $49.32B | $54.94B |")
    need("ag2", "| Adjusted earnings per share | $6.59 | $9.45 |")
    need("ag3", "| Personal computer revenue | $14.33B | $12.9B |")
    need("ag4", "| Revenue, quarter to January | $53.61B | $56.3B |")
    need("ag5", "| Adjusted earnings per share, quarter to January | $7.50 | $8.40 |")
    need("cash", "Dell's operations brought in $4.5 billion of cash in the quarter, and it ended it with $16.3 billion in cash and investments, $2 billion more than three months earlier")
    need("ytd", "In the first nine months of its year, cash from operations was $10.8 billion and Dell returned $11.2 billion")
    need("crunch", "We think that crunch continues clearly into '27")
    need("srv", "shipped more memory and more storage in each server than a year earlier")
    m1, m0 = 7826 / REV * 100, 2503 / REV0 * 100
    need("margin", f"was **{m1:.1f}%** of revenue, against {m0:.1f}% a year earlier. Its adjusted operating costs fell to 7% of revenue, the lowest in its 42-year history, the finance chief, David Kennedy, said")
    need("isg share", f"The infrastructure business now brings in {round(41974 / REV * 100)}% of Dell's revenue, and it earned **91%** of the operating income of the two businesses, up from 70% a year earlier. Its operating income was 17.0% of its revenue, against 12.4%")
    assert 15013 / 4484 > 3
    need("trad", "Ordinary servers, not just AI ones, more than tripled")
    need("csg", "Its revenue rose 3% to $12.9 billion, below the $14.33 billion analysts expected (LSEG), and its operating income fell 6%")
    need("orders", "Dell took **$60.2 billion** of AI server orders in the quarter, after $60.9 billion in the quarter to July, and ended with a record **$132.3 billion** still to deliver, up from $95 billion at the end of July")
    assert round(132.3e3 / 22031) == 6
    need("six", "That is six times what it delivered this quarter")
    need("fin", "rose by about $500 million in a quarter when it shipped $22 billion of AI servers")
    need("q4", "Dell forecasts revenue of **$56.3 billion**, up 69%, and adjusted earnings of $8.40 a share. Analysts expected $53.61 billion and $7.50, according to LSEG")
    need("fc rev", "| Revenue | $167.0B | $192.0B | $202.0B |")
    need("fc ai", "| AI server revenue | $60.0B | $74.0B | $78.0B |")
    need("fc eps", "| Adjusted earnings per share | $17.90 | $25.50 | $29.68 |")
    need("78", "Revenue of $202 billion would be 78% more than last year")
    need("next", "whether new orders keep coming at about $60 billion a quarter")
    need("cap", "It returned a record **$4.9 billion** to shareholders through buybacks and dividends, and its board approved another **$25 billion** of buybacks")

    measured(f, need)

    miss = [(lbl, s) for lbl, s in want if norm(s) not in text]
    num = r"\d+(?:,\d{3})*(?:\.\d+)?"
    checked = set(re.findall(num, " ".join(s for _, s in want)))
    ALLOWED = {"2018", "2019", "2020", "2022", "2023", "2024", "2025", "2026", "2027", "30", "1", "2", "3", "4",
               "14"}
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
    c19, c20, c23, c24, c25, c4, ye = (c["11/19/2026"], c["11/20/2026"], c["11/23/2026"], c["11/24/2026"],
                                       c["11/25/2026"], c["12/04/2026"], c["12/31/2025"])
    rec_d = max(c, key=c.get)
    assert rec_d == "09/17/2026"
    rec = c[rec_d]
    mv = pct(c25, c24)
    rx = f["reactions"]
    this, before = rx[-1], rx[:-1]
    assert this["release"] == "2026-11-24" and (this["from"], this["to"]) == ("2026-11-24", "2026-11-25")
    assert abs(this["move"] - mv) < 0.02 and f["as_of"] == "2026-12-04"
    with gzip.open(os.environ["EARN_DATA"], "rt", encoding="utf-8") as fh:
        full = json.load(fh)["full"]
    sx = {r[0]: float(r[3]) for r in full["^GSPC"]}
    nx = {r[0]: float(r[3]) for r in full["^IXIC"]}
    spx, ndq = pct(sx["2026-11-25"], sx["2026-11-24"]), pct(nx["2026-11-25"], nx["2026-11-24"])
    r25 = nq["11/25/2026"]
    op, lo = float(r25["open"]), float(r25["low"])
    need("answer", f"Its shares opened {abs(pct(op, c24)):.1f}% lower the next day and closed up {mv:.1f}%, after falling by about half from their September record")
    need("s sh", f"they opened **{abs(pct(op, c24)):.1f}%** lower on 25 November and closed up **{mv:.1f}%**. At ${c4:.2f} on 4 December they were {abs(pct(c4, rec)):.1f}% below their record close of ${rec:.2f} on 17 September")
    for lbl, d, now, prev in (("20 November", "d20", c20, c19), ("23 November", "d23", c23, c20),
                              ("24 November, before the results", "d24", c24, c23),
                              ("25 November, after the results", "d25", c25, c24)):
        m = pct(now, prev)
        need(d, f"| {lbl} | ${now:.2f} | {'+' if m > 0 else '−'}{abs(m):.1f}% |")
    need("d25 text", f"On 25 November they opened at **${op:.2f}**, {abs(pct(op, c24)):.1f}% lower, fell as low as ${lo:.2f}, and then recovered to close up **{mv:.1f}%**. The S&P 500 fell {abs(spx):.1f}% and the Nasdaq Composite {abs(ndq):.1f}% that day")
    assert spx < 0 and ndq < 0
    need("ytd", f"By 4 December they had risen to **${c4:.2f}**. They are up **{pct(c4, ye):.1f}%** on the year, from ${ye:.2f}, but **{abs(pct(c4, rec)):.1f}%** below their record close of **${rec:.2f}** on 17 September")
    after_rec = {k: v for k, v in c.items() if k[6:] == "2026" and k[:5] > "09/17"}
    assert pct(c20, rec) < -50 and min(after_rec, key=after_rec.get) == "11/20/2026"
    assert f["full_dates"][-1] == "2026-12-04" and abs(f["full_closes"][-1] - c4) < 0.01
    m = [r["move"] for r in before]
    n = len(before)
    assert f["first_bar"] == "2018-12-28" and n == 31
    assert before[0]["release"] == "2019-02-28" and before[-1]["release"] == "2026-09-01"
    assert all(r["from"] == r["release"] for r in before)
    need("since", "Dell's current shares began trading on 28 December 2018")
    need("rx n", f"We measured all {n} of its results releases since then, before this one, from February 2019 to September 2026")
    med = statistics.median(abs(v) for v in m)
    need("rx med", f"The middle move, up or down, was **{med:.1f}%**")
    need("rx 5", f"{sum(abs(v) >= 5 for v in m)} of the {n} moved the shares by 5% or more, and {sum(abs(v) >= 10 for v in m)} by 10% or more")
    w, b = min(before, key=lambda r: r["move"]), max(before, key=lambda r: r["move"])
    assert w["release"] == "2024-05-30" and b["release"] == "2026-05-28"
    need("rx worst", f"The largest fall was **{abs(w['move']):.1f}%** in May 2024")
    need("rx best", f"The largest rise was **{b['move']:.1f}%** in May 2026")
    need("rx updown", f"The shares rose after {sum(v > 0 for v in m)} of the {n} and fell after {sum(v < 0 for v in m)}")
    assert sum(abs(v) < abs(mv) for v in m) == 0
    need("usual", f"So a {mv:.1f}% rise is the smallest move on results since Dell's shares began trading: none of the {n} earlier releases moved them less")
    l3 = before[-3:]
    assert [r["release"][:7] for r in l3] == ["2026-02", "2026-05", "2026-09"]
    need("last3", f"were rises of {l3[0]['move']:.1f}%, {l3[1]['move']:.1f}% and {l3[2]['move']:.1f}%")
    falls = f["big_falls"]
    assert len(falls) == 4 and f["fall_threshold"] == -40
    need("falls n", "Counting dividends, Dell's shares have fallen 40% or more four times since December 2018")
    for e in falls:
        back = my(e["recovery_date"]) if e["recovery_date"] else "Not yet"
        need(f"fall {e['peak_date']}", f"| {my(e['peak_date'])} | {my(e['trough_date'])} | −{abs(e['depth_pct']):.1f}% | {back} |")
    assert falls[-1]["recovery_date"] is None and all(e["recovery_date"] for e in falls[:-1])
    assert falls[2]["peak_date"][:7] == "2024-05" and falls[2]["recovery_date"][:7] == "2026-03"
    need("long", "The first three all got back to their record, the longest taking almost two years, from May 2024 to March 2026")
    assert falls[-1]["peak_date"] == "2026-09-17" and falls[-1]["trough_date"] == "2026-11-20"
    need("fast", "The latest fall happened in about two months")


if __name__ == "__main__":
    main()
