# Plan: a calmer site that feels like a phone app

Owner brief, 9 Dec 2026: people arrive from ads on phones, see too many buttons and too much text,
and do not know what to press. Screening is the core feature, yet sign-in lands on Browse. Keep every
feature; organise it; show less and let people open more. No new features. Onboarding comes after this.

This replaces Stages 1–6 of the retention plan for now (watchlist, briefing and so on are paused).
Stage 0 of that plan (fresh news, EPS decimals) is finished and merged separately.

## Rules every screen must pass

1. **One main button per screen.** Everything else is secondary, smaller, or behind "More".
2. **Show the common path; fold the rest.** A choice most people never change starts closed
   ("Customise", "Filter", "More"). Nothing is deleted.
3. **Phone first, as an app.** Bottom tab bar, a short top bar with the screen's name, full-width
   cards, the main button within thumb reach. Not a shrunken website.
4. **Fewer words.** A heading of two to four words; one short line under it at most. Help text moves
   into the ⓘ that already exists. Long explanations stay on /learn.
5. **Nothing twice.** A figure or a control appears once per screen.
6. **Drop what does not work at a size, and say why.** Example: a wide table becomes cards on a
   phone; a CSV upload sits behind "More" on a phone because few people keep CSV files there.
7. Existing rules still hold: disclaimer visible on any page with a rating, 3:1 focus rings,
   no sideways scroll from 320px, paid data withheld at the data layer.

## How each stage works

1. I walk the current screen at 375, 768 and 1280px (and check 320), signed out, free and paid.
2. I draw the new screen at those three sizes, with a table: **shown / folded / removed-at-this-size,
   and why**. Published as a private page for the owner.
3. Owner approves or changes it. Nothing is built before approval.
4. Build, `pnpm gates`, owner checks it locally, one pull request per stage.

## Stages

| # | Screen | Today | Direction (to be drawn and approved) |
|---|---|---|---|
| 1 | **App frame and home** | Sidebar with Browse, Request, Run, Results, Account; sign-in lands on Browse | Phone: bottom tab bar with three tabs — **Screener**, **Stocks**, **Account**. Desktop and tablet: the same three in the sidebar. Sign-in lands on **Screener**. Results live inside the Screener tab; Request a Ticker lives inside Stocks search |
| 2 | **Screener setup** (/run) | Baskets, sector and industry menus, search, CSV upload, selected list, four horizon cards, number boxes, Run button: about 15 controls at once | One list picker (All stocks / S&P 500 / ASX 200 / TSX 60), three horizon chips, one Run button fixed at the bottom on phones. Search, sectors, industries, CSV, custom horizon and the selected list go behind **Customise** |
| 3 | **Results** | Search, tier filter, market filter, advanced filters, detail level, map, two downloads, table | Phone: ranked cards with one Sort; **Filter** opens one sheet holding every filter; map and downloads behind **More**. Desktop keeps the table with the same three controls |
| 4 | **Stock page** | About 20 cards in five sticky sections, 12 screens tall on desktop; seven figures repeated | Header, price and key figures, then the five sections as **tabs** (one shown at a time). Repeats removed. On phones, charts keep their switches but secondary figure rows fold |
| 5 | **Stocks (Browse)** | Welcome card, search, market tabs, horizon switch, sector and industry menus, list | Search first; market chips; sector/industry behind **Filter**; the welcome card goes (onboarding replaces it); "Not found? Request it" appears in empty search results |
| 6 | **Public pages** (home, pricing, sign-up, sign-in) | Header with four links and a button; several calls to action per page | One call to action per screen section; phone header is logo + one button + menu; shorter copy |
| 7 | **Account and pop-ups** (upgrade, trial, free screens) | Several cards; pop-ups with lists and two or three buttons | Account shows plan and one action; each pop-up has one sentence and one main button |

Order: 1 and 2 first (where people land and the core feature), then 3, 4, 5, 6, 7. Then onboarding.

## Status (12 Dec 2026)

