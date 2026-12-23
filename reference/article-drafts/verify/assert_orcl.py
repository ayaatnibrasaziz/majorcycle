"""Assert every figure and quote in draft 50 (Oracle, second quarter of fiscal 2027). See results_check.py."""

from __future__ import annotations

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from results_check import Check, ch, pct  # noqa: E402

REL, PREV, TENQ, CALL, CNBC = "release.txt", "prev-release.txt", "form-latest.txt", "call-fool.txt", "news-cnbc.txt"
SOURCES = {
    REL: ["Cloud | $ | 14,328 | 65% | $ | 7,977 | 50% | 80% | 80%", "Software | 5,637 | 26% | 5,877 | 36% | (4%) | (3%)",
          "Hardware | 723 | 3% | 776 | 5% | (7%) | (6%)", "Total revenues | 22,089 | 100% | 16,058 | 100% | 38% | 38%",
          "OPERATING INCOME | 7,430 | 34% | 4,731 | 29% | 57% | 57%", "Interest expense | (1,531 | ) | (7%) | (1,057 | ) | (7%) | 45% | 45%",
          "NET INCOME | $ | 4,958 | 22% | $ | 6,135 | 38% | (19%) | (19%)", "Diluted | $ | 1.58 | $ | 2.10", "Diluted | 3,092 | 2,922",
          "non-GAAP earnings per share benefited from a $2.7 billion pre-tax gain in the sale of Oracle’s interest in Ampere chip company",
          "Excluding a one-time gain in Q2 FY261 non-GAAP earnings rose 33%", "Q2 Non-GAAP earnings per share of $2.04",
          "Revenue up 146% in USD and constant currency to $10.0 billion", "between 36% and 40% in USD", "between 75% and 81% in USD",
          "between $2.03 and $2.11 in USD", "Capital Expenditures | $ | 8,502 | $ | 12,033 | $ | 18,635 | $ | 16,493 | $ | 55,663 | $ | 28,499 | $ | 30,825",
          "$ | 6,407 | $ | 29,510", "(24,418 | )", "guidance of $90 to $95 billion and net cash outlay for capital expenditures of approximately $70 billion",
          "raising $20 billion in combined gross proceeds", "86.2 million shares of common stock at $116.00 per share and $10 billion of senior notes",
          "expects to defer approximately $110 billion in upfront cash outlays through $40 billion in contracted customer prepayments, $45 billion in contracted customer provided hardware, and $25 billion in contracted vendor financing",
          "free cash flow positive during the second half of its fiscal year 2028", "total revenue of $225 billion or more in fiscal year 2030",
          "ended the quarter at $638 billion, up $115 billion year-over-year", "totaling $42 billion were signed with Google, Meta and several other customers"],
    PREV: ["year-over-year to $664 billion", "AUSTIN, Texas, September 10, 2026", "Total revenues are expected to grow between 30% and 34% in constant currency and USD"],
    TENQ: ["In November 2026, the U.S. government issued a rule restricting the provision of certain advanced computing services to customers headquartered or with an ultimate parent company headquartered in designated locations",
           "we reduced remaining performance obligations associated with certain contracts that we have canceled or under which we do not expect to provide further services as a result of this new rule",
           "approximately 15% as revenues over the next twelve months, 39% over the subsequent month 13 to month 36",
           "we had $263 billion of additional lease commitments, substantially all related to data center arrangements", "for terms of 15 to 19 years",
           "Notes payable and other borrowings, current | $ | 9,924", "Notes payable and other borrowings, non-current | 124,927"],
    CALL: ["we are now fully funded for our fiscal '27 through fiscal 2030 investment cycle, excluding the refinancing of existing debt",
           "free cash flow to be approximately negative $5 billion for the second half of our fiscal 2027",
           "we continue to expect total revenue at $90 billion plus, and we've upgraded our non-GAAP earnings per share guidance to $8.10 plus",
           "we were able to replace a majority of the value of those removed contracts within the quarter itself",
           "we signed additional new contracts to replace the remainder in the first weeks of December",
           "Abilene, Texas, is now fully delivered with 455,000 GB200s across 832 megawatts of IT load", "Shackelford, Texas, received its last remaining permit and begins delivering Vera Rubin capacity in January",
           "Three years ago, Microsoft needed GPU capacity", "Before the GPUs were even returned, we resold the cluster at a 12% premium to what Microsoft was paying us",
           "Chief Executive Officer, Clayton (Clay) Magouyrk; Chief Executive Officer, Michael (Mike) D. Sicilia"],
    CNBC: ["Earnings per share: $2.04 adjusted vs. $1.89 expected", "Revenue: $22.1 billion vs. $21.32 billion",
           "sales of about $23.72 billion at the midpoint of the range, topping the $23.35 billion average analyst estimate, according to LSEG",
           "analysts on average expected earnings per share of $2.03", "below the $691.83 billion consensus among analysts polled by StreetAccount"],
}


