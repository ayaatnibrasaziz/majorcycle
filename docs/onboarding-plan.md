# Onboarding tour — approved script (owner, 13 Dec 2026)

Everyone who signs up goes through this. It is the product's pitch: three minutes to show the
method on the reader's OWN screen, then ask for the trial. Built inside PR #189 after the owner
approves the drawings (canvas: `https://claude.ai/artifact/RJhLSGga4ZafJJnNyMvQna`).

**Status (18 Dec 2026): BUILT in draft PR #189, on the owner's go-ahead.** Words and lit controls: `web/components/tour/steps.tsx` and `Panels.tsx`. Engine: `Tour.tsx` + `useStage.ts`. How it works: `architecture.md` §7.3b. Two decisions made while building: after "Got it" a reader with a plan on hold stays on Account (the fix is on that page) and everyone else goes to the Screener; a press on a small button inside a row (its rating, an ⓘ) opens that stock.

**(13 Dec 2026): DRAWING APPROVED by the owner.**
The approved drawing is the canvas above (version `1797143254-991d`): drawn in the live site's own
look (light app shell, real pop-ups, bottom sheets on a phone), 16 steps + the welcome window, a
dimmed screen with the target lifted and ringed, and smooth cross-fades between steps (no flicker).
Final changes the owner asked for and that are in it:
- Step 11 says "every day since {year}" (the real chart is daily).
- Step 14: "Typical fall" vs "Typical rise" boxes, shown after the reader presses Profit, plus
  "{N} years of history behind these. The more years, the stronger the signal." (under 10 years:
  "Only {N} years … treat them as a weaker signal").
- Step 15 has two cases: above the lower bound (Today / Lower bound / "−X% more" to the low) and
  already below it ("It has already fallen further than ever before… be ready for more").
- Step 16 shows Monthly US$15 and Annual US$126 (save 30%), "234 Constructive or better", and no
  "Finish later".
- After "Keep exploring free" or "Finish later": the Account page with a new "Take the tour" row lit,
  "Replay the tour any time".
- The old "three checks" page was dropped (the welcome window already explains 40/35/25).
- Proposed with it: add the beginner sub-lines ("500 US companies"…) to the real market cards.
The drawing's generator and data are kept in `reference/onboarding-designs/` (gitignored).

