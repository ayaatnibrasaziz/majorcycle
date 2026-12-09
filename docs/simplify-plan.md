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

## What will not change

Every feature, every figure, prices, the paywall rules, the free screens, the downloadable report
(it stays one long page), the data. Colours and fonts stay; only layout, grouping and words change.

## How we will know

GA already records `filter_results`, `view_stock`, `select_cta`. Add `screen_started` if missing.
Judge two weeks after Stages 1–3 are live: share of new sign-ups who run a free screen (today 0 of 36).