def main() -> None:
    c = Check("ORCL", "50-oracle-q2-fy27-results.md", SOURCES,
              "1986 1987 1988 1990 1992 1997 1998 1999 2000 2002 2014 2016 2021 2022 2023 2024 2025 2026 2027 2028 2030 7 10 12 14 15 16 17 21 30 200")
    n = c.need
    c.row("Revenue", "$22,089M", "$16,058M", ch(22089, 16058))
    c.row("Cloud", "$14,328M", "$7,977M", ch(14328, 7977))
    c.row("Software", "$5,637M", "$5,877M", ch(5637, 5877))
    c.row("Operating income", "$7,430M", "$4,731M", ch(7430, 4731))
    c.row("Net income", "$4,958M", "$6,135M", ch(4958, 6135))
    c.row("Earnings per share", "$1.58", "$2.10", ch(1.58, 2.10))
    # 2.26 a year earlier: the release's own reconciliation line for Q2 FY26.
    c.sources[REL].append("| $ | 1.58 | $ | 2.04 | $ | 2.10 | $ | 2.26 | (25%) | (10%)")
    c.row("Adjusted earnings per share", "$2.04", "$2.26", ch(2.04, 2.26))
    n("ans", "Oracle's revenue rose 38% to $22.1 billion in the quarter to November 2026, as cloud revenue rose 80%")
    n("ans cash", "It also spent $24.4 billion more cash than its business brought in")
    assert round(30.825 - 6.407, 1) == 24.4 and 4.5 < 30.825 / 6.407 < 5
    n("s rev", f"$22,089 million, up {round(pct(22089, 16058))}% from $16,058 million a year earlier, against the $21.32 billion")
    n("s cl", "$14,328 million, up 80%. Renting out computing power, much of it for artificial intelligence (AI), brought in $10.0 billion of that, up 146%")
    n("s cash", "spent $30.8 billion on data centres and equipment in the quarter, almost five times the $6.4 billion")
    n("s rpo", "fell to $638 billion, from $664 billion three months earlier")
    n("gain", "added a **$2.7 billion** gain to profit before tax. Without that gain, Oracle says its adjusted earnings per share rose **33%**. Analysts expected $1.89, and it reported $2.04")
    n("int", f"was $1,531 million, up {round(pct(1531, 1057))}%, and it had about {round(pct(3092, 2922))}% more shares")
    n("g rev", "up 36% to 40% in US dollars. The middle of that range is about $23.72 billion, against the $23.35 billion")
    n("g cl", "up 75% to 81%")
    n("g eps", "$2.03 to $2.11, against the $2.03 analysts expected")
    n("fy", "revenue of more than **$90 billion**, and now expects adjusted earnings of more than **$8.10** a share. It repeated its longer target of $225 billion or more")
    n("beat", "revenue would grow 30% to 34%, and it grew 38%")
    n("c1", "brought in **$6.4 billion** of cash and it spent **$30.8 billion** on data centres and equipment. The gap, called negative free cash flow, was **$24.4 billion**")
    n("c2", "$90 to $95 billion this financial year, about $70 billion of it out of its own pocket. It expects the gap to shrink to about $5 billion")
    n("c3", "raised **$20 billion**. Half came from selling 86.2 million new shares at **$116.00** each")
    assert 40 + 45 + 25 == 110
    n("c4", "to put off about $110 billion of spending up front")
    n("c5", "**$263 billion** of leases, almost all for data centres, that have been signed but have not started, most of them for 15 to 19 years")
    assert round((9924 + 124927) / 1000, 1) == 134.9
    n("debt", "Oracle's borrowings were **$134.9 billion**")
    n("rpo", "**$638 billion**, up $115 billion on a year earlier but down from **$664 billion** in August. Analysts expected $691.83 billion")
    n("new", "signed **$42 billion** of new cloud contracts")
    n("12m", "about **15%** of it to become revenue in the next 12 months and another 39% in the two years after that")
    n("abi", "455,000 of Nvidia's GB200 chips and 832 megawatts")
    n("msft", "a price **12% higher**")
    n("sw", f"brought in {-round(pct(5637, 5877))}% less, and hardware {-round(pct(723, 776))}% less")
    p, o = c.close, c.ohlc["2026-12-15"]
    sx = pct(c.spx["2026-12-15"], c.spx["2026-12-14"])
    assert (c.this["from"], c.this["to"]) == ("2026-12-14", "2026-12-15") and sx < 0
    rec = c.px["record_close"]
    assert rec[0] == "2025-09-10" == c.f["ath_date"] and c.last_day == "2026-12-21"
    # The record close (10 Sep 2025) predates the saved daily list; Nasdaq's ten-year maximum is stored separately.
    sep = next(r for r in c.f["reactions"] if r["release"] == "2025-09-09")
    assert sep["to"] == "2025-09-10"
    below = -pct(c.last, rec[1])
    n("ans sh", f"Its shares rose {c.move:.1f}% the next day, after falling by more than two thirds in 15 months")
    assert pct(p["2026-12-14"], rec[1]) < -66.7
    n("s sh", f"up {c.move:.1f}% on 15 December. They are {below:.1f}% below their record of September 2025")
    n("r1", f"closed at **${p['2026-12-14']:.2f}** on 14 December, before the results. On 15 December they opened {pct(o['open'], p['2026-12-14']):.1f}% higher and closed at **${o['close']:.2f}**, up **{c.move:.1f}%**, on a day the S&P 500 fell {-sx:.1f}%. They rose another {pct(p['2026-12-16'], p['2026-12-15']):.1f}% on 16 December and {pct(p['2026-12-17'], p['2026-12-16']):.1f}% on 17 December, and closed at **${c.last:.2f}** on 21 December")
    low = min((d for d in p if d <= c.last_day), key=p.get)
    assert low == "2026-12-07"
    n("r2", f"shares rose {sep['move']:.0f}% to a record close of **${rec[1]:.2f}**. By 7 December 2026 they were at **${p[low]:.2f}**, down **{-pct(p[low], rec[1]):.1f}%**. The shares it sold to investors at $116.00 during the quarter were worth {-pct(p[low], 116):.1f}% less by then")
    n("r3", f"down **{-c.ytd:.1f}%** this year and are **{below:.1f}%** below that record")
    c.standard(43, "2016-03-15", "2026-09-10")
    assert all(r["from"] == r["release"] for r in c.before)
    n("big", f"So a {c.move:.1f}% move is a large one, even for Oracle: {c.smaller()} of the 43 were smaller")
    assert c.f["first_bar"] == "1986-03-12"
    d = [e["depth_pct"] for e in c.f["big_falls"]]
    assert sorted(d).index(d[-1]) == 2 and all(e["recovery_date"] for e in c.f["big_falls"][:-1])
    n("long", "The fall that began in September 2000 took more than 14 years to recover")
    c.finish()


if __name__ == "__main__":
    main()