- **Stages 1, 2, 5 and 7: designs APPROVED by the owner. Nothing built yet.** **Stage 3 (Results): APPROVED
  10 Dec, including the four marked items** — 34 screens (11 phone, 11 tablet, 12 desktop), a
  Results state sheet and a decisions panel with four owner-approved items (Market filter
  hidden on one-market runs; tablet uses cards; Simple as the default detail level; the Results lock
  page retired). Generator: `scripts/s3.py`.
- **Stage 6 (Public pages): part 1 APPROVED 10 Dec with its seven marked items (Home, Pricing, Sign up, Sign in). Part 2 (Learn, Articles, legal and account pages) reopened, then APPROVED 10 Dec:** the owner wanted the live look kept (grey page with glow and grid, white document page, 24/17/13/12 type, the real Learn pictures, the featured chart). Redrawn that way and APPROVED 10 Dec with its four marked items; the Learn “Try it yourself” box takes its words from the topic (three topic versions plus a general one, on the state sheet). 35 screens (Home, How it
  works, Pricing monthly/annual, Sign up and its error, Check your email, Trial sign-up, Sign in and
  its error, the menu) at phone, tablet and desktop, plus a state sheet and a decisions panel with
  seven items marked "needs your OK". Generator: `scripts/s6.py`; screenshots with `scripts/shot.cjs`.
  Widened 10 Dec at the owner's request to every other public page (Learn, Articles, Terms, Privacy,
  Disclaimer, Contact, reset and new password, deletion scheduled, reactivate, page not found, error):
  71 more screens, a state sheet and a second decisions panel with five more items needing OK.
  Generator: `scripts/s6b.py`.
- **Stage 4 (Stock page): APPROVED 11 Dec.** Four tabs (Thesis, Cycle, Fundamentals,
  Sentiment; the Scorecard joins Thesis) under the name, price and key figures; repeats removed;
  live wording and live button styles kept (drawdown tiles and "low points" unchanged); one merged
  lock card whose window is the Stage 7 lock pop-up. Generator: `scripts/s4.py`.