**Revision (14 Dec 2026, owner's requests) — APPROVED by the owner on 14 Dec 2026:** canvas version `1797246012-ed73`.
- Sign out removed from the welcome window (closing the page is enough; the window asks again next time).
- New step 16 "What the full plan adds" before the offer: the tapped stock's real scores
  (Overall, Health, Valuation, Cycle position) plus four lines — screens without limits, the
  Verdict and scorecard on every stock, fresh every night, reports you keep. The tour is now 17 steps.
- The offer (step 17) drops its perks list (step 16 carries it) and leads "Try it all free for 7 days".
- The tour adapts to the reader's plan (drawing: "Preview as" strip above each frame):

| Plan | First screen | Stock page | Step 16 | Step 17 |
|---|---|---|---|---|
| New member (never subscribed, screens left) | Real, uses 1 free screen | Scores locked | What the full plan adds | Trial offer · "Keep exploring free · N left" |
| Back after cancelling (trial used, screens left) | Real, uses 1 free screen | Locked | Same | "Pick up where you left off" · **Subscribe** (no second trial) |
| No free screens left (new or cancelled) | A real example screen, costs nothing, labelled "Example screen" | Locked | Same | Offer · "Keep browsing free" |
| Trial, active, cancelling, payment due within grace, beta tester | Real, "Included in your plan" | Scores shown | "All of this is yours" | "You're all set" — no sales pitch |
| On hold: payment failed past grace, unpaid, unfinished setup, paused, dispute | Example screen | Locked | Skipped | Their own message and one fixing button (Update my card / Finish setting up / Resume / Contact us), worded from `lib/denialCopy.ts` |

  The counter, the Licence status and the Account plan card follow the same plan. The example screen
  in the build is one stored screen per market (the drawing has S&P 500 only).

## Rules the owner set

- **Short words.** People don't read; keep every step to a heading and one or two short lines.
  The important ones stay (not advice, past ≠ future, it can fall further).
- **No "make money" promise.** The hook is "good companies fall too". No "buy", no invented
  probabilities: we describe where past falls stopped.
- **No skipping.** The acknowledgement (step 0) can't be passed. From step 1 there is a small
  "Finish later": it lights up the Account tab ("The tour is here: Account → Take the tour"),
  then lands on the Screener. The same note ends the tour.
- **The reader chooses the market** (nothing pre-selected; most will pick the S&P 500).
- **Any stock works** at step 10; the tour carries on with whichever they open.
- **The first screen is real** and uses 1 of the 3 free screens. A replay with none left uses
  their last results, or a ready-made example — never a lock page mid-tour.
- **Unbreakable:** progress is saved to the account (resumes after reload or on another
  device); only the highlighted control responds; Back, rotate and resize keep the step; an
  empty list after the filter, a stock with no chart, a slow or failed screen each have a path.
- **Premium:** full-screen navy opening with pictures drawn from real data; a soft dim and glow
  on the real product; a slim progress bar; the offer built from the reader's own results.
- Existing users are not prompted. Everyone can replay from **Account → Take the tour**.

## The steps

| # | Where | Heading | Words |
|---|---|---|---|
| 0 | Welcome | Welcome to MajorCycle | Info-only box + the tick "I understand and acknowledge — this is not financial advice" (write-once, as today). Terms · Privacy (no Sign out — owner, 14 Dec). **Continue to MajorCycle** |
| 1 | Opening | Good companies fall too | Even strong businesses drop 40% or more. Many come back. Some don't. *(Picture: a real fall and recovery)* |
| 2 | Opening | Three checks. One score. | Health · Valuation · Cycle → one score out of 100. |
| 3 | Opening | Days of homework. One minute. | You decide. We do the digging. **Run my first screen** · *Uses 1 of your 3 free screens* |
| 4 | Screener | Pick a market | Waits for a choice. |
| 5 | Screener | Choose Long-Term | The most conservative setting: only the deepest falls count. |
| 6 | Screener | Run it | While running: Checking finances… Comparing prices… Measuring falls… |
| 7 | Results | Your ranked list | Every company scored and sorted, best first. |
| 8 | Results | Tip 1 · Keep Constructive or better | Drops the companies whose finances or price look risky. (The reader applies it.) |
| 9 | Results | Tip 2 · Sort by Cycle Position | Top of the list: furthest down against its own past. (The reader sorts: one press at every size since 2026-12-23.) |
| 10 | Results | Tap any stock that interests you | |
| 11 | Stock · Cycle | This line is the fall | How far below its high, every day. *(Chart zoomed out to full history.)* |
| 12 | Stock · Cycle | The typical fall | Most past falls stopped near here. *Every past shock is in these lines — bad news, scandals, lawsuits, changes in the business. They're averages of them all.* |
| 13 | Stock · Cycle | The deepest fall | Each fall is measured from the highest price of the past 3 years on Long-Term, 1 year on Medium, 3 months on Short. Longer counts deeper falls: more conservative. |
| 14 | Stock · Cycle (Profit) | Risk against reward | Typical fall −X% · typical rise from a low +Y%. |
| 15 | Stock · Cycle | What could you sit through? | Today −X%. Deepest so far −Y%. Another fall like that: about Z% more from here. **It could fall further than ever before — be ready for that.** Size your investment so you could hold through it. *Past patterns don't guarantee future ones.* |
| 16 | Value | What the full plan adds | The tapped stock's scores + four lines (see the revision above). Plan-dependent. |
| 17 | Offer | Try it all free for 7 days (was "You've seen the whole method") | Unlimited screens · the Verdict and scores on every stock · reports. **Start 7-day free trial** · *Keep exploring free (2 screens left)*. Card needed; no charge if you cancel before day 7. Replay: Account → Take the tour. (On a trial already: "Your trial is on".) |

⚠️ Step 13 is worded from the code, not from memory: the Lower Bound is the deepest fall in the
stock's **whole** history; the horizon sets the high each fall is measured FROM (756 / 252 / 63
bars). "Deepest fall in the last 3 years" would be false.

Step 15's "about Z% more" is `1 − (1 + lowerBound) / (1 + currentDrawdown)` — the further fall from
TODAY's price, not the difference of the two percentages.