- **Build (started 11 Dec):** seven stages in order — 1 frame, 2 Screener, 3 Results,
  4 Account and pop-ups, 5 stock page + first-login window, 6 Stocks, 7 public pages.
  **ONE pull request for all seven (owner, 11 Dec):** the site has real users, so nothing
  merges until every stage is built and the owner has checked the whole thing. Each stage is
  audited thoroughly as it is built so the owner's check finds nothing. **Stage 1 (frame) built
  on `simplify/1-frame`:** three tabs (bottom bar on phones, rail from 768px), sign-in lands on the
  Screener, Sign out on the Account page, one short disclaimer strip, "Free" for the free plan,
  and the phone bottom-sheet variant for later pop-ups. The three rebuilt auth email templates
  (confirm sign-up, magic link, change email) were pasted into Supabase on 11 Dec — they now
  land on `/run`, which already exists on the live site.
  **Stage 2 (Screener) built on the same branch (11 Dec):** list cards, horizon cards and
  Customise (sheet / pop-up / in-place card), the run area pinned above the tab bar on
  phones, Last Analysis with View when this browser holds the results, and the
  no-free-screens state as the screener with a subscribe button. Kept from the code where
  the drawing had less: the "uses 1 of your free screens" line, the empty-screen message
  above the button, and a hint when nothing is selected.
  **Stage 3 (Results) built on the same branch (11 Dec):** the briefing carries the run line
  (date, time, horizon) and loses its own disclaimer (the strip above says it); cards below
  1024px and the table from 1024px, Simple first; one toolbar (search, Filter, Detail, More)
  pinned under the header except on a phone held sideways; every filter in one place — a
  "Sort & filter" sheet below 1024px, a Filter panel above — with removable chips and a count
  shown only when filtered; More holds the Opportunity map (now a pop-up) and both downloads.
  `/results` for a reader without access now redirects to `/run` on the server
  (`check:entitlement-gates` asserts the redirect). Kept from the code: the Market filter for a
  mixed run, the stack picker on the map, the skipped-tickers list with Request, the interrupted-run
  notice, the "scroll sideways" hint when the table is wider than its box.
  **Stage 4 (Account and pop-ups) built on the same branch (11 Dec):** the Account page is
  the plan card ("Your plan"), one list (Profile, Password, Refer a friend, Contact support,
  Sign out) whose first three rows open in place from 768px and as a sub-screen with a back
  bar on a phone (Back closes it), and a small red Delete link with a tick-to-confirm pop-up.
  Every pop-up is a bottom sheet on a phone, centred above, with a ✕ and one main button: the
  lock pop-up lost its feature list and its "Not now" (the trial is a small line under "Run a
  free screen"); the trial pop-up keeps its content. Kept from the code: every lock reason,
  "Signed in as …" under Sign out, the subscription sentence in the delete pop-up, the
  checkout notices (never "Payment received" over a trial). Decided: the free plan shows no
  pill (it repeated "Free plan"), and the free-screen count stays in the header chip / rail
  rather than being added to the card a second time.
  **Stage 5 (Stock page + first sign-in window) built on the same branch (12 Dec):** four tabs
  (Thesis, Cycle, Fundamentals, Sentiment) under the name, price and key figures, pinned under
  the header; the address carries the tab (`#cycle`) and every old `#sec-*` link still opens the
  right one (`lib/stockSections.ts` `STOCK_TABS`, `components/stocks/StockTabs.tsx`). A closed
  tab is kept in the page at its real width but invisible (not `display: none`, which drew the
  charts 0 wide). Header: "‹ Stocks / Stock Detail" from 768px; on a phone "‹ Stocks" (back to
  where the reader came from, Stocks or Results), ⋯ with Download Report and Methodology, and the
  ticker and price in the bar once the price scrolls away. Repeats removed: the header rating
  chip and upside line, the Verdict ring (its definition is in the ⓘ) and its disclaimer line,
  the Scorecard's Health Score line, Valuation's Current P/E, Balance Sheet's Debt/Equity and
  Current Ratio, Dividend's Payout Ratio, and "% vs current" under the analysts' consensus
  (the drawdown Current/Typical tiles were removed too, then RESTORED on 12 Dec: the owner
  wants all four figures in both modes, under the chart). Technical Levels is the Price
  Chart's figure row, ABOVE the chart since 12 Dec so the price chart sits directly on the
  Drawdown/Profit chart; the analysts' price target opens Sentiment; Short Interest's paragraph is its ⓘ. Free
  readers get one lock, "The Verdict and Scorecard", whose example shows both. Folds (the
  downloaded report has the same tabs and folds, owner 12 Dec): Company Overview at three lines with Read
  more; on a phone, long lists show five then "Show all 10"; Key Metrics has one heading per
  category (in its category colour) and on a phone only Valuation starts open. The first sign-in
  window is a bottom sheet on a phone with the rating's three parts, the five labels and the
  disclaimer, and the same write-once acknowledgement. Kept from the code: every empty and
  "not available" state, the horizon note, the delisted banner, the free daily-view notice,
  Profit mode's tiles, and section analytics (now sent when a tab is opened). The Methodology
  pop-up became the phone sheet too (12 Dec), with the tier names whole and focus returning
  to ⋯ when it closes.
  **Stage 6 (Stocks) built on the same branch (12 Dec):** search first, then the market chips;
  Sort, Sector, Industry and the cycle horizon beside the search from 1024px and in one
  "Sort & filter" pop-up below it (with a count, Reset and "Show N stocks"); the Custom horizon
  with the Screener's labels, and an invalid value said on the page with a way back to it.
  Request a Ticker lives in the search: a search that finds nothing we cover shows "Not
  covered yet" (each listed match with Request or its status) and everyone's recent requests;
  a search that found some offers the same card under the list. `/request` redirects to
  Stocks carrying the search, and "Not in our coverage yet" opens Stocks searching for that
  ticker. Requesting is one helper for Stocks and Results (success green, failure red with
  the server's words). The "New here?" card is gone. Kept from the code: the 120-row pages with
  Show more / Show all, the address-bar state, the four request statuses, the column legend.
  **Stage 7 (public pages) built on the same branch (12 Dec):** every item on both approved
  decision panels — the header's one outlined action (Sign in, or Sign up free on Sign in;
  plain link + outlined button from 768px), the menu's one account line, an eight-link footer,
  the shorter home page (one filled button, cards for the worked run below 1024px, the ⓘ for
  the column definitions, the free screens in the free plan, a short "Before you use it"),
  the one-line Pricing offer, the form-first Sign up, the bottom lines gone from every auth
  page, the one-line disclaimer on Learn and Articles, the "Try it yourself" box worded by
  topic on every Learn piece, ten articles at a time, folded contents on legal pages, and the
  matching error card. Decided where the drawing was unclear: on the Sign in page the phone
  menu offers no account line (the header's "Sign up free" already is it). Kept from the code:
  the film and its controls, every figure and its source, the proof strip's wording, every
  error message, Turnstile, the honeypots and the no-JavaScript paths.
- **Owner rule for the build (11 Dec):** every drawing is a reference only. Where the code shows
  something the drawings missed (a state, a figure, an edge case), keep it and decide sensibly;
  never drop behaviour because a drawing left it out. The first-login acknowledgement window is
  folded into this work (designed by Claude, shown before building); the rest of onboarding comes last.
- Designs: the private canvas `https://claude.ai/artifact/CfY8jRSHtS9SbShu24oH4j` (latest version
  `1796912849-7b9f`). Local copies, uncommitted: `reference/simplify-designs/s1/project/` (one
  `.dc.html` file per screen, `canvas.json` for the layout). The scripts that generate them are in
  `reference/simplify-designs/s1/scripts/` (`states2.py` Stage 1/2/5 states, `s125.py` the two
  "every other state" sheets, `s7.py` Stage 7, `qa.cjs` the clipping check — copy it into `web/`
  to run, it needs `@playwright/test`).
- Canvas layout: one labelled row per device and section (Phone/Tablet/Desktop × Screener, Stocks,
  Account, Pop-ups), screens numbered in tap order. Each stage has a **decisions panel** (what moves
  where and why; what each tap shows and on which screen) and **state sheets** for states that look
  the same at every size.
- Owner decisions inside the approved designs:
  - Three tabs (Screener, Stocks, Account); sign-in lands on Screener; Results inside Screener.
  - The "New here?" card is removed completely; first-time help belongs to onboarding.
  - List cards (ASX 200, S&P 500, TSX 60, All stocks) REPLACE the selection; Customise's lists,
    sectors, search and CSV ADD to it. Top 50 / Top 100 / Mag 7 move into Customise.
  - Last Analysis card gains a **View** button (Results leaves the menu).
  - The free-screens count shows once (phone header chip; tablet/desktop Licence status). Under
    Run only "May take a minute or two" (above 100 stocks), or "Your last free screen did not
    finish, so this run does not use another." when that applies.
  - Request a Ticker lives inside Stocks when a search finds nothing; "Recent requests" is
    everyone's, not "your requests".
  - Account: a plan card plus one list (Profile, Password, Refer a friend, Contact support, Sign
    out); delete is a small red link with a tick-to-confirm pop-up. Contact support is a new
    entry point for everyone to the existing form (approved).
  - Lock pop-up drops its feature list (the trial pop-up keeps it) (approved); one main button
    per pop-up, ✕ to close. Phone pop-ups slide up from the bottom; tablet/desktop are centred.
  - Results (Stage 3, approved): briefing holds the run line and the one disclaimer; toolbar is
    search + Sort & filter + More (desktop adds Filter panel and the Detail switch, sorts by column
    heading); map and downloads live in More; toolbar pinned on scroll; count only when filtered.
    The Market filter is hidden on one-market runs; tablet shows cards; every size starts on
    Simple; the Results lock page is retired.
- Owner's review method (apply to every remaining stage): draw every pressed state that shows
  something new at phone, tablet AND desktop; reuse the live site's exact styles and wording (read
  the component, never paraphrase); measure every frame for clipping; look at pictures before
  asking for approval.


## What will not change

Every feature, every figure, prices, the paywall rules, the free screens, the downloadable report
(it now has the stock page's tabs and folds — owner, 12 Dec), the data. Colours and fonts stay; only layout, grouping and words change.

## How we will know

GA already records `filter_results`, `view_stock`, `select_cta`. Add `screen_started` if missing.
Judge two weeks after Stages 1–3 are live: share of new sign-ups who run a free screen (today 0 of 36).
