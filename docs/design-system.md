# Design System

> **Purpose:** Defines every visual primitive — colours, fonts, spacing, components, chart standards, labels — used in `MajorCycle`. **This file, not the mock-up, is the record of what the live site does and why.** Read it before any UI task.
>
> See also: `CLAUDE.md` (non-negotiable #1), and `/reference/original-design.html` for the owner's original intent.

---

## 1. The Reference HTML — What It Is, and What It Is Not

`/reference/original-design.html` is the **mock-up the owner built to show what they
had in mind** before any code existed. It is a reference. It is not a contract, and
the live site does not have to match it.

**Use it for intent.** When you are about to build a screen that exists there, open
it and read what the owner was reaching for: the density, the rhythm of the sections,
which numbers sit next to which, what the hover reveals. That is information you
cannot get anywhere else, and it is still the fastest way to understand a screen.

**Do not use it as evidence.** "The reference does it this way" is not an argument
that the live site is right, and it is not a reason to keep something. If the only
defence of what is on screen is the mock-up, that is the moment to **ask the owner**,
not the moment to close the question.

> ⚠️ **This section said the opposite until 2026-08-22** — *"Where reference exists,
> reference wins"* — and the cost was a category of question that could never be
> asked. A design review flagged the 3px accent stripes on "Why Attractive" and "Key
> Risks"; the answer was "they are in the reference at lines 744 and 746", which is
> true and settles nothing. A mock-up can tell you what someone drew once. It cannot
> tell you whether the decision is still right.

**Where decisions are recorded now:** here. Every deviation, every deliberate choice,
every measurement that forced one — this document. The brand decisions in `CLAUDE.md`
(#25 colours, #26 fonts, #2 rating labels) still bind, and accessibility (#12) is a
floor rather than a preference. What changed is only which document wins when the
screen and the mock-up disagree: **the owner does.**

---

### 1a. Decisions taken about the live site

Recorded here because §1 above no longer lets the mock-up answer for them.

**The accent stripes stay** (owner, 2026-08-22). The 3px coloured bar down the
left of the "Why Attractive" and "Key Risks" card headers, and the 2px one on the
italic caveat block beneath each insight. A design review flagged them twice as a
generic template look; the case for keeping them is that the stripe is the only
thing that says, before a word is read, which of two facing cards is the good news
and which is the caution. That is information, not decoration, and the criticism
is aimed at decoration. Their colours moved to the ink layer the same day so they
clear the contrast floor a graphic owes (the gold measured 2.38:1).

⚠️ **This was previously "settled" by pointing at the reference HTML**, which
settled nothing — see the box in §1. It is now a decision with a reason, and the
reason is arguable on its own terms, which is the difference.

**All five of the design linter's `side-tab` findings, and what each one is** —
written out because the config that used to silence them was deleted on the same
day, so they surface on every edit to `globals.css` and someone will otherwise
re-litigate them one at a time:

| | Selector | Verdict |
|---|---|---|
| 1 | `.card-header--accent-buy` (3px) | **Stays** — "Why Attractive", the reason above |
| 2 | `.card-header--accent-hold` (3px) | **Stays** — "Key Risks", the reason above |
| 3 | `.insight-invalidation` (2px) | **Stays** — the italic caveat under each insight |
| 4 | `.kpi-card::before` (3px) | **Not a stripe.** `left:0; right:0; height:3px` is a rule across the **top** of the card. The rule's own wording — "a thick coloured border on ONE SIDE" — does not describe it. A misread, not a finding |
| 5 | `.card--verdict::before` (5px) | **Stays** — it *is* the rating. `VerdictCard.tsx` sets `--verdict-color` from `RATING_TIER_HEX`, so the edge runs High Conviction green → Bearish red, gradient to a 62%-darkened end. Information, same as 1 and 2 |

⚠️ **On entry 5, I got it wrong on 2026-08-23 and the owner caught it.** I read
`var(--verdict-color, #1E5CB3)` in `globals.css`, drew the **fallback**, and graded the
stripe as decoration on the grounds that navy said nothing the card wasn't already
saying — recommending its removal. The fallback never renders: `VerdictCard.tsx` always
sets the variable. **A CSS custom property's default is not evidence about what the page
shows** — the answer is in whichever component sets it, and a mockup built from the
stylesheet alone will faithfully reproduce a colour no user has ever seen. Note also
that `--verdict-color` is not only the stripe: it drives the heading, the score numeral,
the ring stroke and the status dot (`globals.css` lines 570–618), which is why the
2026-08-22 contrast fix reached this card at all.

⚠️ **Waived per-LINE on 2026-08-23, at the owner's instruction, after they had ruled on
the same five findings three times in one session.** Each of the five carries an
`impeccable-disable-line side-tab: <reason>` comment naming *why that particular one* is
approved. **Per-line, not per-file, was the owner's own framing** — *"turn it off for the
things I approve on … that way it will flag for the right reasons all the time"* — and it
is the right shape: a file-wide waiver would also silence a genuinely bad stripe added to
`globals.css` tomorrow, which is precisely the blindness the paragraph below warns about.
Five named lines cannot grow into a blanket.

✅ **Proven both ways, 2026-08-23**, by driving the real Stop hook rather than waiting to
see whether it went quiet:

| | State of the file | Hook says |
|---|---|---|
| Control | one **new, unwaived** stripe appended | **1 finding, at its line** — and none of the five |
| Test | the five waived stripes only | **silence** (zero bytes) |

The control is what makes the silence mean anything: the same command, the same seeded
session, minutes apart. ⚠️ **Three instrument faults had to be cleared first, and each
produced a convincing false pass.** (i) The detector CLI scans `.css` with the text engine,
but `side-tab` lives in the browser engine — so scanning the stylesheet directly reported
nothing, *including on a file written to fail*. (ii) The Stop hook scans a per-session
cache of touched files, so invoking it without a `session_id` scanned nothing at all.
(iii) Seeding that cache by hand, my own shell escaping ate the backslashes and wrote
`C:UsersAyaat…` — a path that does not exist, so the hook dutifully scanned an empty set
and said nothing. **All three look identical to "clean".** The fix was to lift the real
path key out of the real session rather than retype it (CLAUDE.md 11o, and the repo's own
heredoc-mangling lesson). ⚠️ And note the cache keys findings as `rule:line`: the waivers
sit on the *same* lines they waive, so a stale cache entry could have faked the pass on
its own. Each run used a fresh session id with an empty finding list.

⚠️ **The paragraph below is the reasoning it replaces, kept because the risk did not go
away — it was accepted:**

⚠️ **No exemption has been filed, deliberately.** The last one was verified once,
quietly stopped applying, and nobody noticed for four days — so the honest state is
a warning we have decided against, written down here, rather than a silence resting
on a reason nobody re-checks. A fresh exception carrying the real reason can be
filed on request.

---

## 2. Brand Colours

```css
:root {
  /* Brand — primary identity */
  --brand-deep:    #1A3A6E;
  --brand-mid:     #1E5CB3;
  --brand-bright:  #2E7DE8;
  --brand-light:   #EBF3FF;
  --brand-light-border: #BFDBFE;  /* the border that PAIRS with --brand-light */

  /* Surfaces */
  --bg-page:       #F0F4F8;
  --bg-surface:    #FFFFFF;
  --bg-sidebar:    #FFFFFF;
  --bg-header:     #FFFFFF;
  --bg-hover:      #F5F8FF;
  --bg-stripe:     #F8FAFC;

  /* Text */
  --text-primary:   #0F1923;
  --text-secondary: #4A5568;
  --text-muted:     #626B77;  /* ⚠️ #8A97A8 until 2026-08-22 — 2.97:1 on white against a
                                 4.5 floor, and the single largest a11y defect the
                                 product has had: 258 failing elements on Browse alone,
                                 including the mandatory disclaimer. This doc still said
                                 #8A97A8 until 2026-09-03 (audit 5A-048). */
  /* NO `--text-white`. It was listed here until 2026-08-07 and has NEVER existed
     in globals.css — a documented nickname for a colour nothing defines. Removed
     because it is a landmine, not because anything was broken: `var(--text-white)`
     appears in zero files, and white text (buttons, badges, checkmarks) uses
     Tailwind's own `text-white` utility, which is unrelated and works.
     ⚠️ Why it matters — an UNDEFINED custom property does not fall back, it voids
     the whole declaration. `color: var(--text-white)` on a navy button yields
     inherited colour, i.e. plausibly navy-on-navy: invisible text that reads as a
     rendering glitch rather than a typo. Same mechanism cost an hour the same day,
     when the design gallery rendered entirely in Times New Roman while labelled
     Sora, because `--font-sans` sat in `@theme inline` rather than `:root`. */

  /* Borders */
  --border:        #E2E8F0;
  --border-strong: #CBD5E1;
  --border-faint:        rgba(26,58,110,.08);
  --border-faint-strong: rgba(26,58,110,.10);

  /* Rating tier semantic colours — OUR JUDGEMENT, and NOT the direction colours.
     ⚠️ This block said "the underlying hex values do not change" until 2026-08-22.
     They changed twice that day and the sentence was simply wrong afterwards, in
     the one document a reader consults to find out what the palette is. Four of
     the five moved; `globals.css` carries the measurements and the reasons. */
  --c-tier-1:      #065F46;  /* High Conviction — was #006400; see below */
  --c-tier-2:      #1E7C1E;  /* Constructive   — was #228B22, 4.39:1 under white */
  --c-tier-3:      #9C5B01;  /* Neutral        — #D4A017 → #87660F → grey → GOLD, see below */
  --c-tier-4:      #C73600;  /* Cautious       — was #FF4500, 3.44:1 under white */
  --c-tier-5:      #8B1414;  /* Bearish        — was #B22222; see below */

  /* ⚠️ Tier 1 is a deep PINE, not a darker grass green, and the hue is the point.
     The two greens sat 8.2 apart — closer than the red pair below — and Constructive
     could not move (4.80 as text is exactly the palette's margin), so the gap had to
     come from High Conviction. A pine is almost exactly as LIGHT as #006400, so the
     top chip does not become heavier than the four beneath it, and separating by hue
     as well as weight takes the colour-blind gap from 8.6 to 24.6 (a plain darker
     green reached 14.1). 8.2 → 17.1. Owner-approved 2026-08-22.

     ⚠️ Tier 5 moved for a reason that is NOT contrast — it already passed at 6.68.
     Darkening Cautious out of orange put it beside Bearish: 10.7 apart on the
     standard perceptual scale, and 10.0 to a red-green colour-blind reader, who is
     roughly one man in twelve. #8B1414 takes those to 16.3 and 16.1. Owner-approved.
     The lesson is in `check-tier-palette.mjs` check 4: a colour fixed in isolation
     can break a SET, and no per-colour assertion can see it. */

  /* Ink shades — for text on tinted backgrounds */
  --c-tier-2-ink:  #0D5C0D;
  --c-tier-5-ink:  #8B1414;  /* same value as the tier now; separate token */
  --c-tier-3-ink:  #895001;  /* the tier x 0.88; was #6B6266 while Neutral was grey */
  --c-tier-4-ink:  #A83600;  /* was #B23A00 — 4.81 on its own tint, ON the 4.8 floor */

  /* ── SEMANTIC INK — the direction palette, for when the colour is TEXT ──────
     A colour that is a line, a candle, a dot or a bar keeps the value it has
     always had (§5 below). The same colour used as WORDS points at one of these.
     Added 2026-08-22: the direction palette turned out to be 57 pieces of TEXT on
     one stock page, worst 2.11:1. Mirrored in `lib/ink.ts` for the chart props
     that cannot read a CSS variable; `pnpm check:tier-palette` keeps them in step
     and measures each against the darkest ground it was OBSERVED on. */
  --c-up-ink:      #1B741B;  /* was #228B22 as text */
  --c-neutral-ink: #895001;  /* the MIDDLE RUNG of a judgement, in words. Gold
                                again 2026-09-10 (owner): the rating tier went back
                                to gold on 09-02 and this did not, so "Neutral" and
                                "Adequate" were gold while "moderate leverage",
                                "stretched", "Key Risks" and the analyst consensus
                                stayed grey. Was #D4A017 / #9A7010 / #B58800, then
                                #6B6266 from 2026-08-23. NOT "average" — see below. */
  --series-reference-ink:      /* an AVERAGE / TYPICAL / baseline value, in words:
                   #6B6266;       the dashed rule a chart draws through its own
                                mean and every restatement of that number. Split
                                out of --c-neutral-ink on 2026-09-10, because one
                                token meaning both is why the same typical-drawdown
                                figure reached the reader in THREE colours on one
                                page (#4A5568 in the KPI tile, #92400E in the stat
                                pill, #6B6266 on the chart rule). Mirrored by
                                REFERENCE_INK and DRAWDOWN.avg; check 8c. */
  --c-warn-ink:    #C73600;  /* was #FF4500 as text */
  --c-brand-ink:   #1E5CB3;  /* was #2E7DE8 as text on its own tint */

  /* ── Key Metrics category taxonomy — a SUBJECT, never a score ───────────
     Four pills naming which part of the business a row is about. None of them
     may be a rating tier or a direction ink: a pill that borrowed either would
     read as a verdict on the metric beside it. `check:tier-palette` check 8f
     asserts that, and asserts the four stay tellable apart.

     ⚠️ Reworked 2026-09-12 on the owner's instruction — they looked too alike,
     and they were. Three of the four were a navy and two greys: Profitability
     against Balance Sheet measured 12.4 apart in normal vision and 9.9 to a
     protanope, under the 12 this project asks of two colours a reader has to
     separate. Now the closest pair is 23.2 plain and 13.1 in the worse
     simulation. Valuation had to leave the brand navy to get there — pinned to
     #1A3A6E the best achievable set was 9.5, worse than what was shipping.
     Growth is a TEAL and not a green on purpose: green is a direction here.

     ⚠️ SIX since Layer H6a (2026-09-25): Shareholder and Risk joined, and check
     8f now holds all SIX pairs to the same 13.0 floor. The design's placeholders
     both failed (its brown was 4.3 from the Neutral rating ink; its indigo 5.6
     from Valuation to a colour-blind reader). With the four above held exactly
     where the owner approved them, a search of every hue that is not a green,
     a red or the rating gold found ONE muted pair that clears the floor: the
     umber (#50381C) and the olive below. The owner rejected the umber on
     sight (2026-09-25): 14.2 from Balance Sheet's grey clears the floor and
     still reads as the same dull dark pill. Nothing muted sits well clear of
     that grey, so Shareholder is a deep violet — 30.1 from the grey, 13.3 from
     its nearest neighbour at worst. Re-run the search AND show the result
     before changing any of the six. */
  --cat-valuation:     #1B5998;
  --cat-profitability: #602056;
  --cat-growth:        #206F6C;
  --cat-balance:       #3B3B3B;
  --cat-shareholder:   #4200AB;
  --cat-risk:          #6F6000;

  /* Tint scale — 10/12% alpha for pills, cells, hover states */
  --tint-tier-2:        rgba(34,139,34,.10);
  --tint-tier-2-strong: rgba(34,139,34,.12);
  --tint-tier-5:        rgba(178,34,34,.10);
  --tint-tier-5-strong: rgba(178,34,34,.12);
  --tint-tier-3:        rgba(212,160,23,.10);
  --tint-tier-3-strong: rgba(212,160,23,.12);
  --tint-brand:         rgba(46,125,232,.10);
}
```

> **Notice panels use the pair `--brand-light` + `--brand-light-border`.** Never write the
> border as a bare `#bfdbfe`. It had been hand-written **13 times across 8 components and 3
> rules in `globals.css`** before the Layer F audit named it (F-A4) — the fill was tokenised and
> its companion border was not. The consequence is invisible until it isn't: retuning the brand
> palette moves every panel's background and leaves thirteen borders on the old blue. **If you
> introduce a colour that pairs with an existing token, tokenise it in the same commit.**

> ### Gold is a VERDICT. Grey is a REFERENCE. (owner, 2026-09-10)
>
> The middle rung of any good / middling / poor ladder is **gold**, because the owner's rule for
> the rating tiers is the rule for every ladder: *"traffic lights are typically used to say
> between good, neutral and bad; going from green, grey and red doesn't make sense."* That
> covers Neutral, Adequate, moderate leverage, an elevated payout ratio, a stretched valuation,
> a middling short-interest signal, Key Risks, and the analyst consensus target.
>
> An **average, a typical value, a baseline** is `--series-reference-ink` and stays **grey**, so it
> reads as the yardstick rather than as a verdict — the same grey the charts already draw their
> dashed mean rule in. That covers Typical Drawdown, Typical Profit, the historical-average P/E
> rule, and the landing rulers' "average of all falls".
>
> ⚠️ **These were ONE token until 2026-09-10 and that is why the split matters more than the
> hue.** `INK.neutral` meant both, so no single value could satisfy both rules, and the same
> typical-drawdown figure was reaching the reader in **three** colours on one page: `#4A5568` in
> the KPI tile (a hard literal in no palette), `#92400E` in the stat pill (whose CSS class was
> named `.amber`), and `#6B6266` on the chart's own rule. Every one of them looked deliberate.
> ⚠️ **Before you paint anything "neutral", say which of the two you mean.**

These are exposed as Tailwind v4 theme tokens in the **`@theme inline` block at the top of `web/app/globals.css`** — Tailwind v4 is CSS-first and this project has **no `tailwind.config.ts`** (the doc named one until 2026-08-22; nobody had gone looking for it):

```ts
theme: {
  colors: {
    'brand-deep': 'var(--brand-deep)',
    'brand-mid': 'var(--brand-mid)',
    'brand-bright': 'var(--brand-bright)',
    'tier-1': 'var(--c-tier-1)',
    // ...
  }
}
```

---

## 3. Typography

```css
@import url('https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
```

| Use | Font | Weight | Size |
|---|---|---|---|
| All UI text (body, labels, buttons) | Sora | 400 / 500 / 600 / 700 | 11px – 16px |
| Numbers, prices, scores, percentages, code | JetBrains Mono | 400 / 500 / 600 | 11px – 26px |
| Hero values (KPI cards, headline metrics) | JetBrains Mono | 600 | 26px (`--font-hero`) |
| Card titles | Sora | 600 | 13px |
| Tooltips | Sora | 400 (title 600) | 11px |
| Body small | Sora | 400 | 12px |
| Body | Sora | 400 | 14px |

**Rule:** Every numeric value uses JetBrains Mono. Every word uses Sora. No exceptions.

### ⚠️ TWO scales, not one — the table above is the APP scale (added 2026-08-07)

The sizes above are correct for the signed-in terminal: it is **scanned**, density is a
feature, and 11–14px reads as professional in a data grid. They are wrong for a page that
is **read**, and they have leaked onto the public pages.

Measured on the live `/methodology` at 1440×900:

| | Measured | Reading norm |
|---|---|---|
| Body text | **13px** | 16–18px |
| Smallest text on the page | **8px** (×5 elements) | ≥12px |
| Distinct font sizes on one page | **9** (8 · 9 · 10.5 · 11 · 11.5 · 12 · 13 · 14 · 24) | ~5–6 steps |
| Diagrams explaining a visual idea | **0** | — |

`/login` renders 8 distinct sizes and `/pricing` 11 — inside cards a few hundred pixels
wide. ⚠️ **Sizes half a pixel apart do not read as hierarchy, they read as
inconsistency**, because the eye cannot resolve 10.5 vs 11 as intent. Collapse
near-duplicates rather than adding steps.

**The fix is NOT to enlarge the app.** The terminal stays as it is. Layer G adds a second,
generous **reading scale** used only by public/content pages — the same split Stripe and
Linear run between their docs and their dashboards. A component that appears in both
(buttons, badges) keeps one size per context, chosen by the frame it sits in, never by a
one-off override.

#### The reading scale — BUILT 2026-08-08 (G2 step 1)

Seven steps, defined once as tokens in `web/app/globals.css` and applied once through
`.reading`. **A page never types a px value**; it asks for an element or a class.

| Token | Size | Use |
|---|---|---|
| `--rd-micro` | 12px | Eyebrows and labels — uppercase, tracked, never a sentence |
| `--rd-small` | 14px | Captions, meta, footnotes |
| `--rd-body` | 17px | Body copy |
| `--rd-lead` | 20px | Lead paragraph and `h3` (separated by weight, not a fourth size) |
| `--rd-h2` | 26px | Section heading |
| `--rd-h1` | 36px | Page title |
| `--rd-display` | 48px | Landing hero only |

Line lengths are tokens too: `--measure-narrow` 440px (auth cards), `--measure-prose`
680px (~68 characters at `--rd-body`), `--measure-wide` 1120px (landing). A page picks
one via `<PageFrame width="narrow|prose|wide">`; the public layout owns the header and
footer so widening a page cannot fork the chrome (11c).

⚠️ **`--rd-micro` is a FLOOR.** Nothing on a reading page goes below 12px, and
`e2e/contrast.spec.ts` fails the build if one does. 8px uppercase is decoration wearing
the costume of information. ❌ **That test used to name `/methodology`, which no longer
exists** — it was folded into the landing as `#how-it-works` (2026-08-13). The floor check
moved to `/terms` and the five-tier legibility check moved to `/`, because those are where
those things now render. **When a page is deleted, its guards do not delete themselves;
they either move to the surface that inherited the job or they quietly stop checking.**

⚠️ **`.reading` lives in `@layer base`.** Unlayered, `.reading a { color }` (0,1,1) beat
Tailwind's `.text-white` (0,1,0) and painted a call-to-action brand-blue on a brand-blue
button — 1.0:1, invisible. Same mechanism as the note above the reset in `globals.css`.
Any new scoped-typography rule goes in the same layer or it will outrank the utilities
that are supposed to override it.

#### `--pub-*` — the signed-out site's own scale (added 2026-08-13)

`/disclaimer`, `/terms` and `/privacy` do **not** use the reading sizes: owner instruction
was that the legal pages match the rest of the public site rather than sit a step above it.
`AuthCard` — login, signup, contact, reset-password, deletion-requested, pricing — reads
the same tokens, so the two families cannot drift apart.

| Token | Size | What it is |
|---|---|---|
| `--pub-title` | 24px | Page title. `AuthCard` h1 from 640px up; the legal masthead, the Learn index and Learn articles always (via `.doc-scale`) |
| `--pub-title-sm` | 22px | `AuthCard`'s phone step-down. The legal masthead does **not** step |
| `--pub-h` | 17px | Legal clause heading (`= --rd-body`) |
| `--pub-body` | 13px | Body text on every public page |
| `--pub-label` | 12px | Labels and meta (`= --rd-micro`, the floor) |

**This is not a third scale.** Every value is a size that was already rendering on a live
public page; the tokens exist so the choice is made in one place instead of being typed
into each component. Heading-over-body on a legal page is 17/13 = **1.31**. (Round 1's
26/17 was 1.53, which is why the clauses read as headlines; 20/13 would have been 1.54.)

⚠️ **Named `--pub-*`, not `--doc-*`.** They were introduced for the legal documents, but a
token called "doc" that the sign-in card reads is precisely the misleading name this repo
keeps getting caught by. If a seventh public surface appears, it reads these too.

⚠️ **`--pub-title-sm` is not tidiness — it is the trap.** `AuthCard` rendered
`text-[22px] sm:text-[24px]`; swapping that for `--pub-title` in one step would have
**grown every form title on a phone by 2px**, invisibly, with nothing watching. Whenever a
hand-typed value is replaced by a token, check whether the value was *responsive* first.

⚠️ **Guarded by measurement, not by inspection.** `e2e/legal-doc.spec.ts` loads
`/contact` and `/terms` in a real browser at 1280 and 375 and fails if their title or body
sizes disagree. Asserting the CSS variable would prove nothing: a typo'd `var(--pub-bdy)`
resolves to nothing and silently inherits, leaving the token correct and the pixels wrong.

⚠️ **Specificity is load-bearing.** `.reading .doc-title` is (0,2,0) and beats
`.reading h1` (0,1,1) *including* the ≤640px block, because media queries add no
specificity. So the mobile step-down does not apply to a legal page and these sizes must
stand alone at 375px. They do: 24/17/13.

#### The landing page has its OWN sizes, in its own file — and that is deliberate

`/` is not a reading page and not a form; it is a **composition**, closer to a chart than
to an article. Its type lives in `web/app/(public)/landing.css`, every rule scoped under
`.lp`, running from 9px on a ruler tick to `clamp(30px, 4.6vw, 50px)` on the hero. It does
**not** read `--rd-*` or `--pub-*`.

The reason is that those two scales exist to make *running text* consistent, and almost
nothing here is running text: axis ticks, ruler labels, table cells, badge captions and a
display headline all answer to the composition around them rather than to a shared step.
Forcing them onto a seven-step scale would either coarsen the drawing or push a fourth set
of tokens into `globals.css` that only one page ever reads.

⚠️ **The bargain is that the scope must actually hold.** Everything is under `.lp`, so
nothing here can reach another page — which `e2e/contrast.spec.ts` checks from the other
direction by measuring `/` as a laid-out page in its own right. And the 12px floor does
**not** apply: this page draws chart furniture, where 9px tick labels are the convention
(§14 lists the equivalent app-side exemptions by name). Body copy on `/` is 15px.

⚠️ **The root font-size is 14px, so `rem` and Tailwind's spacing scale do not agree with
your intuition.** Tailwind `px-5` is `1.25rem` = **17.5px**, not 20. The landing's
full-bleed band is written `margin: -1.75rem -1.25rem -2.5rem` in **rem for exactly this
reason**; typed in px to match the numbers the layout "looked like" it used, the dark band
hung 2.5px proud of the viewport edge and produced a horizontal scrollbar at 375px.

---

## 4. Rating Tier Labels — THE Most Important Spec

The five composite rating tiers display as **neutral, advice-free language**. The colours and score bands stay identical to the original; only the label words change.

| Score Range | Label (use exactly this text) | Colour Token | Semantic |
|---|---|---|---|
| 80–100 | **High Conviction** | `--c-tier-1` (#065F46) | Best-in-class opportunity |
| 65–79 | **Constructive** | `--c-tier-2` (#1E7C1E) | Favourable setup |
| 50–64 | **Neutral** | `--c-tier-3` (#9C5B01) | Mixed signal |
| 35–49 | **Cautious** | `--c-tier-4` (#C73600) | Elevated risk |
| 0–34 | **Bearish** | `--c-tier-5` (#8B1414) | Significant concerns |

⚠️ **Neutral is GOLD again as of 2026-09-02 — `#9C5B01`.** Owner decision, and the
reasoning is about meaning rather than measurement: *"it is not about visibility,
it's about common sense. Traffic lights are typically used to say between good,
neutral and bad… going from green, grey and red doesn't make sense."* The August
verdict below is still arithmetically true and was answering a different question —
that search maximised **separation**, which walks any colour out of its own hue and
returned a near-black brown. Ranked instead by *how gold it is*, under identical
floors, `#9C5B01` clears both (5.37 with white on it, 4.86 as text) where the
original `#D4A017` cleared neither, and sits at L\* 45.0 beside its neighbours' 45.3
so the weight ramp is undisturbed. **The cost, measured and accepted:** to a
red-green colour-blind reader it sits 5.7 from Constructive and 5.3 from Cautious,
where the grey scored 22.0 and 24.6 — a grey wins there precisely because it has no
colour to lose. Not a 1.4.1 failure (every chip carries its score, every badge its
word), and three ways of buying the gap back were measured and all failed. The two
ratchets in `check-tier-palette.mjs` were re-based deliberately; that file carries
the numbers. ⚠️ **Separately: Constructive against Cautious measures 3.9 to a
red-blind reader and always has** — worse than either pair above, invisible to the
guard because it only compares *adjacent* tiers, and untouched by this change.

⚠️ *Historic, and the reason the gold had to be re-argued rather than simply
restored:* **Neutral was a true grey from 2026-08-23**, and it took three attempts to
get there. `#D4A017` measured **2.38:1** under white — illegible for the life of the
product. Darkening it to `#87660F` fixed that one colour and broke the *set*: with
tiers 2, 3 and 4 each darkened to just clear the floor they landed at 5.31 / 5.33 /
5.31, practically one lightness, and adjacent tiers became hard to tell apart —
worse for a colour-blind reader than what it replaced (CLAUDE.md 11t). Gold was then
proven unsalvageable (15,866 candidates searched; the best managed 12.9) and yellow
impossible, because the binding constraint is the colour's use **as text**, not as a
background. **Owner chose a true grey**, which is also what the word means.

### The domains that are NOT a rating — added 2026-09-02

The rating palette was doing **twelve unrelated jobs** (audit 5A-070), and four groups of
tokens held the same value with nothing able to tell a wrong choice from a right one
(5A-057). Retuning *Cautious* for a rating reason also repainted CSV import warnings,
billing notices and short-interest bands. Each domain now has its own names:

| Domain | Tokens | Why it cannot share |
|---|---|---|
| **Rating** (ours) | `--c-tier-1…5` + `-ink`, `-tint`, `-tint-strong` | the product opinion; must move alone |
| **Health** (3 rungs) | `--health-good / -adequate / -at-risk` | ⚠️ deliberate **aliases** of tiers 1/3/5 — see below |
| **Status** | `--status-warning` + `-ink`, `-tint`, `-tint-strong`, `-surface`, `-border` · `--status-danger` + `-ink`, `-tint`, `-tint-strong` · `--status-success` + the same four | forms, CSV import, run progress, billing. ⚠️ **Warning was built in P2 and the other two on 2026-09-05** (5A-102, 5A-134), so for a month every error on the site wore `--c-tier-5` and every *Saved* wore `--c-tier-2` — our Bearish and Constructive **ratings**. Danger and success hold the rating's values **on purpose**: red and green were already right, the defect was that they had no name and so could not stop following a judgement about a stock. Nothing moved on screen. Guarded by `e2e/status-danger.spec.ts` |
| **Analyst** (third party) | `--analyst-positive / -neutral / -negative` | a Yahoo *Sell* must never wear our Bearish colour |
| **Direction** | `--c-up-ink`, `--c-down-ink`, `--c-neutral-ink`, `--c-warn-ink`, `--c-brand-ink` | market movement, not our opinion |
| **Data state** | `--data-missing` | must stay distinct from a *middling* value |
| **Series** | `SERIES_TEAL`, `FIGURE_TEAL`, `FIGURE_NEUTRAL`, `DRAWDOWN`, `PROFIT`, `BENCH_COLOR` (`lib/ink.ts`, `lib/chartTheme.ts`) | ⚠️ **NOT because "chart props cannot read a variable"** — that was this repo’s stated reason until 2026-09-03 and it is wrong for Recharts, where `fill="var(--brand-deep)"` resolves normally (measured). The real reason is **Lightweight Charts paints to a `<canvas>`**, which has no stylesheet behind it. TS constants are kept for Recharts too, because an UNDEFINED `var()` in a `fill` paints **black** rather than failing loudly, while a mistyped identifier is a build error |
| **Gauge** | `--gauge-1…4` | a position ramp, not a verdict |
| **Surface** (elevation) | `--elev-sunken / -low / -mid / -high`, aliased by `--bg-page / -stripe / -hover / -surface / -sidebar / -header` | added 2026-09-03. Three levels are the same white today — deliberately: a sidebar, a header and a card are three elevations this theme paints alike, and naming them apart is what lets a dark theme separate them without touching a component |
| **Zones** (Opportunity Map) | `--zone-good / -priced / -cheap / -worst-rgb`, `--zone-split`, mirrored by `OPPORTUNITY_ZONES` | one hue, three consumers: the paid chart, the landing page’s still of it, and `landing.css`. Stored as an RGB triplet so one value serves both the chart’s alphas and the legend’s heavier ones |
| **Column bands** | `--band-verdict / -price / -growth / -ratios / -health` + `-bg`, `-ink` | the screener’s five subject areas. **Category** colours: green there means *price*, not *good*, which is why they must never borrow from the rating palette |
| **Chart furniture** | `CHART_CHROME`, `CHART_TOOLTIP`, `CANDLE`, `BRAND`, `PROFIT` (`lib/chartTheme.ts`) | Lightweight Charts paints to a `<canvas>`, where there is no stylesheet and `var()` is an unparseable colour. ⚠️ Recharts is the OPPOSITE case — `var()` in a presentation attribute genuinely resolves, measured 2026-09-03; see `lib/ink.ts` |

**A shared value is fine; a shared NAME is the defect.** Several of these start life as the
same colour. That is the point — each can now move without the others, which is also what
makes a dark theme a re-pointing job rather than a rewrite.

⚠️ **Health is the one place aliasing is right**, and it is worth saying because it is the
opposite of every other row. Green/amber/red for good/adequate/at-risk is genuinely the
*same design decision* as the rating ladder's, so two golds that merely matched today would
drift the next time one moved (11c-viii). Pointing at the tier makes that impossible.

⚠️ **`pnpm check:tier-palette` check 6** measures every non-rating token on the ground it
really sits on, and asserts a distance floor between the analyst palette and our verdict
colours. Broken on purpose three ways before it was trusted.

⚠️ **And four more checks were added on 2026-09-03**, each because something had already
slipped past the ones that existed: **check 5** now compares all **ten** tier pairs rather
than the four adjacent ones (the site’s weakest pair, Constructive vs Cautious at 3.9 to a
deuteranope, was not among the four); **check 7** measures each badge ink on the *tint it
actually draws on* rather than a flat ground, which is how a 4.69 passed as clean; **check
8/8b** hold the CSS and TypeScript copies of the zone and canvas palettes in step; and
**check 9** asserts every selector inside the `forced-colors` block names something that
exists — written because the first draft of that block hooked a class that did not, and a
CSS selector matching nothing is completely silent.

### What is never coloured — owner decision, 2026-09-02

**A raw market number is not coloured by our opinion of it.** A fall of −25% was painted
three different ways across the site: green on the landing (deeper = more opportunity), red
on Stock Detail (negative = bad) and blue in the Learn article teaching a reader what a
drawdown *is*. All three shipped. Both conventions are defensible; together they are not,
because nothing tells the reader which one a given colour belongs to.

So Current Drawdown, Cycle Position and both range gauges now make no claim. Colour is
reserved for **our ratings**, **status and warnings**, and **identifying a line on a chart**.
The judgement about a fall is the Valuation score — which is the paid analysis, so
colouring the free number was also quietly publishing the paid one.

⚠️ Both range gauges were the concrete case: `WeekRangeGauge` ran green-at-the-low-end
("cheap is good") and `.target-track` ran red-at-the-low-end ("high is good"), on the same
page, in the same widget shape, with no label on either (5A-060).

⚠️ **Never hand-type one of these.** They were written out 247 times across 26
files before 2026-08-22, and three of them were illegible under white text for the
life of the product. Use `tierColorVar()` / `scoreColor()` where CSS can reach, and
`RATING_TIER_HEX` where it cannot (the `.xlsx` workbook, a Recharts prop, an SVG
attribute). `pnpm check:tier-palette` fails the build on a fresh copy.

⚠️ **… and “hand-type” includes formats the guard cannot read.** It hunts stray
copies **by hex**, so `compositionRamp()` — which held the same five colours as
`r,g,b` strings for the score micro-bar — was invisible to it and sat on the
**pre-2026-08-22** values for a month, painting the bar in the old palette directly
beneath a chip using the new one. Nobody saw it, because the change was a darkening
rather than a hue swap. Found 2026-08-23 (audit F-009) and fixed by **deleting the
copy**, not correcting it: the triplet is now computed from `RATING_TIER_HEX`.
**When you find a second copy of the palette, ask whether you can delete it rather
than update it** — correcting the values leaves the mechanism and resets the clock.

**Forbidden everywhere in our scoring outputs:** Buy, Sell, Strong Buy, Hold, Avoid, Recommend, Outperform, Underperform, Overweight, Underweight.

**Allowed verbatim from yfinance for the Analyst Consensus field only:** "Strong Buy / Buy / Hold / Underperform / Sell" — these are reported as third-party data, with an "Analyst consensus from Yahoo Finance" attribution underneath.

**The attribution is visible and unconditional — never colour or a tooltip alone.** The analyst chip in `BadgeRow` renders a literal `Analysts:` prefix in every state. It once appeared only when our own badges were absent, on the reasoning that our label already framed the chip; that is backwards. In a row reading "Neutral · Stretched · **Buy**", the third chip looks like the third thing *we* concluded — the one reading rule 2 exists to prevent. A `title` attribute doesn't rescue it either: tooltips don't exist on touch. Six characters of prefix, no ambiguity.

### Valuation Zone Labels (a separate dimension)

The Major Cycle valuation_zone is also re-labelled:

| Old | New |
|---|---|
| STRONG BUY | DEEP VALUE |
| BUY | VALUE |
| WATCH | FAIR |
| HOLD | STRETCHED |

**Two distinct readings on the Results tab.** The `valuation_zone` (Deep Value →
Stretched) is derived purely from cycle position (current drawdown vs the stock's
typical pullback). The **Valuation** column does NOT use those words — it shows the
health-gated 0–100 `valuation_score` with its own ladder of labels, coloured by the
score tier (one colour per label, so a label never shows two colours):

| Score | Valuation label | Tier colour |
|---|---|---|
| 80–100 | Compelling | `--c-tier-1` |
| 65–79 | Attractive | `--c-tier-2` |
| 50–64 | Reasonable | `--c-tier-3` |
| 35–49 | Elevated | `--c-tier-4` |
| 0–34 | Expensive | `--c-tier-5` |

(Tokens rather than hexes, deliberately: this ladder IS the rating ladder, and
writing the values here a second time is how the two would come to disagree.)

The **Cycle Position** column shows just the 0–100 reading (gauge + number). ⚠️ **It is
no longer COLOURED.** It was tinted by a `cyclePositionColor()` helper until 2026-09-02,
when the owner ruled that a raw market reading never carries our colour — a cycle
position is a fact about where a price sits, not a verdict on it. The helper was
**deleted** rather than left unused, so nothing can quietly start calling it again; the
marker is `--brand-mid` and a missing value is `--data-missing` (audit 5A-060/5A-062). The zone words are *not* rendered in that cell — they're
described in its tooltip (75+ Deep Value · 50+ Value · 25+ Fair · below Stretched, as
a rough guide) and remain available as a hidden filter / CSV field ("Cycle Position
Zone"). A deeply-fallen but weak company therefore reads a low Valuation
("Elevated"/"Expensive") despite a high Cycle Position — the value-trap signal,
surfaced honestly. (The stock-detail page is unchanged: it still shows the zone badge
via `ZONE_TIER`/`ZONE_DISPLAY` and is the only place the zone words (Deep pullback…Near high since 2026-10-03)
appear with their zone-tier colour.)

The **Health** column has only THREE labels (Healthy ≥80 · Adequate ≥60 · At Risk
below 60), so it is coloured by `healthColor` — **one colour per tier**, via its own
domain tokens `--health-good` / `--health-adequate` / `--health-at-risk`, applied to
BOTH the number badge and the label. It deliberately does NOT use the 5-tier
`scoreColor` ladder (which would paint "Adequate" and "At Risk" rows several different
shades for the same word).

⚠️ **Those three tokens are deliberate ALIASES of `--c-tier-1/3/5`**, and that is the
only place in the token layer where aliasing is the right answer rather than the bug.
Green/amber/red for good/adequate/at-risk is genuinely the *same design decision* as the
rating ladder's, so two colours that merely happened to match would drift the next time
one moved — and two slightly different golds on one screen is precisely the defect
nobody spots (CLAUDE.md 11c-viii). Everything else that used to borrow a rating token
was given its own literal instead, for the opposite reason. **Adequate was grey until
2026-09-02** and is gold on owner instruction, having been shown it grey; it carries
white numerals on the chip (5.37) and appears as `.score-tag` text on the page (4.86).
Valuation keeps the 5-tier ladder above because it genuinely has five labels.

---

## 5. Chart Colour Standards

Every chart MUST follow these. Hard rule.

| Direction / Meaning | Fill | Border | As TEXT |
|---|---|---|---|
| Positive / up / profit / good | `#228B22` | `#006400` | `--c-up-ink` |
| Negative / down / drawdown / bad | `#B22222` | `#8B0000` | `#B22222` (already 6.68) |
| Neutral / mixed / average | `#D4A017` | — | `--c-neutral-ink` |
| Neutral / informational | `#1E5CB3` | `#1A3A6E` | `#1E5CB3` |
| Highlight / cursor / focus | `#2E7DE8` | `#1A3A6E` | `--c-brand-ink` |
| Grid lines | `#E2E8F0` (10% alpha for major, 5% for minor) | — | — |
| Axis labels | `#626B77` (`CHART_INK`) | — | — |

⚠️ **The fills and borders are unchanged and must stay that way** — green-for-up is
the convention every trading tool follows. The fourth column exists because the
same colours were also painting *words*: 57 of them on one stock page, worst 2.11:1
(the "Key Risks" heading, Current Drawdown, the analyst consensus figure, every
beat/miss and dividend streak). Import `INK` from `lib/ink.ts`; do not hand-type
either column.

⚠️ **ONE EXCEPTION, and it is a Recharts fact rather than a choice: a legend entry
is painted in its series' own colour**, so for a series the fill and the words are
one value and cannot diverge. Two series therefore carry their ink value rather
than their fill value — the ASX 200 line in Relative Performance (its gold measured
2.38, failing even the 3.0 a plain graphic owes) and the Cash & Equivalents bar in
Balance Sheet. Where you add a legended series, check the label, not just the mark.

### Candlestick colours (Lightweight Charts config)

```ts
{
  upColor: '#228B22',
  downColor: '#B22222',
  borderUpColor: '#006400',
  borderDownColor: '#8B0000',
  wickUpColor: '#006400',
  wickDownColor: '#8B0000',
}
```

### 50/200 DMA line colours

- 50 DMA: `#2E7DE8` (brand-bright), 1.5px solid
- 200 DMA: `#1A3A6E` (brand-deep), 1.5px dashed (`[6, 4]` dash pattern)

---

## 6. Spacing Scale

Tailwind defaults work but the reference uses these specific values for cards and content stacks:

| Token | Value | Use |
|---|---|---|
| `--space-stack-tight` | 8px | Header strip elements |
| `--space-stack-snug` | 14px | Paired/related cards |
| `--space-stack-base` | 18px | Distinct sections |
| Card padding (default) | 14–18px | Card body interior |
| Card padding (`--bleed`) | 0 | Full-width tables inside cards |
| Page outer padding | 20–24px | Main content area |
| Sidebar width | 220px | Fixed |
| Header height | 58px | Fixed |

---

## 7. Border Radius

| Token | Value | Use |
|---|---|---|
| `--radius` | 10px | Cards, modals, large surfaces |
| `--radius-sm` | 6px | Pills, buttons, badges, inputs |

---

## 8. Shadows

```css
--shadow-sm:   0 1px 3px rgba(0,0,0,.06), 0 1px 2px rgba(0,0,0,.04);
--shadow-md:   0 4px 12px rgba(0,0,0,.08), 0 2px 4px rgba(0,0,0,.04);
--shadow-lift: 0 10px 30px rgba(15,25,35,.08), 0 3px 10px rgba(15,25,35,.05);  /* Layer G */
--shadow-lg:   0 10px 30px rgba(0,0,0,.10), 0 4px 8px rgba(0,0,0,.06);
```

- `sm`: default for cards in a stack, sidebar
- `md`: hover state on cards, dropdowns
- **`lift`**: a card **floating alone on the page ground** — the sign-in card, the
  pricing card, the 404. Added in Layer G because there were three roles and only
  two names: this step had been hand-typed as a 60px ambient blur in four separate
  files (`AuthCard`, `LegalDoc`, `PricingPlans`, `/methodology`), which is why
  signing in read as a different product from the terminal you were signing into.
  Navy-tinted rather than neutral black, because it falls on `--bg-page`, which is
  blue-grey.
- `lg`: modals, popovers, tooltips
- **`marker` / `marker-sm`**: a small round marker raised off the track it slides along —
  the analyst consensus dot (18px) and the 52-week position dot (9px). ⚠️ **TWO tokens,
  and that is the point.** They are `0 2px 6px` and `0 1px 3px`; collapsing them into one
  would have doubled the blur under the smaller marker on a Stock Detail card. A shared
  *name* is the defect a palette needs fixing; a shared *value* is not something to
  manufacture.
- **`segment`**: the selected segment of a segmented control lifting off its own track.
  Deliberately not `sm` — it sits on `--bg-stripe` rather than the page, and at 6% it
  disappears.
- **`--marker-ring`** (not a shadow, but it rides in the same declaration): the 1px ring
  holding a marker off a coloured track. `--brand-deep` at 20%.
- **`--track-tick`**: a hairline drawn ON a track — a bear/bull boundary. Ink over a
  filled bar, so it must read on that bar’s lightest and darkest stops alike.

⚠️ **A shadow is a colour too** (audit 5A-083). Every hard-typed `rgba(0,0,0,…)` is a place
a dark theme has to be edited by hand, because a black shadow on a dark surface is
invisible. The five that were left — the finding said fifteen; re-measuring found five,
because the P2 gauge work had already removed the rest — became the tokens above on
2026-09-03.

⚠️ A long-form DOCUMENT takes `--shadow-sm`, not `--shadow-lift`, even though it
also sits alone on the page: `/terms` is the page rather than an object on it, and
a heavy ambient blur under 2,000 words looks like it is about to slide off.

❌ **This rule was written down and the code did something else** — `LegalDoc`
carried **no shadow at all**, with a comment arguing that `--shadow-sm` "still
reads as" a floating object. So the auth card floated and the document was
perfectly flat, and one click between them read as two products rather than two
weights of one. Corrected 2026-08-15 on the owner's instruction, after the gap
was found by measuring both cards side by side rather than by reading either.
The original concern was reasonable and turned out not to apply: `--shadow-sm` is
1–3px, and at the document's real height (1,502px on `/terms`) the bottom edge
reads as resting, not sliding. **Note the shape — a doc and its code disagreeing,
with the doc right and no test in between.** Both card families' padding and
radius are now compared to each other in `e2e/public-chrome.spec.ts`; the shadows
are deliberately *not* compared, because differing is the point.

---

## 8b. Windows High Contrast (`forced-colors`) — added 2026-09-03

The site had **zero** `forced-colors` rules until this date (audit 5A-082).

In that mode the operating system throws away every author colour and substitutes its own
small system palette: `color`, `background-color`, `border-color`, `fill` and `stroke` are
all replaced, and `box-shadow` is **dropped entirely**. That is the right default for body
copy — it is what the reader asked their OS for — and destructive for two things here.

| What | Rule | Why |
|---|---|---|
| Charts, gauges, the Opportunity Map | `forced-color-adjust: none` | the colour **is** the data. Four benchmark lines forced to one system colour is not a high-contrast chart, it is an unreadable one |
| Tinted chips — tier badges, Smart Money pills, metric tags, score chips | `border: 1px solid currentColor` | the wash is erased, and a chip with no wash and no border stops looking like a chip: it becomes a loose word in a table. Each carries its own text, so nothing is *lost* — the grouping is |
| Cards | `border: 1px solid currentColor` | `box-shadow` is dropped, so a floating card and the page ground become one plane |
| Focus ring | `outline: 2px solid Highlight` | `Highlight` is the system colour meaning “this is selected”. Without it the ring inherits a forced text colour and stops being distinguishable from a border |

⚠️ **Relative Performance carries a distinct DASH per series as well as a hue** (5A-089/090).
That is why the dash exists: even where a chart *did* collapse to one colour, the reader
still has a second channel, which is what WCAG 1.4.1 actually asks for.

⚠️ **Anything else needing the opt-out should carry `data-keep-colors`, not have a class
invented for it.** The first draft of this block hooked `.wk-track` for the 52-week gauge —
a class that does not exist, because that gauge is Tailwind utilities and an inline
gradient. **A CSS selector matching nothing is completely silent:** the stylesheet stays
valid, the build stays green, and the one element that most needed protecting is the one
that does not get it. `check:tier-palette` check 9 now fails on a selector nothing uses.

⚠️ **What is NOT verified.** There is no Windows High Contrast toggle on the development
machine, so these rules are written from the specification and checked only as far as *“they
parse, they apply, and they aim at elements that exist”* — read back off a running browser,
not off the source. **Seeing this on a real Windows machine in High Contrast is an owner
check**, and it belongs before launch rather than after.

---

## 9. Component Vocabulary

These are the canonical components. Use them. Don't invent new variants without owner sign-off.

### Card

White surface, subtle border, slight shadow. Standard wrapper for any data section.

```
.card {
  background: var(--bg-surface);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  box-shadow: var(--shadow-sm);
  overflow: hidden;
}
.card-header {
  padding: 12px 18px;
  border-bottom: 1px solid var(--border);
  display: flex; justify-content: space-between; align-items: center;
}
.card-title {
  font: 600 13px Sora; color: var(--text-primary);
}
.card-body { padding: 14px 18px; }
```

#### `.card-note` — the second line in a card header (added 2026-08-15)

A provenance or scope line sitting beside `.card-title`: *"Medium preset · as at 13 Aug"*.

```
.card-note {
  font-size: var(--rd-micro);      /* 12px — the floor */
  color: var(--text-secondary);    /* NOT --text-muted, which is 2.69:1 */
  font-weight: 400;
  text-transform: none;            /* it is a sentence, not a label */
  letter-spacing: normal;
}
```

⚠️ **This class was USED before it was DEFINED, and nothing anywhere went red.** The
landing page's markup asked for `.card-note` on every provenance line while `globals.css`
had no such rule, so each one inherited its parent's 15px full-strength ink and read as a
second title rather than a footnote. **An undefined class is not an error in CSS — it is
silence**, and it renders as a perfectly plausible page. There is no console warning, no
build failure and no visual "gap" to notice; the type is simply wrong. It was found by
diffing *computed* styles against the design-system artifact, not by reading either file.
`text-transform` and `letter-spacing` are reset explicitly for the same reason: the class
sits inside a header whose sibling is uppercase and tracked.

### Stat Pill

Small inline chip showing label + value, used in stat rows.

```
.stat-pill {
  background: var(--bg-stripe);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px 14px;
  text-align: center;
}
.stat-pill-label {
  font: 600 9px Sora; letter-spacing: 0.8px; text-transform: uppercase; color: var(--text-muted);
}
.stat-pill-val {
  font: 600 15px JetBrains Mono; color: var(--text-primary);
}
```

### Tier Badge / Pill

The headline rating badge. Coloured by tier.

```
.tier-badge {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 4px 10px; border-radius: 999px;
  font: 600 11px Sora; letter-spacing: 0.3px;
}
.tier-badge--tier-1 { background: rgba(0,100,0,0.12); color: var(--c-tier-1); }
.tier-badge--tier-2 { background: var(--tint-tier-2-strong); color: var(--c-tier-2-ink); }
.tier-badge--tier-3 { background: var(--tint-tier-3-strong); color: var(--c-tier-3-ink); }
.tier-badge--tier-4 { background: rgba(255,69,0,0.10); color: #B23A00; }
.tier-badge--tier-5 { background: var(--tint-tier-5-strong); color: var(--c-tier-5-ink); }
```

### Tooltip

**Canonical primitive: `InfoTip` (`web/components/ui/InfoTip.tsx`).** A visible **ⓘ** affordance (Lucide `Info`) that reveals a plain-English explanation. Use it for any jargon, score, or section a beginner might not recognise.

- Opens on **hover (desktop), tap (mobile/touch), and keyboard focus** — native `title=` never fires on touch, so it is not acceptable for beginner-facing jargon (design-system §10 requires tap-to-reveal on mobile).
- The bubble is **portalled to `<body>` with `position: fixed`**, so it is never clipped by a card / `chart-canvas-wrap` / scrollable table `overflow`, and it **clamps to the viewport** (flips above the trigger when low on space).
- Accessible: `role="tooltip"`, `aria-label` / `aria-expanded`, `:focus-visible` ring. Closes on Escape / outside-pointerdown / scroll / resize.
- Type spec per §3: title 600 / body 400, 11px Sora, `shadow-lg`. Styles live in the `.info-tip-*` block in `globals.css`.

```tsx
<InfoTip title="Typical Drawdown">
  The average dip this stock has fallen through in its past cycles…
</InfoTip>
```

Pass a short bold `title` plus the explanation as `children`. Safe to render inside Server Components (children are plain strings — no event-handler props cross the RSC boundary).

> The reference HTML's vanilla-JS `data-tip="TITLE|body"` / `has-tip` pattern does **nothing** in React — it is superseded by `InfoTip`. Plain native `title=` is still fine for low-stakes, desktop-only affordances (e.g. chart toggle buttons).

### Table (zebra striping)

**Canonical mechanism: CSS-automatic `tbody tr:nth-child(even) { background: var(--bg-stripe); }`** (+ a `:nth-child(even):hover { background: var(--bg-hover); }` variant), scoped per table class. This is what `.km-table` (Key Metrics) and `.ownership-table` (Top Institutional Holders) use, so all data tables stripe identically with the same `--bg-stripe` (#F8FAFC) shade.

> **Deprecated:** the reference HTML's `.stripe` class (manually tagging odd rows + a global `tbody tr.stripe` rule) was **not** ported to the Next app. Do **not** add a `stripe` className in components — it has no CSS rule and renders unshaded. Use `:nth-child(even)` on the table's own class instead.

### Smart Money chart (event-marker chart)

The Smart Money Activity chart is the one **non-candlestick chart built on Lightweight Charts** instead of Recharts — a deliberate exception to decision #2, chosen for native pan/zoom + a reliable crosshair tooltip. Don't migrate it back to Recharts.

- Price = an LWC **area series**; insider/analyst events = LWC **markers** (`series.setMarkers`): ▲ buy (belowBar, `#006400`), ▼ sell (aboveBar, `#B22222`), ● award/gift/other (inBar, dot colour), ▮ analyst (square, grade colour). Default range **1Y**; 1Y/3Y/All presets via `.range-btn`.
- **Two-tier event view** (a tooltip can't be scrolled, and dense days overflow):
  - **Hover = quick preview** (`.smart-chart-tip`) — created imperatively on `<body>` (`position: fixed`) so the chart edge never clips it; capped at 4 events + a "+N more — click to see all" line. *(It is created with `document.createElement`, NOT a `typeof document` portal — that branch differs server vs client and throws a hydration mismatch.)*
  - **Click / tap a day = pinned panel** (`.smart-day-panel`) — portalled, viewport-clamped, `max-height: 50vh; overflow-y: auto`, lists *every* event that day with a close button. Gated on a `dayPanel` state (null until a click), so it renders nothing at hydration. Closes on Esc / outside-click / page-scroll / resize.

### Scorecard radar (`SnowflakeRadar`)

The Stock Scorecard plots the five Financial-Health pillars (Recharts `RadarChart`) plus a right-hand bar list. Conventions (S9):

- **Pillar colours are score-based, by the rating tiers** — this **deliberately deviates from the reference**, which used fixed per-axis identity colours (so "Shareholder" rendered red even at 100, falsely reading as "bad"). Each bar fill, score number, and radar vertex dot is coloured by `tierColor(score)`, i.e. by `--c-tier-1` … `--c-tier-5` at the 80/65/50/35 bands. (This line named the five hexes until 2026-08-22 and every one of them was stale within hours of the palette change — the tokens are the only safe way to write it down.) Colour now *means* "strong → weak". The connecting polygon stroke/fill stays brand blue (`#1E5CB3` / `rgba(30,92,179,.15)`) as the neutral "shape".
- **Full 0–100 radius scale** (a maxed pillar reaches the outer grid ring). The **angle-axis labels sit in the margin *outside* the grid ring** — the custom `AngleAxisTick` anchors each label *outward* (right→`start`, left→`end`, top/bottom→`middle`) with a small radial nudge. `outerRadius` is ~52% and the radar column is widened (`.radar-grid` `340px 1fr`) so the long names ("Balance Sheet", "Shareholder") clear without clipping.
- **A11y:** the chart wrapper carries `role="img"` + a dynamic `aria-label` summarising the plotted pillars (reflects only the real pillars, so a withheld-pillar stock reads fewer).
- **Weighting is explained, not shown per-bar:** the Health Score is the *weighted* mean (Profitability 30 / Balance Sheet 25 / Growth 20 / Cash Flow 15 / Shareholder 10); the weights live in the card-title `InfoTip` only (a per-bar weight column was tried and removed as too busy). Subtitle is just `Health Score N/100`.
- **Insufficient-data state:** pillars with no data are omitted (not a 0-spike); `< 3` pillars → the radar shows "Not enough fundamental data" and FH is withheld (see methodology-audit P3).

### Numeric display — sanity caps & distress flags

Real yfinance values can be absurd (a near-zero denominator gives P/E 3,500×, ROE 8,457%, operating margin −546,607%, payout 18,210%). **Never render the raw figure as a confident headline.** The pattern (S8/S9):

- **`MetricDef.cap`** (Key Metrics, defined ONCE in `lib/keyMetrics.ts` since H6a): a per-metric cap. Beyond `±cap` the cell shows `>+cap` / `<−cap`, and the **true value goes in the hover tooltip** ("Actual … — capped for display"). The same number excludes outliers from the peer median — it used to be a second hand-kept list in `medians.server.ts`. Caps: Trailing/Forward P/E 150x · EV/EBITDA 150x · Price/Book 100x · Price/Sales 50x · EV/Revenue 50x · PEG 25 · FCF Yield 100% · EBITDA/Op/Net/FCF Margin 300% · ROE/ROA 300% · Revenue/Earnings Growth 300% · D/E 25 · Current/Quick Ratio 25 · Payout Ratio 300% (`PAYOUT_DISPLAY_CAP`, shared with Dividend History) · Share Count Change 100%. Beta, Short % of Float and Days to Cover need none (no explosive tail, measured).
- **Median hygiene:** the same bounds are mirrored in `medians.server.ts` `OUTLIER_BOUND` so capped outliers don't skew the peer median (bump the cache key when you change them).
- **Peer comparison columns:** Key Metrics shows three relative columns — **vs Industry**, **vs Sector**, **vs Market** — ordered most-specific → broadest (industry ⊂ sector ⊂ market). Each cell is coloured green/red/grey by whether the stock beats / trails / matches that peer group's median — **except the three Risk rows** (Beta, Short % of Float, Days to Cover), whose `higherBetter` is `null`: their gap is drawn in plain ink (`.km-cmp--neutral`) with no stronger/weaker claim, because a more volatile or more shorted share is not better or worse. **25 rows in six groups since H6a** (Valuation 8, Profitability 7, Growth 2, Balance Sheet 3, Shareholder 2, Risk 3); a row with no value is omitted, so an ASX stock's Risk group is Beta alone. `medians.server.ts` (`fetchMetricMedians`, cache key `metric-medians-v6` — **bump it whenever a row is added**, or the new row reads "—" for up to a day) groups the whole universe by industry, sector, and market in one daily-cached scan. **Industry peer floor:** industries are small (~126 across 719 stocks), so a group needs **≥ 5 stocks** (`INDUSTRY_PEER_FLOOR`) before its median is trusted; below that the industry is omitted and the cell falls back to "—" rather than showing a one- or two-peer median.
- **Distress flag (not a cap):** where a high number is *bad* (a trailing dividend yield > 20% almost always means a collapsed price / imminent cut), show the **real** value but recolour it amber (`INK.neutral`, not reassuring green) + a ⚠ + a caution tooltip — capping it would read as "good".
- **`fmtCapped(value, cap, decimals)`** (`web/lib/format.ts`) is the shared helper for **prose** numbers — the same cap pattern for values interpolated into sentences rather than table cells. Used by the Thesis narrative (`VerdictCard` `bestStrength`/`topRisk`, `ThesisInsights` `buildAttractive`/`buildRisks`): ROE/margins/growth 300, FCF Yield 100, D/E & PEG 25. Beyond the cap it renders ">cap" inline (e.g. "an exceptional >300% return on equity").
- These are **display-only**: the cycle math and FH pillars already clamp their inputs, so ratings are untouched.

### Thesis narrative — quality-gated cheapness

The "Why Attractive" card (`ThesisInsights.buildAttractive`) must **not** list a deep dip as an attraction when the business is weak. Its *"trading at or below its historical average dip — historically attractive entry zone"* bullet is gated: **dropped when Financial Health is weak (`< 50`) or withheld (`null`)**. This mirrors the S3 valuation quality-gate (a value trap is cheap because the business is deteriorating, not because the market is wrong — see methodology-audit P1) and keeps the narrative consistent with the Verdict, which already calls such names "financial health is stressed". The raw cycle-position label (`DEEP VALUE`/Verdict sentence 1) is left as-is — it honestly states *where the price is*; the Verdict's financial-health + primary-risk sentences supply the counterweight.

### Statement engine — no contradictions (Thesis cards + Verdict)

"Why Attractive" / "Key Risks" (`ThesisInsights`) and the Verdict's three sentences (`VerdictCard` `sentence1`/`bestStrength`/`topRisk`) generate copy from threshold rules over the same cycle + fundamentals. **The two surfaces must never assert opposite things about one metric for one ticker.** Two rules guarantee this:

1. **Disjoint thresholds per metric.** The Attractive trigger and the Risk trigger for a metric must not overlap, and no fallback may bridge them. Current bands: revenue growth — *accelerating* `≥ 15` (Attractive) · *modest* `[0, 15)` (Risk) · *declining* `< 0` (Risk); D/E — fortress `< 0.5` vs elevated `≥ 1.5`; PEG — cheap `(0, 1.5)` vs stretched `> 3`; net margin — *strength* `≥ 10` (`bestStrength`) vs *thin* `< 5` (Risk); pullback events — `≥ 10` vs `< 8`. Cycle position: the "attractive entry zone" bullet requires `typicalDrawdown ≤ −5 && dd ≤ typicalDrawdown` (⇒ `dd ≤ −5`), so it is disjoint from the "near highs" risk (`dd > −5`).
2. **Fallbacks never assert a metric claim.** A fallback must be either *gated* to the range that makes it true, or a *tautological cycle caveat* that can't be wrong. The "Why Attractive" empty-state shows a factual cycle line ("Down X% from its N-day peak…"); the "Key Risks" empty-state shows the single caveat *"Cycle patterns are historical and may not repeat…"*; `topRisk`'s final fallback is *"the chief risk is the historical cycle pattern not repeating…"*. None is tagged Strong/Severe.

When you add or retune a rule, re-check the disjointness table and run the universe sweep (see `layer-c-audit.md` verification). FCF-yield-strong + thin-net-margin is an allowed *tension* (different quantities), not a contradiction.

### Verdict entry-zone band

The Verdict's three band tiles derive from the cycle stats + a back-solved peak (`peak = currentClose / (1 + currentDrawdown/100)`; `priceAt(dd) = peak·(1 + dd/100)`):

- **Entry Zone** = `priceAt(typicalDrawdown)` (top) → `priceAt(typicalDrawdown + 0.85·(lowerBound − typicalDrawdown))` (bottom) — i.e. from the typical-dip price down **85% of the distance** toward the worst-case low (not the full range).
- **Reload Level** = `priceAt(lowerBound)` (the worst historical drawdown — sits distinctly below the band).
- **Invalidation** = `reload × 0.95` (5% below reload).

### Price formatting (per-share $)

Use the shared helpers in `web/lib/format.ts` — **never** hand-roll `Intl`/`currencySymbol` in a component (that drifted into `C$` vs `CA$` and hardcoded `$`):

- **`fmtPrice(n, currency)`** — **uniform 2 dp for every price ≥ $1** (`$306.31`, `$120.00`, `$45.30`, `$1.50`); below $1 it adds decimals so a small price is never "$0" (`$0.135` · `$0.0135`). Used for **all per-share prices** — current quote, analyst targets, Verdict band levels, DMAs, 52W low/high. **One signature, no options.** *(This deliberately replaced an earlier magnitude-aware rule that used 0 dp ≥ $100 — it mixed precision within a group, e.g. a `$95.20` target next to a `$120` target. Uniform 2 dp is the finance-standard and never mixes. "Whole-dollar ≥ $1" was also rejected: it rounds low-priced stocks coarsely, e.g. a $4.30 DMA → "$4".)*
- **`fmtPerShare(n, currency)`** — always 2 dp, currency-aware. For **EPS / DPS** (conventionally 2 dp regardless of size).
- **`fmtCompact(value, currency?)`** — adaptive **K/M/B/T** for large **quantities** (market cap, balance-sheet/revenue totals, share counts). The mantissa is always ≥ 1, so a real small value **never collapses to "0.0M"/"0B"** (the bug: a small-cap's cash forced into billions → "$0B"). Pass `currency` for money; **omit it for counts** like shares. **Never** force a fixed unit (`/1e9 …'B'`) or pre-divide chart data by `1e9` — plot raw values and let the formatter drive the axis so the scale adapts to the company (M for small caps, B for large). Use this for **off-axis** spots (stat strips, tables, tooltips, Browse).
- **`makeCompactAxisFormatter(axisMax, currency?)`** — the **chart-axis** variant: same unit + same decimals on EVERY tick (per-value `fmtCompact` would mix "70.0M" beside "140M" on one axis, which looks wrong). 0 dp when the axis ticks are whole, a uniform 1 dp only when fractional. `axisMax` = the largest |value| *currently plotted* (react to legend toggles; account for stacked series). dp is decided from a **nice-rounded** step (recharts nices the top tick, so a raw `dataMax/4` is unreliable).
- **Never** hand-roll `Intl`/`currencySymbol`/hardcoded `$` in a component (that drifted into `C$` vs `CA$` and `$1.71` for AUD) — always use these helpers.

### Ticker display (no raw storage suffix)

Never show the raw `.AX`/`.TO` storage suffix to users. We label by **country**
(US / AU / CA), not exchange (ASX/TSX) — the Browse market filter, per-stock
badges, the detail tab title, and the Key Metrics "vs" column all read the same.
Helpers in `web/lib/ticker.ts`:
- **`tickerDisplay(stored)`** → `"SYMBOL · COUNTRY"` (`BHP.AX` → "BHP · AU", `SHOP.TO` → "SHOP · CA", `AAPL` → "AAPL · US"). Used for the **page `<title>`/metadata**.
- **`tickerToUrlParts(stored).symbol`** → the **bare symbol** ("BHP"). Used for **chart labels** (Price Chart heading, Relative-Performance legend) — cleaner there, and the country is already shown in the header.
- **`marketLabel(market)`** is the **single source of truth** for the country code — the StockHeader, Browse list, Run search, and MetricsTable "vs Market" column all call it (no per-component badge maps), so AU/CA can't drift.
- Country map is locked: `{ us: 'US', au: 'AU', ca: 'CA' }`.
- **Index proper-nouns stay** — the Run baskets ("ASX 200", "S&P/TSX 60") and the Relative-Performance benchmark legend ("ASX 200", "S&P/TSX") name a *specific index*, not a country, so they keep their familiar names.

### Stock Detail tabs (simplify plan, Stage 5)

`components/stocks/StockTabs.tsx` replaced the sticky scroll-spy sub-nav on 12 Dec 2026. The page
is four tabs — **Thesis, Cycle, Fundamentals, Sentiment** (`STOCK_TABS` in `lib/stockSections.ts`)
— under the name, price and the four key figures, in a strip pinned under the header. The pressed
tab is the brand blue with a white dot, as the sub-nav's pill was.
- **One address per tab** (`#cycle`), and every old `#sec-*` anchor opens its tab, so links
  written before the tabs still land. Switching tab after scrolling past the strip returns the
  reader to the top of the new tab.
- **A closed panel is not `display: none`.** It stays in the page at its real width, zero tall,
  `visibility: hidden` and `inert`: a chart measured inside `display: none` is 0 wide, which
  made the price chart fit its 1Y range to nothing and show 45 years when its tab opened.
- **A date chart re-applies its range when its tab opens and when its width changes**
  (`onStockTabShown` in `lib/chartSync.ts`). A resize while the Cycle tab was shut left AE.V's
  1Y price chart on 2021–2022, and a wider window showed years more while 1Y stayed pressed.
  Guarded by `e2e/stock-tabs.spec.ts`, which reads the chart's `data-visible-from`.
- **Beside the tabs from 768px:** Methodology and Download Report (on a tablet, "Report" and a
  Methodology icon). **On a phone** both live behind ⋯ in the top bar, and once the price has
  scrolled away the bar carries the ticker, price and day's change (`#header-stock-slot`,
  `#header-page-actions` in `Header.tsx`).
- **Folds are CSS scoped to `.stock-tab-panel`** (`components/stocks/Fold.tsx`,
  `KeyMetricsGroup.tsx`): Company Overview's three lines and Read more, a phone list's five rows
  and "Show all 10", Key Metrics' category groups (Valuation open on a phone). Without
  JavaScript and when printed, every panel shows and nothing is folded.
- **The downloaded report looks and behaves like the page** (owner, 12 Dec 2026): the same
  name, price and key figures, the same four tabs (`StockTabPanels`, shared by both), the same
  folds and the same page background. It adds a masthead band (what the file is, the horizon,
  when it was made, Methodology) and leaves out Download and every lock. Its stylesheet is
  compiled from `globals.css` and the page's `stock-page.css` (`report-bundle/report.css`).

### Stocks (simplify plan, Stage 6)

- **Search first**, then the market chips (All, US, AU, CA — a full-width row of four below
  1024px). Sort, Sector, Industry and the cycle horizon sit beside the search from 1024px
  (`STOCKS_FILTERS_INLINE_MIN_PX`, `lib/shell.ts`) and in one **Sort & filter** pop-up below it:
  a sheet on a phone, centred on a tablet, built from the Results filter pieces (`rf-*`). Its
  button carries a count of what is applied; its foot is Reset + "Show N stocks". Crossing
  1024px with it open closes it.
- **Custom horizon:** the three Screener labels, each beside its box; one right-aligned row
  under the chips from 1024px, rows in the pop-up below it. An invalid value is said on the
  page below 1024px too, with "Fix it" back to the pop-up — stocks open on Medium until then.
- **Request a Ticker lives in the search** (`components/stocks/RequestInSearch.tsx`): a search
  that finds nothing we cover shows "Not covered yet" (every listed match, each with Request
  or its queue status) and "Recent requests" (everyone's, six then "Show all"). A search that
  found some stocks offers the same card under the list ("Not the stock you were after?").
  `/request` redirects here, carrying `?q=`; "Not in our coverage yet" opens it already
  searching for the ticker. Requesting is one helper for Stocks and Results
  (`lib/useTickerRequest.ts` + `RequestNotice`): success green, failure red with the server's
  own words.
- The "New here?" card is gone (first-time help belongs to onboarding). The list itself —
  120 rows, Show more / Show all, the address-bar state — is unchanged.
- Styles: `app/(app)/stocks/stocks.css` (a route stylesheet; only this page draws them).

### Brand logo

The logo is `reference/logo.png` (navy rounded-square "M" mark) — see CLAUDE.md decision #27. Render in-app with **`next/image`** from `/logo.png` (never `<img>` — `@next/next/no-img-element` breaks the zero-warning gate). It appears in the Sidebar, the public/auth layout, and the OnboardingModal. The served copies are cropped tight to the icon so it fills its container (no transparent margin); the favicon is `web/app/icon.png` + `favicon.ico`.

### Range Buttons

For chart timeframe selectors (1Y / 3Y / Max).

```
.range-btn {
  padding: 4px 10px; border-radius: var(--radius-sm);
  border: 1px solid var(--border); background: transparent;
  font: 500 11px JetBrains Mono; color: var(--text-muted);
  cursor: pointer; transition: all 0.15s;
}
.range-btn:hover { border-color: var(--brand-mid); color: var(--brand-mid); }
.range-btn.active {
  background: var(--brand-mid); border-color: var(--brand-mid); color: white;
}
```

### Filter dropdowns — native `<select>`, styled (C-R8)

Plain value-filters (Results' Tier / Min-Rating; Browse's Sector / Industry) are **native
`<select>` elements**, not custom JS comboboxes. Native selects give arrow-key navigation,
type-to-jump, and the OS wheel-picker on mobile **for free**, can't desync, and are the most
accessible option. **Do not rebuild a plain filter as a `role=listbox` widget** — the only
custom dropdowns in the app are special-purpose (the live-search **combobox** `TickerSearchAdd`,
which hits a search API as you type, and the **action menu** `ExportMenu` with rich multi-line
items). Both `.filter-select` (Results) and `.browse-select` (Browse) are visually consistent;
`.browse-select` additionally sets `appearance:none` + a brand-mid (`#1E5CB3`) chevron data-URI
for a consistent caret across browsers. Each select carries a visible `<label>` (§14).

Browse's result list also shows an **`aria-hidden` column-header legend** ("Stock / Sector /
Market Cap") aligned to the row layout so the right-hand market-cap value is labelled; the live
**result count** is a `role="status" aria-live="polite"` region (mirrors the Results toolbar).

### Results toolbar (simplify plan, Stage 3)

The Provenance Bar is retired (Dec 2026): its run date and horizon moved into the briefing's
top line. Results has ONE toolbar (`ResultsToolbar.tsx`), pinned under the header from 520px of
height: search, Filter, Detail (1024px and up) and More. Every filter lives in one shared set of
controls (`ResultsFilters.tsx`) shown as a "Sort & filter" sheet below 1024px and a Filter panel
above it; the applied ones show as removable chips (`AppliedFilters.tsx`), and the count line
appears only when the list is filtered (a screen-reader status announces it either way). Below
1024px a **one-tap Sort row** (`QuickSort`: Overall, Valuation, Cycle Position) sits under the
toolbar and scrolls with the page (owner-approved 2026-12-23: sorting the cards took three presses,
and half the readers who ran a screen left the tour at that step or the two after it); every other
column and the direction stay in the pop-up. The
briefing pills, the tier chips, a card's tier badge and the map legend all set one `hiddenTiers`.
More holds the Opportunity map (a pop-up; its stack picker is drawn inside the pop-up, because a
modal makes everything outside it inert) and both downloads.

### Briefing Card

The "Analyst Briefing" callout at the top of Results. **Avatar-left, content-right** layout. The avatar is a **score-ring** that mirrors the Stock Detail Verdict ring (faint track + brand-blue arc, `--brand-mid`): the arc fills to the share of the run rating Constructive or better, with the **count** of those stocks centred and an "OF {total}" caption beneath (the count font scales with its digit length so it stays clean from 1 to 1,000+ stocks). *(History: this replaced the original `TrendingUp` Lucide icon, which read as generic/"AI"; a percentage-in-ring and a "live" freshness dot were tried and removed — the owner wanted the meaningful count and the cleaner detail-page ring look, no dot.)* Copy is built from the live in-memory run in **compliant language only** — framed around our five tiers (Constructive or better / Cautious or Bearish), never the reference's "Buy Zone / STRONG BUY / AVOID". The standout/top-pick is chosen from **fully-scored** rows only (an FH-withheld, cycle-only name can't headline unless nothing in the run is fully scored — matches `RunComplete`). Its top line carries the run date, time and horizon (from the retired Provenance Bar). Since Stage 3 of the simplify plan it no longer carries its own disclaimer: the shell's strip directly above it says "Information only — not financial advice" (#4/#12).

### Results table — view modes + columns (Layer E)

The Results screener reproduces the reference's **three view modes** (`Simple` / `Analyst` / `Full`, default Analyst) via the `VIEW_MODES` map in `web/components/results/columns.ts`:
- **Simple** — Identity + MajorCycle Verdict.
- **Analyst** — + Price & Analyst Targets + Major Cycle.
- **Full** — + Valuation Ratios + Profitability & Health + Growth & Sentiment (31 columns).

The cycle columns come from the run's `CycleAnalysis`; the Price & Analyst / Ratios / Profitability / Growth columns read the slim **`fundamentals`** subset now returned with each result (`/api/analyze` → `_screener_fundamentals`). Company & Sector are enriched from the cached light universe index (the `/results` server page builds a `ticker → {name, sector, market}` map).

**Compliance:** all of OUR scores use the five tiers (High Conviction…Bearish) + four zones (Deep pullback…Near high — renamed from Deep Value…Stretched on 2026-10-03). The **Analyst** column is the only place Buy/Hold/Sell wording appears — that's the third-party Wall-Street consensus shown verbatim (#17), via `fmtAnalyst` (not bold). Metric cells (drawdown / ROE / FCF / D/E / PEG / upside) are colour-tinted on a green→red ladder (`metricTintColor`, mapped to `--c-tier-*`). The Overall cell shows the score + clickable tier badge (filters by tier) + a Health/Valuation/Cycle-Payoff composition micro-bar (`compositionRamp`). The advanced multi-rule AND builder and CSV export both extend automatically to the fundamentals columns. The table scrolls horizontally on desktop and collapses to cards below `md`.

**Sanity bounds — match the detail page.** The fundamentals columns apply the **same display caps + formatting as the Stock Detail `MetricsTable`** so the two never disagree: P/E ≤150 (shown as `x`), PEG ≤25, ROE/margins/growth ≤300%, FCF ≤100%, D/E & Current Ratio ≤25 — beyond shows `>+cap`/`<−cap`; percentages 1-decimal, ratios 2-decimal. Caps are **display-only** — sort/filter/CSV use the true raw value (`Field.get`). Implemented via `Field.cap` + `formatValue(value, fmt, cap)` in `columns.ts`. **Score/zone cells**: the Overall, Valuation and Health numbers AND their adjacent labels are all coloured by `scoreColor(score)` (the 80/65/50/35 ladder), so the number and its word always match (the Valuation word is still the zone — Deep pullback…Near high — just coloured by the score). The **Cycle Position** gauge track is a visible red→amber→green gradient. Column headers use the shared `InfoTip` explainer.

### Opportunity Map (Recharts)

Reproduces the reference quadrant bubble chart: X = Financial Health, Y = Valuation, bubble size = Overall Rating (`ZAxis range [18,200]` — small enough that a 100–200 stock run reads as density, not blobs; ~0.55 opacity so overlaps darken). Split at **65** on both axes with four tinted quadrants + labels — **Opportunity Zone** (top-right, green), **Healthy, fully priced** (bottom-right, gold), **Weak but cheap** (top-left, blue), **Weak & expensive** (bottom-left, red). Bubbles are grouped into one `<Scatter>` series per tier so the **legend lists the tiers and is click-to-toggle** (same `hidden`-Set pattern as `RelativePerformance.tsx`); the legend sits at the **top** (so it doesn't clash with the x-axis label). Clicking a bubble opens that stock's detail page (`Tooltip cursor={false}` + `Scatter activeShape={false}` so there's no stray highlight rectangle on click). Height via the `--chart-h-lg` token; dark tooltip + `#8A97A8` axis ticks match the other charts. *(Deferred: legend tier ordering pin, and a cluster-picker popover when multiple tickers share a grid point.)*

### Skipped tickers — compact strip

A single collapsible line (`⚠ N tickers couldn't be scored · show`), expanding to a compact split of "No data yet" (in coverage) vs "Outside coverage" (unknown). Stays one line even for many skips. With the run reconciliation pass it's usually absent.

### Empty State

Pattern: centered icon + bold heading + muted descriptive text + optional CTA link.

### Locked (premium) states — F3 Step 10

Three components in `web/components/stocks/PremiumLock.tsx`, the whole-page
`web/components/PremiumLockPage.tsx`, the shared `web/components/UpgradeDialog.tsx` and
`web/components/SupportDialog.tsx`, plus one page-local notice.
All of them are **honest placeholders, not redactions**: for an unentitled viewer the
underlying numbers are stripped server-side before serialisation, so there is nothing in
the DOM to blur, un-hide or read out. What renders *is* all that exists.

| Where | Component | Treatment |
|---|---|---|
| KPI strip cards 1–2 (Overall Rating, Health Score) | `PremiumLockKpi` | Keeps the exact `kpi-card` shape so the 4-up grid stays aligned. Muted `--text-muted` accent, lock icon + the word **Unlock**. The tile is a **button** that opens the upgrade dialog, `aria-label` "<label> — included with a subscription. See what's included." |
| Verdict and Scorecard (ONE card since Stage 5, top of Thesis) | `PremiumLockCard` | Standard `card` + `card-header`/`card-body`, lock icon beside the title, one sentence naming what it unlocks, ending in a **See what's included** button whose example shows the Verdict and the pillar bars. Carries `id="sec-scorecard"` so an old Scorecard link still lands. |
| Download Report | `StockTabs` | Swaps the blue `.export-btn` for a neutral bordered button with a lock, opening the same dialog. It must **not** attempt the download: the gated route answers 402, which the generic catch could only report as "try again in a moment". |
| Run Analysis, Results (sidebar) | `Sidebar` | Locked rows render as buttons, not links, and open the dialog in place. |
| Rating + valuation-zone badges | — | **Absent**, not locked. A lock chip beside the company name would be noise, and the locked KPI tiles directly below already make the offer. |
| Analyst consensus chip | `BadgeRow` | When our badges are absent the chip gains a visible **"Analysts:"** prefix. Alone in that row a bare "Buy" reads as *our* call — CLAUDE.md #2. Attribution must be on screen, not only in a `title`. |
| Daily fence reached | page-local `FreeViewLimitNotice` | Full-width card: what happened, that it resets at midnight UTC, that already-seen stocks still open, then **See what's included** (a `PremiumLockInlineCta`, opening the dialog in place) + **Back to Browse**. Carries the standard not-advice line. |
| Prose that needs the offer mid-sentence | `PremiumLockInlineCta` | A text button styled like a link, opening `UpgradeDialog`. Used by the daily-fence notice and the "your access ended mid-run" alert in `RunAnalysis`. Exists so those places don't `<Link href="/pricing">` — that dropped a signed-in reader out of the app shell. A client island, so Server Components can use it. |
| A whole premium PAGE (`/run`, `/results`) | `PremiumLockPage` | Full card inside the normal app shell — menu (rail or tab bar) and header all stay, and the route does **not** change. Lock icon + the feature name, an amber notice naming what happened when the reason isn't "no subscription yet", one sentence of blurb, then **See what's included**. When the account is on hold the CTA becomes **Contact support** (`SupportDialog`) instead, because checkout and the portal both refuse a held account. |

**Locks explain themselves in place; they never navigate.** Every lock opens
`UpgradeDialog` — same shell and blurred backdrop as the Methodology modal — so the reader
keeps the stock they were deciding about. The dialog names the feature, says in plain
language **what that feature is**, lists what else a subscription includes, and then hands
off to `StartTrialModal` (the same in-app checkout entry the Account page uses).

**That rule now covers whole pages too** (owner decision, 2026-07-29). `/run` and
`/results` used to `redirect()` an unentitled viewer to the public `/pricing` page, which
took the sidebar, header and account menu with it — losing access looked like being logged
out, and a dispute-held reader was then sent on to `/contact` to retype a name and email we
already hold. They now render `PremiumLockPage` in place. Nothing signed-in points at
`/pricing` any more: the mid-run alert, the daily-fence notice, the `UpgradeDialog` failure
fallback and Stripe's `cancel_url` were all repointed at the dialog or `/account`.

**Loading must never render the wrong claim.** `UpgradeDialog` tracks "still fetching"
separately from "fetch failed". While in flight the CTA is a **disabled** button reading
*Checking your plan…*; only a genuine failure offers the `/account` escape hatch. Both used
to be `ctx === null`, so for a beat the dialog showed the ordinary upsell to a
dispute-held reader — the wrong claim about their account, not merely a slow one. The
billing context is fetched once per page at mount and shared by every lock on it, so the
answer is normally ready before the first click.

**A dispute hold changes the whole dialog,** not just a line of it: no feature pitch, no
plan list, and **Contact support** in place of any buy button — because `/api/checkout` and
`/api/portal` both refuse a held account, so an upsell would be an offer we decline at the
till. Support opens as `SupportDialog` (the same form and server action as `/contact`,
prefilled), never as a page jump.

It deliberately **shows no price**. Currency, trial-vs-billed-today and the
already-used-trial case are resolved server-side on `/account` and in `/api/checkout`;
duplicating any of that here would be a second source of truth for the one thing that must
never be wrong. `/api/billing-context` supplies only enough to label the button
(`Start free trial` / `Subscribe` / `Manage your plan`), and if that fetch fails the CTA
falls back to `/account` — a failure must never become a wrong offer, and it must not
throw a signed-in reader onto the public shop-window either.

**The 2–2 split is the whole design idea.** `KpiStrip` locks cards 1–2 and leaves cards
3–4 (Current Drawdown, Typical Drawdown) fully working. Two locked tiles sitting beside two
live ones is the clearest possible statement of what a subscription adds — much better than
hiding the row. Never "helpfully" collapse the locked pair.

> **CI note:** premium components must stay **imported and rendered inside a conditional**,
> never deleted. `scripts/check-report-sections.mjs` is a static text scan and will fail if
> a section disappears from the page. `PremiumLockCard` and `PremiumLockInlineCta` are on
> its `PAGE_ONLY` list — the report is premium in its entirety, so a lock can never appear
> inside one.
>
> **The report has no page to lock.** "Download Report" builds the file client-side from
> the gated `/report` route plus the prebuilt offline bundle, so the subnav button is
> the only report surface a reader ever sees. An on-screen preview page existed until
> 2026-07-29 and was removed — nothing linked to it.

### App navigation (F3 Step 10)

Sidebar is grouped by intent, with the premium group carrying a lock affordance when the
viewer isn't entitled:

*(History: superseded by the three tabs of the simplify plan, Stage 1 — Screener, Stocks,
Account. Request a Ticker now lives inside the Stocks search.)*

```
DISCOVER            ← free
  Browse Stocks
  Request a Ticker
SCREEN              ← premium
  Run Analysis      ← verb before noun
  Results
────────────
  Licence status
```

**Licence badge** (sidebar foot). Mono, 10px, brand-mid, **uppercase with
`tracking-[0.5px]`** — it reads as a status chip, not a sentence:

| `subscription_status` | Badge |
|---|---|
| `active` | ACTIVE |
| `trialing` | TRIAL ACTIVE |
| `past_due`, **inside** the grace window | PAYMENT DUE |
| `past_due`, **past** the grace window | **ACCESS PAUSED** |
| `canceled` | CANCELLED |
| `null` / unknown | NO PLAN |
| *any status, `billing_blocked = true`* | **ON HOLD** |

`null` reads "No plan" because **account creation is not trial start** — an earlier
fall-through showed "Free Trial" to `past_due` and `canceled` accounts.

`past_due` splits on **entitlement**, not status — the badge already had `entitled` in
hand (it draws the nav lock icons with it) but wasn't using it here, so a reader whose
grace had closed saw the same PAYMENT DUE as one who still had full access. The badge and
the locks beside it now agree.

`billing_blocked` **overrides the status entirely**, because it is an orthogonal flag
rather than a status value: a disputed account keeps whatever Stripe status it had (usually
`active`), so reading the status alone announced **ACTIVE** to someone locked out of every
paid surface. Entitlement had ranked the block above the status from the start; the badge,
the account card and the purchase path were the three places that hadn't caught up.

### `/account` — the page (simplify plan, Stage 4, 2026-12)

Three things, top to bottom: the **Your plan** card, **one list**, and a small red
**Delete account** link (`app/(app)/account/page.tsx`).

- **The list** (`components/account/AccountSettings.tsx`): Profile (with "name · country"
  under it), Password, Refer a friend, Contact support, Sign out ("Signed in as …" under it,
  so a shared computer still says whose account is open). The first three are native
  `<details name="account">`: they open with no JavaScript and one at a time. From 768px a
  row opens in place and its form button steps down to the outline style (`.acct-form-btn`),
  because the plan card's button is the page's main one. **On a phone the open row is the
  screen**: everything else is hidden by CSS and the row itself becomes a back bar
  (`globals.css`, "Account → the one list"). Opening a row puts `#profile` / `#password` /
  `#refer` in the address as a new history entry, so Back closes it; a link to
  `/account#password` opens that row.
- **Contact support** opens the support pop-up for everyone (it used to exist only for a
  disputed account). **Sign out** is still a native POST that clears stored screens.
- **Delete account** opens a pop-up with the warning, the subscription sentence
  (`deletionSubscriptionLine`), the tick box and a full-width *Schedule deletion* that stays
  disabled until it is ticked. Closing it un-ticks the box.
- **The free plan shows no pill**: "Free plan" beside a FREE pill said one thing twice. A
  cancelled plan keeps its CANCELLED pill, because there the two say different things. The
  free-screen count stays where Stage 1 put it (the phone header chip, the rail's Licence
  status) rather than being repeated on the card.

### Pop-ups (simplify plan, Stage 4)

Every pop-up that sells or explains — lock, trial, support, delete — is a
`DialogSheetContent` (a sheet from the bottom on a phone, centred from 768px) with a
`DialogSheetHeader` (tinted band, icon, title, one sentence, the ✕) and, where it has fine
print, a `DialogSheetFine` strip. **One main button; the ✕ closes** — there is no "Not now".

**Chart figures are a strip, not tiles (owner, 13 Dec).** Technical Levels (above the price
chart) and the four Drawdown/Profit figures (under their chart) read like Relative
Performance's Stock Return / Index Return / Alpha: a 9px grey label over a 14px bold number,
no box, 24px apart (`.stat-strip` in globals.css). On a phone they sit in an even grid —
three across for Technical Levels, four (two below 360px) for Drawdown/Profit.

**One dropdown size (owner, 13 Dec).** Every filter dropdown — Stocks' Sort/Sector/Industry,
the Results sort and filter rules, Customise's sector and industry — is 38px tall with 12px
text and Browse's blue arrow. On desktop Stocks the search box beside them is 38px too.
Search boxes elsewhere stay 44px beside their 44px buttons, and form fields stay 39px.

**Text sizes follow the live site (owner, 13 Dec).** Measured element by element against
www.majorcycle.com at 1536px and 390px, every shared class matched. The new pieces now use
the live scale too: a pop-up's intro line is 12px (live `DialogDescription`), its body
12.5px; small uppercase labels are 9px/600 (`kpi-label`, `stat-pill-label`, and now the
phone result cards); "Show all"/"Read more" are 12px/600 like Browse's "Show all"; a page's
intro sentence is 12px. Below 420px the Screener's horizon cards say Short / Medium / Long
("-Term" hidden) so all three stay on one line, and a result card's word always sits under
its score.

**Room under a pop-up (owner, 12–13 Dec).** At every width every pop-up ends with a spacer of
16px plus the home-indicator inset (`[data-dialog-sheet]::after` in globals.css), the room
Apple's and Google's sheet guidance keeps under the last control. The inset alone is 0 on
Android and in a desktop browser, which left buttons and fine print on the screen edge. It is
a spacer rather than padding so a sheet ending in the grey fine-print strip stays grey.

- **Lock** (`UpgradeDialog`): the feature's own sentence, the reason note when there is one
  (ended, card failed, setup not finished, paused), the free-screen offer, the worked
  example, and ONE button. With free screens left that is *Run a free screen*, with the card
  step as a small line under it ("or start your free trial" / "or subscribe" / "or
  resubscribe"). **The "what a subscription includes" list left this window** — the trial
  window it opens carries it (`PREMIUM_UNLOCKS`), and a reader going lock → trial used to
  read it twice in two clicks.
- **Trial** (`StartTrialModal`): unchanged content — the list, the peso card tip, "Not ready
  to add a card?", "Prices in …" — with the server's error now ABOVE the button it is about.

### `/account` — Subscription card states (F3)

`web/components/account/SubscriptionCard.tsx` (titled **Your plan** since Stage 4). A pill (`flex-shrink-0 whitespace-nowrap`,
row `items-start` so a wrapped sentence beside it stays aligned on narrow screens), one
sentence of detail, and exactly one action.

| State | Pill (tone) | Detail | Action |
|---|---|---|---|
| `active` | Active (ok) | "You're on the Monthly/Annual plan." | Manage billing → `/api/portal` |
| `trialing` | Trial active (ok) | "Your free trial runs until \<date\>." | Manage billing |
| `past_due` **inside grace** | Payment due (warn) | "We couldn't take your last payment. Update your card to keep access." | Manage billing |
| `past_due` **past grace** | **Access paused (warn)** | "We couldn't take your last payment, so access is paused for now. Update your card and it comes straight back — nothing has been lost." | Manage billing |
| `canceled` | Cancelled (muted) | "Your subscription has been cancelled." | Start free trial / **Subscribe** |
| `null` | No plan (muted) | "You don't have an active subscription yet." | Start free trial / **Subscribe** |
| **`billing_blocked`** | **On hold (warn)** | "A payment on this account was disputed… Contact support and we'll sort it out with you." | **Contact support** (in-place dialog) |
| scheduled to cancel | *(status pill unchanged)* | "Your free trial ends / subscription is active until \<date\> and won't renew." | Manage billing |

- **Subscribe vs Start free trial** — the label flips to *Subscribe* once the Step-7 email
  tombstone says this address already used its free week, and the modal states billing
  starts today. Never a surprise charge.
- **`billing_blocked` overrides everything above it** and removes both money actions:
  checkout 403s a held account and the portal refuses it, so offering either would be an
  offer we decline at the till. The card previously said *"ACTIVE — You're on the Monthly
  plan"* to someone locked out — the single most support-generating sentence we could write.
- **`past_due` needs two dimensions, not one.** The status is identical on both sides of
  the 3-day grace window (decision #20) while the *access* is opposite, so the card takes
  `entitled` (from the shared `hasAccess`) and picks its copy from that. Reading the status
  alone told a reader whose grace had closed to "update your card to keep access" — the
  access was already gone. Exactly the `billing_blocked` mistake in a second place, which
  is why `/account` now selects `grace_until` at all.
- **Scheduled cancel** is derived from `cancel_at != null` (the legacy boolean stays
  `false` in API `2026-06-24.dahlia`), and is suppressed while blocked.
- **Dates render in the reader's device timezone** via `<LocalDate>` — see §16 of
  coding-standards; never `profiles.country`, which is currency only.
- Returning from Stripe: `?checkout=cancelled` → "You haven't been charged";
  `?billing=blocked|none|error` → the matching portal notice. **`?checkout=success` has two
  forms** and is chosen *after* reconciliation, never from the URL: a plan on the row (the
  reconciler provisioned it, or the webhook already had) → "Payment received — your plan is
  set up below"; nothing yet → "Payment received. We're still setting your plan up — refresh
  in a few seconds." Deriving it from the URL alone printed "your plan is set up below"
  directly above a card reading **No plan**, in precisely the slow-webhook case the
  reconciler exists for.

**Three destinations (simplify plan, Stage 1, 2026-12).** Screener, Stocks, Account — one
list (`components/AppNav.tsx`) read by the rail from 768px and by a tab bar at the foot of a
phone below it. Results lives under Screener and Request a Ticker under Stocks. The header
carries the page title only (the subtitles repeated it), the "Last run" pill from 768px, and
on a phone the brand mark plus the free-screen chip; the rail's Licence status carries that
count from 768px, so it shows once. No padlocked rows: a locked Screener still opens its page,
which says why. **Sign out is on the Account page** (a row in `AccountSettings` since Stage 4), a native POST that clears
this browser's stored screens. **Post-login home is the Screener (`/run`)** — screening is the
product. The single choke point is `POST_AUTH_HOME` in `web/lib/url.ts`; the auth email
templates name it too, and are rebuilt and re-pasted into Supabase when it changes.

### Public chrome — the header and footer every public page wears (Layer G)

Defined **once**, in `components/PublicHeader.tsx` and `components/PublicFooter.tsx`,
both reading one list from `lib/publicNav.ts`. Before Layer G the landing page had a
nav and the other twelve public pages had a logo and a "Markets · Live" pill — so a
reader on `/terms` could not reach pricing and could not sign in.

| Part | Spec |
|---|---|
| Header | `position: sticky; top: 0`, height `--header-h` (58px), `rgba(255,255,255,.9)` + `backdrop-blur(12px)`, 1px bottom border |
| Lockup | 34px logo (8px radius) + "MajorCycle" 13px bold `--brand-deep` + "FINANCIAL TERMINAL" 9px `--text-muted` (hidden < 520px) |
| Nav | `--rd-small`, `--text-secondary`; current page `--brand-mid` + 600 and `aria-current="page"`. Hidden < 900px — the footer carries the same links |
| Actions (since Stage 7) | From 768px: "Sign in" as a plain brand link + "Create free account" `variant="outline"`. Below 768px: ONE outlined button — "Sign up free" (owner, 2026-12-22: nearly every phone visitor is new), or "Sign in" on `/signup`, `/reset-password` and `/deletion-requested` — beside the menu; below 360px it shortens to "Sign up" (owner, 2026-12-22) and stays in the bar. Never a filled button: the page's own main button is the only filled one |
| Menu (below 900px) | Five links (How it works, Articles, Learn, Pricing, Contact), then ONE line for the other action ("Already have an account? Sign in"), never repeating the header's button; none on `/login` or `/signup` or from 768px |
| Current page | A section link is current on every page in it (`/learn/…` marks Learn) |
| Footer | `--bg-surface`, 1px top border, eight links (no "Home": the logo is the way home), then the disclaimer and the copyright |

**Three rules that are not cosmetic:**

1. **The header is SESSION-UNAWARE.** It renders identical links for everyone and
   never reads the session. A header that varies by viewer makes the whole page vary
   by viewer (rule 11a), and reading the session in the public layout would put an
   Auth round-trip on the sign-in path. The pages where "Sign in" would actually
   mislead a signed-in reader (`/`, `/login`, `/signup`, `/deletion-requested`,
   `/pricing`) all redirect them away in `proxy.ts` before the header renders.
2. **The call-to-action matching the current page is hidden** — but on `/signup`,
   where the primary is the hidden one, "Sign in" must NOT also collapse below
   520px, or a 375px header offers no action at all.
3. **Session-confined pages get the logo alone**, and the logo is not a link.
   `/account/update-password` (a recovery session) and `/reactivate` (deletion
   scheduled) are pinned there by `proxy.ts`, so every nav link and every footer
   link bounces straight back. This is derived from `PUBLIC_PAGES`
   (`showsFullChrome`), never listed again — the header and the footer must ask the
   same function, which `e2e/public-chrome.spec.ts` asserts.

**The disclaimer line is `--text-secondary`, never `--text-muted`** — see §14.

#### Why `outline` is a fifth Button variant and not a tweak to `secondary` (2026-08-15)

The two differ on **exactly one property, their ink**: `secondary` is
`--text-secondary`, `outline` is `--brand-mid`. Everything else — surface, border, hover
— is identical. The approved design system draws the public pages' second action in brand
blue, because there it is an *offer* sitting beside another offer; `secondary` is grey
because in the app it is the quieter of two things you might do.

⚠️ **Widening `secondary` would have been one character and would have repainted five
buttons nobody asked about**, `GoogleButton` among them — putting brand-blue ink beside
Google's own multicoloured mark on the sign-in page. **When a shared component is wrong
for a NEW caller, add a variant for that caller rather than re-tuning it for everyone**
(the same rule that governed the scroll-spy's opt-in option — coding-standards §14).
`secondary`'s four existing app call sites are byte-identical to before.

---

### The public pages after the simplify plan's Stage 7 (owner-approved 10 Dec, built 12 Dec)

One main button per screen, nothing said twice, help text into an ⓘ. What changed:

- **Home:** one-sentence lead, "Create a free account" filled and "See how it works" as a link,
  the one-line disclaimer (`components/InfoOnlyLine.tsx`); on a phone the copy comes first and
  the film after it. The three checks keep weight, name, icon and question; their paragraphs
  went. The worked run is the table from 1024px and cards below it (`Mag7Cards`, built from the
  Results cards' classes): two columns on a tablet, three then "Show all seven" on a phone. The
  column definitions sit in a "What the figures mean" ⓘ. The free plan has the filled button and
  lists the free screens; Subscription's "See pricing" is a link. "Before you use it" is one or
  two sentences per heading plus "Read the full disclaimer".
- **Pricing / Sign up / Sign in / Check your email / Reset password:** no "Already have an
  account? / New to MajorCycle? / Remembered it?" lines — the header does that job. Sign up puts
  the form first and "Free with your account" under it; the trial sign-up has neither box.
- **Learn and Articles indexes:** the one-line disclaimer under the heading (every article and
  Learn piece keeps the full `LegalNotice` box). Articles shows ten, then "Show 10 more" — every
  row stays in the HTML, hidden (`ShowMoreRows`).
- **Every Learn piece** ends with the same "Try it yourself" box the articles use
  (`ArticleCta`), worded by topic (`LEARN_THEMES[].cta`, fallback `LEARN_DEFAULT_CTA`). The
  Related links and the closing line under them stay as on the live site (owner, 12 Dec).
- **Legal documents:** no notice box (they show no rating; the footer and the Disclaimer's own
  opening say it). "On this page" is folded behind one row below 1024px (native `<details>`).
- **Something went wrong** is the same card as Page not found, with a full-width "Try again".

### Legal documents — `/disclaimer`, `/terms`, `/privacy` (Layer G, rebuilt 2026-08-13)

One component, `components/LegalDoc.tsx`. These are **documents, not pages with a lot
of text on them**, and the distinction is the whole design.

**Rebuilt twice in one day, and the second round is the one that stuck.** Round 1 fixed
the layout — it was a rounded, shadowed card **2,223px tall** using 53% of a viewport
whose header spans all of it, with 600px empty beside it, and `h2` at 26px introducing
clauses averaging 45 words so the page read as a stack of headlines. Round 2 fixed the
sizes, after the owner looked at the result and said it still ran larger than the rest of
the site.

| | `/contact` | Round 1 | **Now** |
|---|---|---|---|
| Title | 24px | 26px | **24px** |
| Clause heading | — | 20px | **17px** |
| Body | 13px | 17px | **13px** |
| Meta / labels | 11–13px | 12 / 14px | **12px** |
| Column | 440px | 680px | 680px |

**The measurement that reframed the request.** Asked to make the public pages
"consistent", I measured every one of them first. `/pricing` renders **nine** distinct
text sizes in `<main>` (9.5 · 11 · 11.5 · 12 · 12.5 · 13 · 14 · 24 · 38) and `/signup`
eight, with steps a quarter of a pixel apart — exactly what §3 warns reads as
inconsistency rather than hierarchy. The legal pages were already the most disciplined
pages on the site at five. **The inconsistency was never here.** The owner's instruction
stood regardless and was scoped explicitly to these three pages, so that is what changed.

**The spec:**

| Part | Spec |
|---|---|
| Frame | `PageFrame width="wide"` + `.legal-layout doc-scale`. ≥1024px: `grid-template-columns: 200px var(--measure-doc)`, 48px gap, centred as a pair (measured: `200px 560px`, total 1120 = `--measure-wide`). Below: block flow |
| Document | `--bg-surface`, 1px border, `--radius` 10px, **`--shadow-sm`**, capped at `--measure-doc` (560px), padding **30px 32px** desktop / **24px 20px** ≤640px |
| Type | **`.doc-scale`** — `--pub-title` 24 · `--pub-h` 17 · `--pub-body` 13 · `--pub-label` 12 (see §3). Since 2026-08-15 this is a class in its own right, not a rule welded to `.legal-layout`, so the Learn pages get the same scale without the contents-rail grid |
| Heading rhythm | **`.reading h2:not(:first-child) { margin-top: 1.75em }` + `margin-bottom: 0.5em`, shared by the legal documents and the Learn articles** (owner: they should be the same). Added 2026-08-17 — `.reading` had described the space between paragraphs, around lists and after a list, and **never around a heading**, because no `.reading` prose had ever contained one: LegalDoc marks its own headings up as `.doc-h` and positions them with the section's flex gap. An article body is authored as bare `<h2>`, so it was the first prose to need it, and it got **0px above and below** — less room than two ordinary paragraphs (14.3px). ⚠️ `:not(:first-child)` is what keeps this ONE rule: every LegalDoc section OPENS with its heading inside a `gap-8` flex column, and in a flex container a child's margin ADDS to the gap, so a blanket margin-top would silently double-space all three legal pages. The 0.5em below sits just under LegalDoc's own `mt-2.5` (8.5 vs 8.75px), so adjacent margins collapse to the larger and the legal pages keep the exact gap they had — **verified by measuring, and by a control at 3em proving the rule does reach them** |
| `.heading-flush` | The opt-out, for a heading that is a **label rather than prose** — today the Learn index's topic titles, which sit in a flex row beside a number and a pill that the ROW positions. ⚠️ Not hypothetical: applying the rule above without it pushed each band down 29.75px and threw the "01" **10.6px** off its heading's centre, because `items-center` centres the MARGIN box. Written `.reading h2.heading-flush` at (0,2,1) — the obvious `.reading .heading-flush` is (0,2,0) and **loses to `.reading h2:not(:first-child)`**, since `:not()` contributes its argument's specificity. The first attempt made the misalignment *worse* (10.6 → 14.9px) for exactly that reason. Guarded by `learn.spec.ts` |
| Masthead | Title + "Last updated …" + a hairline rule. No eyebrow, no date pill |
| Clause heading | `.doc-h` with a `.doc-num` numeral **in Sora, inheriting colour** |
| Contents | Sticky rail ≥1024px (`LegalContentsRail`), inline two-column list below |
| Notice | "Information only — not financial advice" at the top, `--bg-stripe` in a hairline box |

⚠️ **The clause numeral is Sora and sets no colour of its own.** It was JetBrains Mono in
`--brand-mid`, on the reasoning that §3 says every number uses the mono face. That rule is
about **values** — a price, a score, a percentage — where monospace aligns digits into a
column and signals "this is data". A clause ordinal is part of the heading's own sentence,
and two typefaces in one line reads as a mistake. Declaring no colour is what makes one
rule correct in two places: black beside a heading, body-coloured in the contents list.

⚠️ **The rail lists this document's clauses and nothing else.** It briefly carried an
"Other documents" group linking the other two policies — which duplicated the footer of
the same page, making a third copy of a list that exists once. **A rail is for where you
are, not for where else you could be.**

⚠️ **What makes the rail stick is the rail's own `max-height`, not `align-items: start`.**
A grid item stretches to the row height by default and a sticky element as tall as its
scroll range never moves. Measured (rail top at scrollY 700, 1280×900): `start` + clamp →
pinned at 82 · `stretch` + clamp → **still** pinned at 82 · `stretch`, no clamp → −765.
Either protection alone suffices; both are kept, because the clamp exists to stop a long
list overflowing the viewport and someone removing it as redundant must not silently
un-stick the rail. The first version of this note asserted the opposite.

⚠️ **Smaller type made the page shorter, which broke the rail — a second-order effect
worth expecting.** At 13px the whole of `/terms` is ~1.9 screens, so clauses 05–08 sit
where no scrolling can bring them to the offset line, and `useScrollSpy`'s bottom-of-page
rule reported the **last** clause whichever one was clicked. Click "Acceptable use", the
rail lights up "Contact". Fixed with an opt-in `keepClickedAtPageEnd` so the Stock Detail
subnav and the offline report keep byte-identical behaviour.

✅ **The column was narrowed to suit the smaller type (owner-approved, same day).** At 13px
the old 680px box ran **~91 characters per line** against the 45–75 band — the width had
been chosen for 17px body, and smaller letters simply mean more of them per line. A new
`--measure-doc` (**560px**) brings it to **67–74**, measured on all three pages.

⚠️ **It could not reuse `--measure-prose`.** That token is 680px *because* it holds ~68
characters at `--rd-body` — narrowing the shared token would have fixed one page by
breaking another. (The other page at the time was `/methodology`, retired 2026-08-13; the
token is now held for `/learn`, so the reasoning stands and its example has moved.)

⚠️ **The guard counts CHARACTERS, not pixels.** A column can be the right width and the
wrong measure; that is exactly what happened here, with no width having changed at all.
`legal-doc.spec.ts` walks a DOM Range along a real paragraph to find where it wraps, and
bounds it on **both** sides — an over-narrow column that breaks every few words is just as
unreadable and would satisfy a one-sided bound.

**Wording is presentation-only.** Four clauses that were single sentences carrying five and
six semicolon-separated items are lists (Terms "Acceptable use"; Privacy "Information we
collect", "How we use it", "Service providers"), with every item's wording unchanged. The
trial clause is four short sentences in one paragraph, down from one 60-word sentence
carrying six commitments. No obligation was added, removed or altered, and the disclaimer
notice is untouched. **All three remain `BASELINE CONTENT` pending a professional review.**

Guarded by `e2e/legal-doc.spec.ts` (**12** tests): the measure at six widths, one contents
list visible at a time, the notice above the fold at 375px, every rail entry resolving to a
real section, the rail staying pinned, and every clause click marking the clause it names.
All broken on purpose — see `coding-standards.md` §14 for the three traps that surfaced.

---

### The onboarding tour (owner-approved 14 Dec, built 18 Dec 2026)

- One dim and one bright ring, drawn as ONE element (the ring's shadow is the dim), so the light glides
  from control to control and the screen never flashes. `components/tour/tour.css`.
- The card: 340px beside its control, 440px over a list or chart, full width less 10px a side below 768px.
  It never covers the control to press. The four full windows wear the live pop-ups' shell.
- Every card: thin progress bar, "7 of 17", Finish later; one heading, one or two short lines. A step that
  wants a press says "Your turn"; the others have Next.
- Prices are in Sora, as on the live trial window: JetBrains Mono has no ₱.
- Market cards carry what the index is ("200 Australian companies") for everyone, not only in the tour.
- `prefers-reduced-motion`: everything moves at once, nothing animates.

## 10. Responsive Breakpoints

Mobile-first.

| Breakpoint | Width | Layout |
|---|---|---|
| Default (mobile) | < 768px | Single column, **signed-in navigation is a tab bar at the bottom** (Screener, Stocks, Account) |
| `md` | ≥ 768px | Two-column where appropriate; **the sidebar is pinned open, exactly as on a desktop** |
| `lg` | ≥ 1024px | Full desktop layout |
| `xl` | ≥ 1280px | Wider content area, larger charts |

✅ **BUILT — Layer H · H1, 2026-09-14.** The shell is `components/AppShell.tsx`; the rail, the
header offset and `<main>`'s offset all switch at 768px and nothing above it changed.

⚠️ **The shell writes its breakpoint as `min-[768px]:`, not `md:` — and the reason usually given
for that in this codebase is WRONG.** `globals.css` sets `html { font-size: 14px }`, which bends
every Tailwind *spacing* utility by 0.875× (`p-6` is 21px, not 24 — the trap `PublicHeader`
documents). The tempting inference is that `md` (`48rem`) is therefore 672px here. **Measured: it
is not.** Relative units inside a media query resolve against the initial font size, never the
root element's declared one, so `48rem` is 768px whatever `html` says — at a 700px viewport,
`matchMedia('(min-width: 48rem)')` returns **false**, which it could not if the query read 672px.
The explicit form is a readability choice, so that one line saying `md` beside another saying
`min-[900px]` cannot invite the wrong inference. See `lib/shell.ts`.

⚠️ **This table said two different things until 2026-09-14, and neither was built.** The first
row put the drawer below 768px; the `lg` row said *"Sidebar visible"* at ≥1024px, which implies
there is no sidebar between 768 and 1023. A reader could take either. **The 768 row is the one
that is now correct**, and it is correct because it was measured rather than chosen — see the
table below and `docs/layer-h-plan.md` §11.

**The signed-in shell — the measured basis for 768px.** Taken on the production build, on a
**paying** account, with the 220px sidebar left in place. Sideways scroll, in pixels:

| Page | 375 | 744 | 768 | 810 | 834 | 1024 |
|---|---|---|---|---|---|---|
| Stock Detail | 180 | 0 | 0 | 0 | 0 | 0 |
| Run Analysis | **188** | 0 | 0 | 0 | 0 | 0 |
| Results | 158 | 0 | 0 | 0 | 0 | 0 |
| Browse | 131 | 0 | 0 | 0 | 0 | 0 |
| Account · Request | 48 · 34 | 0 | 0 | 0 | 0 | 0 |

In 2px steps the first page to run out of room is **Stock Detail at 730px**; everything else
survives to 620px. So the sidebar is **not a tablet problem — only a phone problem**, and every
iPad from the 9.7″ up keeps the desktop layout untouched.

⚠️ **768 rather than 730, deliberately.** 730 is the boundary and leaves zero margin; 768 leaves
38px, and this project has been caught before by a guard passing with one pixel to spare
(11i-b: assert a margin, not a boundary). The **iPad mini (744px)** therefore takes the phone shell (the tab bar since 2026-12) —
it measured clean by 14px, which is luck rather than a design.

⚠️ **THE 375px COLUMN ABOVE UNDER-STATES STOCK DETAIL, and the reason matters more than the
number.** Those figures were taken on the **local** production build, where `next start` does not
serve the Vercel Python function at `/api/cycle` — so the entire cycle block is absent: no Overall
Rating, no Verdict, **no scorecard radar**. Measured on 2026-09-14: `hasCycle: false`,
`radarRows: 0`, `verdictThesis: 0` on `localhost:3200`, against a full render on the dev server.
That is CLAUDE.md **11v** — *a paid surface cannot be audited where its engine does not run* — and
it means every Stock Detail width taken there is a floor rather than a measurement. The tablet
columns (744-1024) came from the deployed site and stand.

⚠️ **And the finer sweep found a band every earlier measurement had jumped over: 768-793px.**
With the sidebar back, the scorecard's `.radar-grid` demanded `340 + 24 + 170 = 534px` inside a
card offering 471px, so the ticker page scrolled sideways by up to **26px** there. The old guard
sampled 768 and 900; the tablet survey sampled 744, 768, 810 — **the defect sat between every
sample anyone had ever taken**, and it needed a *paying* session to render at all (11bd).

⚠️ **AND THE FIRST FIX WAS THE WRONG SHAPE — the owner caught it from a screenshot.** Letting the
chart column shrink (`minmax(0, 340px)`) removed the scroll and destroyed the section: at a 780px
window the bars track collapsed to a **1px sliver**, so the one thing those five rows exist to show
was gone, and the chart clipped its own axis label to "Balance Shee". **Both states measure zero
horizontal scroll**, so no overflow guard — however fine its steps, however entitled its session —
could tell them apart. **A layout that FITS is not a layout that WORKS.**

The grid keeps its honest `340px` and **stacks** instead, which is what it already did on a phone,
via a **container query** on the card rather than a media query on the window: `@container
(max-width: 680px)`. 680 is the bars' minimum, not a round number — the container leaves the bar
`C − 568`, so 680 buys a **112px** bar, and the owner chose it from a three-way comparison
(640 → 72px, 680 → 112px, 720 → 152px). `SCORECARD_STACK_PX` in `lib/shell.ts` carries the number
for the guard, which asserts the bar is a real bar on both sides of the threshold.

⚠️ **THE PHONE LAYOUT WAS THEN REVIEWED BY EYE, and that found three defects no sweep
could.** All three measured zero horizontal scroll: the Verdict card's brand watermark
printed on top of its own heading; the company line broke as `Apple Inc.` / `·` /
`Technology` (a space either side of a separator is two break opportunities, so the dot
was orphaned); and the Technical Levels pills — `repeat(3, 1fr)`, which cannot go below
min-content — were **clipped by 15px at 360px** before finally escaping at 320.

⚠️ **The 320px row is retired, not excused.** Layer H recorded the screener as "~23px
over at 320px, known and accepted". Measured, all 23px was **one native `<select>`**
sized to its longest option with no `max-width`. Clamped, the signed-in product is clean
from **320px**, and `app-responsive.spec.ts` sweeps from there — 55px of margin at the
375px floor rather than the 20 originally aimed for.

⚠️ **Container query or media query — the band decides, and both appear here.** The
scorecard uses `@container` because its defect lives at **768–793px**, where the 220px
rail severs any fixed relationship between window and card. The pills use `@media`
because theirs lives **below 768**, where there is no rail and the card is exactly
`window − 78`. Copying either rule to the other band would be wrong.

⚠️ **`<main>` keeps `p-6` at every width, and that is load-bearing.** The first draft narrowed it
to `p-4` on a phone to buy 14px of content; the Stock Detail tab strip (`.stock-tabs`, formerly the sub-nav) uses `margin-inline: -1.5rem` and
bleeds 21px each side to reach the edges of `main`'s padding, so it hung 7px past both edges at
**every width from 320 to 760**. The sub-nav holds a second copy of the page gutter (11c-v). Do not
narrow one without the other.

### A chart's LABELS are pixels; its drawing is a percentage

⚠️ **This is the shape behind four separate defects found in one review (2026-09-16), and it
will produce more.** Every chart in this product sizes its drawing as a share of its box —
`outerRadius="52%"`, a track at `left: X%`, a plot filling its container — while the words
around it stay a fixed pixel size. Narrow the box and the drawing shrinks; the words do not.
So the room BETWEEN them is what collapses, and it collapses at exactly 1px per pixel of
width, which is the tell: **a constant gradient means a fixed-size thing sitting in a
shrinking box.**

What it produced, all of which measure `scrollX === 0` and none of which an overflow sweep
can see:

| Chart | What collapsed | Fix |
|---|---|---|
| `/articles` fall-by-market | two axis captions centred on end points 31px apart | anchor them to the FIGURE's edges when centring cannot separate them (container query) |
| Opportunity Map | four corner labels in shrinking quadrants | each label **wraps when it is wider than the quadrant it names** — no breakpoint |
| Scorecard radar | labels live outside the ring, in a margin that shrinks | the wrap does not clip; the labels use the card's padding |
| Analyst Target Track | a two-line label reaching into the row beneath it | the row starts below the tallest label, measured |

**Three rules come out of it.**

1. **Prefer a rule to a breakpoint.** "Wrap when wider than your own quadrant" survives a
   reworded label, a type-scale change, and a width nobody sampled. `@media (max-width: 360px)`
   encodes today's arithmetic and goes quietly wrong on the first edit to any of it.
2. **A legend belongs OUTSIDE its SVG.** Recharts' `<Legend>` reserves one row's height; a
   second row is painted on the chart. Ordinary DOM above the plot pushes it down instead —
   the position on screen is identical and the overlap becomes impossible rather than
   unlikely.
3. **Ask the DATA how often a collision happens.** Two of the four only collide on certain
   stocks — the target track on **15 of 837** at 375px — so the card is flawless on whichever
   one you happen to open, and the number is what tells you whether it matters.

**Critical:** the existing reference HTML is desktop-only. Mobile layouts are NEW and must be designed during the build — see roadmap.md for which screens need mobile-specific treatment.

**Mobile patterns:**
- Signed-in nav becomes a **bottom tab bar below 768px only** (simplify plan, Stage 1) — the
  same three destinations as the rail, from one list; `<main>` is padded by `--tabbar-h` so
  nothing sits under it. Pop-ups on a phone slide up from the bottom (`DialogSheetContent`)
- Tables: horizontal scroll OR collapse to cards (case by case)
- Multi-column grids stack vertically
- Tooltips become tap-to-reveal popovers (not hover) — ⚠️ and this is why an **icon-only rail**
  was rejected for tablets: its labels would depend on hover, on a device that has none

---

## 11. Loading & Empty States

### Loading

- **Page-level:** Skeleton shimmer matching the eventual content shape. Never a spinner blocking the whole viewport.
- **Chart-level:** Render an empty chart canvas with axis but no data, plus a small "Loading…" pill bottom-right.
- **Button-level:** Replace button text with spinner icon + disabled state.

### Empty (no data)

Pattern: icon (40px, muted stroke) + bold 14px title + muted 12px description + optional CTA.

Example from the reference:
> "No analysis run yet — Upload a CSV of tickers in the Run Analysis tab and your ranked results will appear here."

### Stock Detail null-render conventions (C-R2)

A systematic sweep (C-R2) fixed every Stock-Detail section's missing-data state to one
consistent, honest pattern. The rules:

- **Hide the whole card** when there is genuinely nothing to show: Analyst Targets,
  Short Interest, Earnings Performance (incl. when rows exist but carry **no actual
  EPS**), Company Overview.
- Otherwise show **one honest centred muted message** — never a half-empty card. News
  ("No recent news available."), Valuation ("P/E history is building…"), non-payer
  Dividend ("Does not pay a dividend…"), Quarterly Financials when the **selected metric**
  has no data (e.g. Gross Profit on a bank → "No Gross Profit data reported…"), Smart Money
  dual-empty (two graceful columns, chart skipped), Ownership partial ("No institutional
  holder data available.").
- **No lone "—" floating in an otherwise full card, and no all-dash grid.** A card whose
  every value would be "—" is replaced by a single message (e.g. Technical Levels with
  < 50 bars → "Not enough price history yet…").
- **Cycle unavailable for the chosen horizon** (the engine needs ~`lookback`+ bars; a
  short-history stock on the Long horizon can't compute one): show **one explanatory
  notice** ("Major Cycle — not available at this horizon…") in place of the rating
  badges / KPI / Verdict / Thesis, plus a matching note in the Scorecard section. This is
  **mirrored in the downloadable report** (`ReportDocument`) so the offline file behaves the
  same — the live page's notice lives in the detail `page.tsx`, the report's in
  `ReportDocument.tsx`.
- **Structurally N/A ratios are captioned, not just dashed.** Banks & REITs don't report
  Current Ratio / Debt-Equity / Interest Coverage → the dashed pills carry a caption
  ("…banks & REITs don't report them…"), mirroring the Scorecard's withheld-pillar note.
- Fixture-only edge states (0-bar / very-short history, single-analyst zero-range target,
  one-sided ownership, short-ratio-without-%) don't occur in the real universe (min history
  ~488 bars; every stock has fundamentals) but still degrade gracefully — eyeball them in
  the **local-only** `/dev-fixtures` gallery (git-ignored; see `web/.gitignore`).

### Error

Pattern: red-tint card + 16px title + body explanation + CTA to retry or contact support.

---

### The Articles index — BUILT 2026-08-29 (`/articles`, `/articles/[slug]`)

**Chosen from three directions drawn in the design artifact** (`claude.ai/code/artifact/fd8cbcdc`),
the same way the Learn index was decided. The owner took **A**; B (data-as-art) and C
(typographic) were deleted. Structure: **featured article · coming next · published list.**

⚠️ **THE COMPETITORS' LAYOUT IS THE WRONG ONE HERE, and the reason is volume.** Checked
directly: Simply Wall St (`/news`) and Motley Fool AU both run a flat vertical list, no
featured item, a thumbnail per row, 22 and 40+ to a page. Correct for them — they publish
dozens a day, so the reader's job is scanning. **We publish about four a month**, and that
layout at n=4 reads as abandoned. This is the trap the Learn index already documented:
*"a card grid needs roughly nine articles before it stops looking abandoned."* A **lead
article carrying real weight, then rows** reads as a front page at n=1 and degrades upward.

⚠️ **And no thumbnails, deliberately.** Every competitor leads with a picture. We have none,
each would be a cost we can never re-roll (§11, the Learn masters), and it creates a
permanent per-article obligation. **Numbers do the work images do elsewhere** — every
article here reports a measurement, so the finding is the art. Free, repeatable, and the
one thing on the page a competitor cannot copy.

| Element | Rule |
|---|---|
| Featured card | **The landing page's analyst briefing, REUSED** — the shared `.briefing` / `.bt` / `.btxt` / `.bp` components, not a copy. Owner: *"the same vibe like the analyst briefing in the landing page … that will look consistent."* Verified in-browser: all 11 card properties plus title, body and pill type computed **identical** to the landing's |
| The figure slot | The briefing's 56px score ring is replaced by the article's own figure. Same row, same `flex:none`, same gap |
| Figure optionality | **Optional by construction.** Owner: *"the article may or may not have any figures."* The figure is a flex **child**, so an article without one omits the element and the body takes the full width. ⚠️ Never a declared grid track — that is the `/learn` defect where a two-column track stayed declared with the image gone, leaving a 532px column beside 588px of empty page |
| Which article leads | **Declared, not dated** (`FEATURED_SLUG` in `lib/articles.ts`, owner instruction 2026-08-30: *"keep the featured article as is"*). It was `articlesNewestFirst()[0]`, which was the same thing while there was one piece; publishing four more would have moved the lead by arithmetic. Two reasons this is the right shape rather than a workaround — the lead card is the only place a **figure** is drawn and only the first piece has one (`FIGURES` is `Partial` on purpose), so a dated rotation would silently empty it; and a front page choosing its own lead is what a front page is. ⚠️ It falls back to the newest when the slug matches nothing, so `articles.spec.ts` asserts the declared slug **resolves** — otherwise a rename in one place produces a perfectly good page leading with the wrong article |
| Rows, not cards | A row costs one line per article, so the page never has a hole in it — the failure mode a grid has at small n |
| Row content | Date · title · **the article's FINDING**, not a summary. On this site the number is the thing worth scanning |
| Planned pieces | Recede by **WEIGHT and COLOUR, never `opacity`** — 400/`--text-muted` against a published row's 600/`--text-primary`. Same rule the Learn upcoming rows learned when `opacity:.7` rendered at 3.38:1 while the contrast guard read 6.81 (CLAUDE.md 11q). Verified: `byOpacity: false` |
| Chart legend | **HTML list under the plot — swatch, name, figures — never floating labels inside it.** The first version put "ASX 200" and "S&P 500" in the plot area where neither sat near its own line, and the owner could not tell which was which. Swatch colours are asserted against the line strokes so they cannot drift |
| Series colours | ASX `--brand-mid`, S&P `--text-muted`, TSX `#0E7C8B` — the Learn illustrations' established teal (§11). ⚠️ **None may be a DIRECTION colour**: green and red mean up and down everywhere else on this site and must not be spent on series identity. ⚠️ **The teal has an INK for its label** — `#0C6E7B`. This is `lib/ink.ts`'s rule applied to a series palette: a stroke has no contrast requirement, a 12px label has a 4.5:1 one, and `#0E7C8B` measured **4.45:1** on the briefing card's ground — five hundredths under, caught by the contrast guard the moment the page became measurable. It passes on WHITE (4.91), which is the trap the signed-in palette work already paid for: **measure a colour where it sits, and take a margin.** The ink clears 5.32:1 against the worst of the three grounds the label can land on |

**Heading and lead.** *"What's happening, and what it means"* over a lead naming all three
kinds of piece and reusing Learn's *"nothing you need an account to read."* ⚠️ Two earlier
drafts were rejected for leaning on **process** (*"the method shown, every figure sourced"*)
rather than telling the reader what they get — and for assuming the section is only
measurements, when it also carries market commentary and how-to pieces.

**The article page itself gets no new design** (owner, 2026-08-26): the live Learn article
pages already show it, so `/articles/[slug]` reuses **`ArticleDoc`** and **`LegalNotice`** —
same card, same `.doc-scale`, no third disclaimer copy.

⚠️ **Reusing it meant WIDENING it, not copying it.** `ArticleDoc` was typed to
`LearnArticle` and hard-coded the "Learn · <topic>" breadcrumb, the related list's
`learnPath()` and the closing invitation. It now takes a four-field `DocArticle`, a
`section` link and a `footerNote`, and both sections hand it their own. A second card
built to the same spec would have been a copy free to drift — and the drift would be
invisible, because both pages would go on rendering perfectly (11c).

---

#### What the BUILD had to change, and why — read before comparing against the artifact

Four deviations from the approved storyboard. None is a matter of taste; each was
forced by a rule the artifact's own preview does not have to obey.

| The artifact | The live page | Why |
|---|---|---|
| Featured title **23px**, rows 15.5px, findings 12.5px, chips 10.5px | `--pub-h` **17px**, rows and findings both `--pub-body` **13px**, chips `--pub-label` **12px** | The artifact is a PREVIEW carrying its own scale (36/26/20/17). The live public site has exactly one (24/17/13/12), and porting an artifact's pixel sizes literally is how the fourth type scale appeared on `/learn` (**11c-vi**). 23px would also have sat one point under the page's own h1. Title and finding are separated by **weight and colour** instead — the rule `/learn`'s article rows already state |
| Chart labels as `<text>` at 8–9px inside the viewBox | **HTML labels at 12px** over a `preserveAspectRatio="none"` plot | Text inside a scaled `<svg>` scales with it. Measured: 12.5 user units in a 300-unit box reads 12.5px on a desktop and **10.78px at 375px**, where the card's padding leaves the block 258.6px. **A floor that holds on one screen and not another is not a floor.** This is the pattern every Learn figure already uses, and its consequences follow — `vector-effect="non-scaling-stroke"` on every line, and HTML dots, because a `<circle>` under a non-uniform transform is an ellipse |
| Axis captions in spaced small caps | Lower case | Uppercase is ~28% wider. At 375px the plot is 86.6px across and the two captions, centred on points that far apart, **cleared each other by 0.48px**. Lower case makes them 72px and 62px, clearing by 16px on a phone and 58px on a desktop |
| Plot geometry as literal coordinates | Computed from the numbers | **11k.** The storyboard's `y="173.4"` was right on the day it was taken and silently detached from the data afterwards — the same defect as the landing's ruler markers. Change a figure in `SERIES` and the drawing, the labels and the `aria-label` all move together |

⚠️ **THREE LABEL COLLISIONS WERE FOUND BY MEASURING, AND NONE IS VISIBLE.** The end
labels of the two closest series cleared by 1.2px; the axis captions by 0.5px; the
deepest left-hand label sat 2.1px above the caption beneath it. Every one looked fine
in the browser and fine in a screenshot. `articles.spec.ts` now asserts a **3px
margin** between every pair of labels at three widths — a margin, not the absence of
overlap, because `> 0` scores a 1px accident as a pass (**11i-b**).

⚠️ **AND A CLASS-NAME COLLISION HID AN OWNER-REQUESTED CHANGE IN PLAIN SIGHT.** The
owner asked for space around the `·` in "26 August 2026 · 6 min read". The separator
span was named `.art-dot` — which is *also* the chart's end-point class in the same
stylesheet — so it inherited `position:absolute; width:7px; height:7px;
border-radius:50%` and rendered as a positioned circle contributing nothing to
layout. The padding had no effect at all, and nothing looked wrong: the `·` still
painted roughly where a reader expects one. ⚠️ **Three measurements disagreed with
each other before this was settled** — `getComputedStyle` reported the padding as
present, a `Range` over the text nodes returned overlapping boxes, and only a
controlled experiment (remove the padding, measure the line, restore it) showed the
width never moved. **A class name is an identifier; reusing one inside a single
stylesheet is a collision, not a shorthand.** The separator is now `.art-sep`, and
`articles.spec.ts` asserts it as the same experiment rather than as a geometry read.

⚠️ **Tables needed a component, and the Learn rule had to be re-decided rather than
inherited.** `learn/content.tsx` forbids `<table>` outright, correctly: `.reading` has
no table rules at all, so one renders as browser default in the middle of a designed
page. That is right for explainers, which do not need tables, and wrong for this
section, where reporting a measurement IS the job. So the styles are defined once
(`.art-table` in `articles.css`) and reached through
`components/articles/DataTable.tsx`; an article never writes its own. A numeric column
is **declared, not sniffed** — detecting digits would work until a piece printed "60"
as a company count in a text column, and the failure would be a subtly misaligned
table nobody reports.

⚠️ **AND A BARE `td` IN `globals.css` WAS REACHING INTO EVERY ONE OF THEM — found
2026-08-30.** The signed-in terminal's table styling includes an element selector,
`td { white-space: nowrap; font-family: 'JetBrains Mono'; font-size: 11.5px }`. An
element selector has no scope, so it applied to every data cell in every public
article: measured on the live first article, **every cell rendered at 11.5px** — under
the public site's own 12px reading floor — beside a row header at 13px. Two sizes in
one row, and a size the design system does not contain.

It survived the article's whole life because that piece's every non-first column is
`numeric`, and `.art-num` re-states the mono face, so the cells read as deliberate.
The three ranked tables added on 2026-08-30 are the first with a **text** column, and
the inherited `nowrap` is what pushed them off the side of the reading column. Same
shape as **11c-vii**: a component dropped into prose inherits whatever the page
stylesheet has to say about its tags — and nothing goes red, because a wrong font size
is a perfectly plausible font size. `.art-table th, .art-table td` now states its own
font, size and wrapping.

| Rule | Why |
|---|---|
| `wrapHeaders` on `DataTable` | Headers are `nowrap` by default, which is right at two or three columns and is exactly what puts a five-column table off the side. Measured: the ranked tables needed **689px inside a 614px** reading column, so a reader on a full desktop had to scroll sideways on the one table the piece exists to show. Wrapping the header costs one line of height. Body cells never wrap — a percentage split over two lines is unreadable, which is why `.art-num` keeps its own `nowrap` |
| ⚠️ The half-fix looked like the fix | `.art-table .art-num` is (0,2,0) and `.art-table--wrapth thead th` is (0,1,2), so the numeric rule **wins on class count**. The three text headers wrapped, the two percentage headers did not, and the table still ran off the side by exactly those two columns — rendering as a perfectly ordinary table. Only measuring `scrollWidth` against `clientWidth` per cell said otherwise |
| Column `width` on the ranked tables | `table-layout: fixed` is the only way to stop the browser spending 208px on a column holding `−48.0%`. Paired with `minWidth`, so a fixed table cannot be squeezed to nonsense on a phone — it scrolls inside its own wrapper instead |
| `alignRight` — alignment WITHOUT the figure face (owner review, 2026-08-30) | The last column of each ranked table sits right-aligned like the percentages beside it, so the table has **one clean right edge** rather than a ragged column hanging off the end: peak dates in the AU and US pieces, sector names in the Canadian one. ⚠️ **`numeric` would have been the wrong tool, and it is the obvious one.** It bundles four decisions — mono figure face, `tabular-nums`, right-align, `nowrap` — so reaching for it would have set `Sep 2025` and `Communication Services` in the FIGURE face, applied tabular figures to words, and forbidden wrapping on the one column that needs it. Alignment and typeface are two decisions; the opt-in carries only the first |
| The Canadian table has its OWN widths (5/29/17/21/28, `minWidth` 600px) | ⚠️ **Data, not taste.** Its last column holds sector NAMES where the AU and US tables hold dates: "Communication Services" needs **165px** against "Nov 2024"'s **76px**, so the shared 20% — 123px at the 614px reading width — broke TELUS's label over two lines and left "Consumer Cyclical" hard against the edge. Owner: *"it looks very squished"*. ⚠️ **The slack was never in the sector column.** Measured, every column's true need is `#` 27px · Company 176px · 1-year **101px** · best **123px** · Sector 165px — and the two percentage columns were holding **270px for content needing 61px each**, because each is bound by its HEADER (`Below its best since 2000` only fits two lines from 111px), not by `−35.8%`. Re-allocating from those numbers fixes it with margin everywhere. ⚠️ Shortening the headers would have been the easy fix and is refused for the second time in this table: they are the words the piece was approved with. ⚠️ `minWidth` is 600px and not 614px because a minWidth **above** the reading width makes the table scroll on a full desktop — the very defect `wrapHeaders` was added to cure |
| ⚠️ A cramped column is not an ERROR, which is why nothing caught it | The table rendered, scrolled correctly, clipped nothing and passed every other assertion in the file. It just looked cramped, and only a human reading the page said so. The guard therefore asserts the rendered **line count** of every body cell at the reading width — measured on CONTENT height, since a cell's 9px of vertical padding otherwise scores every single-line cell as two and reports a defect on every table in the section. Broken twice first: the sector column returned to 20%, and the Company column squeezed instead |
| ⚠️ Verified by measurement, because this table records the same trap one row up | `.art-table td` is (0,1,1) and sets `text-align: left`; `.art-table .art-right` is (0,2,0) and wins on class count. That is exactly the reasoning that produced the half-fix above, so it was checked by reading the **computed** `textAlign` off a rendered page rather than by counting selectors again. Guarded in `articles.spec.ts`, broken three ways first: `alignRight` deleted, the CSS flipped to `left`, and `numeric` used instead (which right-aligns correctly and fails on the mono face). ⚠️ **The first version of that guard's control was a nullity** — it asserted the registry still holds three ranked articles, which says nothing about whether a column is aligned, so deleting every `alignRight` would have measured zero cells and passed. The floor is now asserted on the cells actually measured |

---

### The Learn library — BUILT 2026-08-15 (`/learn`, `/learn/[slug]`)

**Chosen from three directions drawn in the design artifact.** The owner rejected a plain
themed list and chose **theme bands**: one illustration per topic, alternating left and
right, with the article titles listed beside it. Heading is the owner's — *"Before you buy
anything"*.

⚠️ **Direction B — a picture per ARTICLE — is the better browsing experience and was
deliberately DEFERRED, not rejected.** A card grid needs roughly nine articles before it
stops reading as abandoned, and the library has one. Bands never look half-built: another
article makes a list one line longer. Revisit at ~12 articles; the data shape supports it.

| Part | Spec |
|---|---|
| Index frame | `PageFrame width="wide"` + `.doc-scale`. Prose held to `max-w-[720px]` — the frame is wide for the pictures, not for the words |
| Article frame | `PageFrame width="prose"` (680px) + `.doc-scale`, in the same card as a legal document (`--radius`, 1px border, `--shadow-sm`, 30/32 desktop · 24/20 phone) |
| Type | **Identical to the legal documents** — 24 / 17 / 13 / 12 |
| Band | 2-col grid ≥1024px (`minmax(0,1fr) minmax(0,1.05fr)`, 30px gap), alternating via `lg:order-first` on odd bands. Single column below, **picture always first**. ⚠️ The grid track is **conditional on `theme.image`** — see the warning below |
| Topic image | **1600 × 1000 (16:10)** PNG in `public/learn/`, cropped from a 4K generated master (§11 above; the masters are outside git and cannot be regenerated). `LEARN_THEMES[].image` is **optional**; a topic without one drops the second column and holds the header's 720px measure. ⚠️ `sizes` states **560px**, not 532 — the grid is `1fr / 1.05fr`, so the columns measure 531.7 and 558.3 and the bands alternate. `sizes` is a promise about the LARGEST box, so it takes the wider one; claiming 532 handed a 532px file to a 558px box (a ~5% upscale, soft on non-retina) |
| Figure labels | Every piece of text inside a figure's drawing is compared with every other, on every article, at six widths — `learn.spec.ts`, "no two labels overlap". ⚠️ It replaced three narrower checks (marker-vs-marker on the analyst figure, tick-vs-tick on two others) that were each blind to the defect actually shipping: "Lowest $82" sat on the "$80" **axis tick**, 12px of overlap at every width including 1280, for the life of the figure. A guard scoped to one KIND of label is as narrow as one scoped to one page. ⚠️ **It asserts a MARGIN of 2px, not the absence of overlap** (CLAUDE.md 11i-b): `> 1` passed anything that merely failed to touch, and this suite went green on Windows while CI failed by **2px**, because Linux gives the same font slightly wider glyphs. The library clears 2px everywhere by at least 3px, measured. ⚠️ Two lines of ONE label touch by design, so a wrapper carrying **`data-label-group`** tells the guard they are one thing — the analyst markers and the rating figure's pillar rows both need it. Without that, the margin rule flags correct behaviour, which is how a guard gets deleted |
| Plot gutter | Every drawing sits inside **`Plot`** (chartPrimitives): an outer box carrying **`AXIS_GUTTER_PX` = 44px** on the left for the axis labels and **`PLOT_RIGHT_PAD_PX` = 22px** on the right for half of a label centred on the final point, and an inner box that is the plot. `rx()` spans the whole inner box. ⚠️ Both pads were **viewBox units** until 2026-08-21 — a percentage of whatever the panel measured — which is right at 375px and wrong everywhere else: the left one held a 29px number in **172px** of margin at 1280px, so every chart began a sixth of the way in from its own card, and the right one was 10px on the dip/correction figure's half-width panels, where the "today" label duly hung 5px outside the drawing. **A gutter exists to fit a label, and a label does not get wider when the screen does.** ⚠️ **Two boxes, not one:** an absolutely-positioned child lays out against its ancestor's *padding* box, so padding alone leaves `inset-0` spanning the gutter. ⚠️ **Every overlay must be inside the same `Plot` as the drawing it annotates** — the dividend figure's shared time axis is a sibling of its two panels, so when they moved inside the gutter it stayed at the card edge and each year marker sat 44px from the data it labels, still rendering perfectly (11c-iv again). ⚠️ **A pad is also a height change**: narrowing the box shortens it through the aspect ratio, and the price panel's four axis labels closed to 2px apart as a result — a stack of labels is a pixel requirement that anything touching the box's WIDTH can break |
| Axis labels | Right-anchored to the axis, `AXIS_LABEL_GAP_PX` = 8px, in `AxisLabels` / `XTickRow`. ⚠️ They were `left: 0` until 2026-08-21, which pins a label's *start* and lets its end land wherever the text runs out — so the distance to the axis was a side effect of how many characters the number had: **57px on nine figures against 12px on two**. ⚠️ The offset is a **margin, never padding**: `getBoundingClientRect()` includes padding, so a padded gap reads to every measuring tool as a label flush against the plot. ⚠️ Tick marks are **HTML** (`stub` on `AxisLabels`), not a `<line>` at `PLOT_L - 2` — that x is off the viewBox now the plot starts at its own left edge, and would be clipped silently rather than drawn short |
| Labels on a plot | **Nothing is ever drawn behind a label, and no label leaves its plot.** A halo — the panel's ground painted behind the text — was built and rejected on sight: it interrupts the very curve the figure is about, and on `dip-correction-crash` it erased a length of the dashed rule the figure exists to explain. So does a rule computing which side of a point has free space: it worked, went stale-prone, and swapped one collision for another. **The fix belongs upstream** — shape the paths so troughs are separated (`indexGeometry.ts`), give a narrow screen more plot HEIGHT, and where a phrase will not fit at all, give it a **short form below `sm`** (`PinnedLabel`'s `short`, and the dividend figure's crossing label). If a label has nowhere to go, the figure is too busy; that is information, not a styling problem. Guarded by `learn.spec.ts` **"no chart label hangs outside its own plot"**, which bounds each side by its own allowance — **zero into the left gutter, `PLOT_RIGHT_PAD_PX` on the right, read off the element rather than hard-coded**. ⚠️ Its first version allowed 4px of slack so an end label could overhang, and 4px is exactly what let the real defect through: the dividend label escaped by **3px** and CI still failed. **A guard's slack is where its defects live** |
| Annotation rules vs prose | **A rule drawn across a figure may cross the drawing and never the words.** The limits figure's dashed "today" line ran the full height of the panel, so it struck through three row headings and three notes; the owner read it as a print defect (2026-08-22). The halo that would hide it is already rejected (row above), so the rule is drawn in **segments, one per bar track**, and the axis label carries the meaning at the bottom. ⚠️ **Segmenting creates a second way to be wrong that a single line could not have:** three dashes at three x positions read as noise while every other assertion still passes. `learn.spec.ts` therefore asserts both halves — every segment shares one x to within 0.5px, **and** no segment's x falls inside any text rectangle in the drawing. Both were broken on purpose and named the real defect |
| Two labels on one row | Where a figure puts two labels on the same row, **horizontal distance between their anchors is the only thing keeping them apart** — there is no second row to fall back on, so the clearance is measured at 360px, not assumed at 1280. The analyst figure's "Today" and "Average" were on two rows until the owner asked for one (2026-08-22). ⚠️ **The obvious lever is the wrong one.** Widening the gap by moving one endpoint — raising the consensus target from 124 to 136 — bought 12px and silently changed what the figure claimed: consensus upside went 24% → 36% against an unchanged 96% spread, so the picture argued 2.7× where the prose argues 4×, and the spread guard went red. **Take the room from the LABEL, not from the data**: "Average target" (91px) became "Average" (52px), which also made it the third one-word position name beside "Lowest" and "Highest" |
| Heading and its note | In a figure whose rows are labelled, the bold heading and the sentence explaining it sit **together, above the drawing** — never with the bar between them. Owner feedback, 2026-08-22: separated, they read as two unrelated pieces of furniture rather than a caption and its subject |
| Year markers | `yearTick()` in `chartPrimitives`, never a local template. Singular at one, and **never `3y`** — a digit butted against a letter is the shape of a lost JSX space and the run-on guard cannot tell one from an axis label. Three figures grew a year axis in one week and the second printed "1 yrs" |
| Figure lists | Any `<ul>`/`<ol>` inside a `<figure>` wears **`.figure-list`** (`.reading ul.figure-list`, specificity (0,2,1), the same shape as `.heading-flush`). ⚠️ Added 2026-08-20 after the limits figure was measured: `.reading ul` sets `padding-left: 1.35em`, so every bar inside the list started **17.55px** right of where its own percentage said, while the dashed "today" rule — a sibling outside the list — kept the full width. The one line that figure exists to draw sat 17px from the bar it marks. Nothing errored and the offset read as a deliberate gap; every other figure's list had the same inset and only got away with it because nothing was aligned to them. Guarded by `learn.spec.ts`, which asserts the computed padding is 0 **and** that both rows meet the rule |
| Article row | Title `--pub-body` semibold; reading time `--pub-label` in JetBrains Mono, `--text-secondary`. Title and blurb are the SAME size — weight and colour separate them, not a 1px step |
| "Coming soon" row | Same row shape, `--text-secondary` at **full strength and normal weight**, **no `<a>` anywhere in it**. Announced titles live in `LEARN_THEMES[].upcoming` as plain strings — see `data-contracts.md` §7b. ⚠️ It was `--text-secondary` at **70% opacity** until 2026-08-17, which rendered at **3.38:1** against a 4.5 floor — and the contrast guard scored it 6.81, because it could not see `opacity` at all (CLAUDE.md 11q). **Recede with weight and colour, never with transparency:** a token can be measured, an opacity could not |
| Topic number (`01`/`02`/`03`) | `--pub-h` — the **same size as the heading beside it** (owner, 2026-08-17). It was `--pub-label` against a 17px title and read as a superscript rather than as part of "01 Falls and recoveries". JetBrains Mono (it is a value), `--brand-mid` at full strength — **not black**, which would compete with the title. Carries `.heading-flush` on the `<h2>`; see the heading-rhythm note below |
| Topic pill | `--pub-label` **12px, which is a FLOOR and not a preference** — `contrast.spec.ts` enforces it and this element was already raised from 11px once. Asked to make it smaller (2026-08-17), the answer is that it cannot be; it was made *quieter* instead — semibold rather than bold, `px-[8px] py-[2px]` rather than 10/3 — and reads smaller anyway now the number beside it is 17px |
| Article answer block | Tinted panel: `--bg-stripe`, 1px border, `border-left: 3px var(--brand-mid)`, `--radius-sm`, 14/12 padding, text at **body size** in `--text-primary`. ⚠️ It was a bare 2px rule around `.lead` (17px) and the owner's note was that it "reads too big". The instinct to reach for a size between 17 and 13 must be refused — the public site has exactly FOUR sizes and inventing a fifth is how the stray scale appeared (11c-vi). **The emphasis moved off the type and onto the container.** Deliberately the same device the Methodology modal uses on Stock Detail, so a reader meets one pattern, not two |
| Count pill | `--pub-label`, `--brand-light` fill, `--brand-light-border`. States what is **readable** — "1 article", or "Coming soon" when nothing in the topic is written yet. Never counts promises |
| Article answer | `.lead` (17px) in a `border-l-2 --brand-mid` block, directly under the h1 and **above** the disclaimer |
| Disclaimer | `LegalNotice` — the same component the legal pages use, so the sentence exists once |

⚠️ **No placeholder boxes for a missing image, deliberately.** A dashed "1600 × 1000 goes
here" panel is exactly the kind of thing that reaches production because everyone assumed
somebody else would spot it — on the page whose job is to make a stranger trust us. The
band degrades to text instead.

⚠️ **And that degradation did not work for the first day it existed (fixed 2026-08-16).**
The two-column track was declared **unconditionally**, so a topic with no picture kept both
columns and its text landed in the first: measured at 1280px, **532px of content beside
588px of empty page**, on every band. `lib/learn.ts` had documented the opposite from the
day it was written. Nothing errored, typecheck was green, and below 1024px it looked
perfect because there is only ever one column there. **An absent grid child is not a fault
— it is a hole, and a hole renders.** Graceful degradation is a claim about rendered
output, so it is only ever established by rendering it. Guarded twice in `learn.spec.ts`:
one test measures every rendered band, and one asserts in the source that the track is
governed by `theme.image` — the second is not decoration, because no topic without a
picture is currently rendered, so it is the only half that can see a revert.

⚠️ **Two of the first values broke the 12px floor** (`--rd-micro` is a FLOOR on a reading
page, not a suggestion): the count pill and the reading time were 11px. `contrast.spec.ts`
enforces it, so these fail the build rather than merely looking small. A third value —
the topic blurb — had landed exactly ON the floor via `.small`, which under `.doc-scale`
maps to `--pub-label`. Right for a date stamp, wrong for a sentence somebody reads to
decide whether a topic is for them.

> #### The fourth type scale, and how it got there (2026-08-15)
>
> The owner said the Learn pages "looked inconsistent". Measured at 1280px on the built
> pages, they were right, and it was structural rather than cosmetic:
>
> | Page | h1 | h2 | lead | body |
> |---|---|---|---|---|
> | `/learn`, `/learn/[slug]` | **36** | **26** | **20** | — |
> | `/terms` | 24 | 17 | — | 13 |
> | `/contact`, `/pricing` | 24 | — | — | 13 |
> | `/` | 50 | 34 | 18 | 12.5 |
>
> Crossing from `/contact` into `/learn` was a **50% jump in heading size** for no reason a
> reader could perceive.
>
> **Cause: the scale was welded to `.legal-layout`**, the class that also builds the legal
> contents-rail grid. A document wanting the scale without the grid could not have it, so
> the Learn pages fell back to `.reading`'s own 36/26/20. Nobody wrote anything wrong —
> `.reading` is the correct default for a long page, and the legal pages had opted out
> through a class the new pages had no reason to wear. **CLAUDE.md 11c-iv: the rule existed
> and one of its consumers never received it.**
>
> Fixed by extracting **`.doc-scale`**. It uses element selectors as well as the `.doc-*`
> helpers, because an article body is authored as plain `<h2>` — prose in a content file
> should not have to know the design system's class names.
>
> ⚠️ **This reversed an earlier decision of mine**, which had argued an article is read top
> to bottom while a legal page is scanned, so it should keep 17px. Sound in the abstract;
> what it produced was the table above.
>
> ⚠️ **Open, and the owner's to decide: 13px is small for 900 words of newcomer prose.** The
> fix is to lift `--pub-*` one step, which moves the legal pages, the auth cards and the
> articles **together**. An article page does not get to opt out on its own — that is
> exactly how the fourth scale appeared.

### h3 in the document scale — FIXED 2026-08-19

The document scale is **24 / 17 / 13 / 12**, and until this date `.doc-scale` set **both**
h2 and h3 to `--pub-h` (17px). The base `.reading` scale never did that — there h2 takes
`--rd-h2` and h3 the smaller `--rd-lead` — so the document scale was the anomaly.

⚠️ **It went unnoticed because no `.doc-scale` page had ever used an h3.** All three legal
pages are h2-only (verified: zero `<h3>` in `terms`, `privacy`, `disclaimer`). The first
Learn article to need subsections became the first consumer of a rule written for documents
that never had any — CLAUDE.md 11c-iv again.

**The symptom was the invisible kind.** Eight h2s and four h3s rendered at the same size,
the same colour and the same 29.75px above, separated only by 700 vs 600 weight. Every size
was still on the scale, so the type-scale guard passed and an audit of *sizes* reported the
page clean. The owner read it and said the sizes looked wrong; only comparing headings
against each other showed why.

| | Was | Now |
|---|---|---|
| h2 | 17px / 700 / mt 29.75 | unchanged |
| h3 | **17px / 600 / mt 29.75** | **13px / 700 / mt 20.8** |

⚠️ **No fifth size** (11c-vi). h3 takes `--pub-body`, which the body already uses, and earns
its heading role from weight 700 and from being a block — `strong` is 600 and inline, so the
two cannot be confused. The step is 17 → 13, the same direction the base scale steps.

⚠️ **The margin steps too, and that is half the fix.** A subsection belongs to the section
above it and should sit nearer to it than a new section does. Spacing carries hierarchy at
least as much as size.

⚠️ **The legal pages are byte-identical after the change** — measured, not assumed: `/terms`
reports the same 24×1 / 17×20 / 13×37 / 12×25 before and after. Guarded by
`learn.spec.ts`, which asserts the *relationship* (h3 smaller than h2, and tucked closer)
rather than either number, so it survives a future retune of the scale. Broken on purpose:
reverting h3 to 17px fails with *"subsection headings render at 17px and section headings at
17px."*

### Figures inside an article — `components/Figure.tsx` (2026-08-19)

> ⚠️ **Owner redirection, same day, and it improved the work.** The first pass drew
> these as price-line schematics of my own invention. The owner's note was *"can't you
> draw a similar graph shown in the stock detail page for this? this will be more clear
> that way"* — and it is, for a reason worth keeping: **the article teaches a term the
> reader will next meet inside the product, so the picture that teaches it should be the
> picture they will see.** That is CLAUDE.md 11m applied to an explainer rather than to a
> marketing page. The two schematics are now drawn in `DrawdownOverlay.tsx`'s idiom — the
> fall hangs BELOW a 0% line, `#1E5CB3` curve, the same red tint, a gold `Avg` rule and a
> firebrick `Low` rule — and the rolling-peak maths is a port of that component's own
> `computeDrawdown`.
>
> ⚠️ **Ported, not imported, and the cost is named.** The real overlay is `'use client'`
> on `lightweight-charts` and eats `PriceBar[]`. Importing it would put a charting library
> and a hydration cost on a prerendered public page and leave a no-JS reader with nothing.
> So the formula is duplicated and `learn.spec.ts` pins the copy to the independently
> derived percentages, which is the 11c-iii discipline: where you must duplicate, make a
> test hold the two together.
>
> ⚠️ **It also fixed a real defect.** The owner's other note — *"negative should be down
> not up"* — was correct. The price line was oriented properly, but each percentage sat on
> a rule at the PEAK, so a negative number floated at the top of the chart while the fall
> ran downwards. In drawdown space the direction stops being something to remember: zero is
> the top of the box and a fall has nowhere to go but down. **Measured, not assumed:** all
> four drawn curves have zero points above their zero line, with a control confirming the
> probe catches a forced violation.
>
> ⚠️ **And the schematic's own history had to get richer.** The product overlays "Avg" and
> "Low", and those say nothing when a stock's falls are all the same depth — the first path
> gave Avg −31.0% against Low −32.0%, two rules a millimetre apart. The stretch before the
> zoom window now carries several falls of different depths (Avg −28.7%, Low −35.6%), while
> everything from the zoom boundary onwards is byte-identical so the prose example
> ($100 / $90 / $80) still matches the picture.

The drawdown article needed three diagrams, and the decision worth recording is that
they are **hand-authored SVG and HTML, not generated pictures**. Three reasons, each
learned here rather than assumed:

1. **Generated images cannot draw exact geometry.** §11 already records that four
   candidates came back *with no share price falling in any of them*. Every figure this
   article needs is precise — a specific path, specific peaks, measured distances.
2. **Generated attempts produced a compliance problem** — green/red arrows, embedded
   text and "PROFIT INCREASE" beside coins, on a not-financial-advice product (#24).
3. **A picture per ARTICLE is a deliberate deferral** ("revisit at ~12 articles"), and
   commissioning one now would reverse an owner-level decision by the back door.

Cost: **$0**, reproducible, editable in seconds, and testable — none of which is true of
an irreproducible 4K master.

| Rule | Why |
|---|---|
| `Figure` owns the shell — framed panel, optional legend, caption | `CycleDiagram` invented this shell and three more figures needed it. Four copies of "what a figure looks like" is 11c waiting: one gets improved, the others quietly do not, and every figure still renders |
| `caption` is a **required prop** | A diagram with no caption is the accessibility failure that looks perfect in review — sighted readers infer the point, everyone else gets nothing |
| Legend **below** the drawing, never inside | In-chart captions cleared the price line at one aspect ratio and collided at another; keeping them legible meant hand-tuning per breakpoint, i.e. a second copy of the layout |
| **Server components. No interactivity** | A toggle would ship JS and a hydration cost on a page whose speed was bought by prerendering, and a no-JS reader would lose the figure entirely. These are schematics — there is nothing to explore |
| Schematic, never a plausible chart | No ticks, no dates, no dollar axis (#24). A realistic line reads as a real security's history and implies a claim we do not make |
| Labels are **HTML**, never SVG `<text>` | SVG text scales with the viewBox: a 12px label in a 680-wide drawing is ~6px on a 375px phone. Same reason the "today" marker is an HTML dot — `preserveAspectRatio="none"` distorts shape, and `vector-effect` rescues stroke width only |
| On-chart labels **hide below `sm`**; the legend carries them | Measured: at 375px both schematics correctly show zero labels and the legend carries 2 and 3 percentages respectively. Progressive disclosure, not a second diagram |
| One `INSET` constant governs SVG geometry **and** the HTML overlay | Otherwise the marker sits a few pixels off the line it marks — which reads as a rendering glitch rather than a bug and survives review indefinitely |

⚠️ **The two schematics are ONE path, and the second is DERIVED from the first**
(`drawdownGeometry.ts`). The article shows the same imaginary stock zoomed in and pulled
back, and the argument depends on those being the same stock. Two hand-tuned paths would
make that a promise nobody checks — nudge one, the other stays put, both still render,
and the figures quietly describe different companies (11c-iii). **Every percentage is
computed from the path too**, so a label cannot contradict the line beside it.

⚠️ **The module hands components NAMED LANDMARKS, not an array to index into.** The first
version reached for `ZOOMED[3]` to find the last local top — correct until somebody adds
a vertex, then silently the wrong point, with no error and a plausible picture.
`recentView()` finds it by what it *is* (the highest price after the trough).

⚠️ **A colour that draws a LINE is not automatically a colour you can WRITE in.** WCAG
asks **3:1** of a graphical object and **4.5:1** of text, so `--brand-bright` is fine as a
1.5px dashed rule and fails as a 12px label — measured at **3.85:1** on `--bg-stripe`,
caught by `contrast.spec.ts` on the first full run, not by looking at it. Each horizon
therefore carries two colours: `color` strokes the line, `ink` writes the label one shade
darker. This is CLAUDE.md 11l from the other side — there, one function could not answer
both "what colour is this?" and "what can sit behind white text?"; here one colour has to
identify a line *and* be read as a word, and only one of those clears 4.5.

⚠️ **A THIRD instance of the same mistake, and it is the rule now: `--brand-bright` is a
DRAWN colour, never a written one.** It had been the hover colour for every prose link on
the public site — `.reading a:hover` plus twelve Tailwind utilities across the auth forms,
`PremiumLock`, `SelectedTickers` and `CsvImport` — so pointing at a link handed the reader
its *least* legible form: 6.49:1 at rest, **4.03** hovered on white and **3.64** on the
striped index rows. **Text hover on this site DARKENS**; `--brand-deep` is 11.2 on white
and 10.1 on the stripe, and the same substitution had already been made on `.adv-toggle`
two days earlier without anyone grepping for the other consumers (CLAUDE.md 11c-iv).
Measured across all 31 public pages on 2026-09-12; nothing else writes in brand-bright.

⚠️ **A figure drawing REAL data reads it, never types it.** Figure 3's three values come
from the nightly snapshot, and its bar widths derive from the same values as its labels —
measured at 375px, `fill/track` equals `pct/deepest` to three decimals on all three rows,
so the caption's "the bars share one scale" is verifiably true rather than merely
claimed.

### The shared chart furniture — `components/learn/chartPrimitives.tsx` (2026-08-19)

Extracted when the second article ("Dip, correction, crash") needed the same axis frame,
palette, zero line, dashed level rules and "today" dot. Copying them would have been the
cheapest thing to type and exactly the defect 11c names: two sets of chart furniture
drifting apart, so the pictures teaching a reader what our product looks like slowly stop
agreeing with each other, with every version still rendering perfectly.

⚠️ **`TodayDot` takes an optional `id`, and that is not decoration — it makes the dot
MEASURABLE.** A guard that measures the printed label instead is measuring something that
is `display:none` below `sm`, and a hidden element reports a zero-sized rect at the
document origin: a confident number about an element nobody can see (14g in miniature).

### Two panels, ONE scale — the comparison figure (2026-08-19)

`TwoRecordsFigure` shows two imaginary companies **at the identical depth** so their own
records can disagree about what that depth means. Three things make that claim true rather
than merely drawn:

1. **Today's fall is constructed, not tuned.** `endingAt()` solves the final vertex against
   the trailing-year peak, so both panels land on `TODAY_PCT` by arithmetic.
   ⚠️ Its first version took the peak from `peakYFrom` (which walks path *vertices*) while
   the curve is built by *sampling* — the high at x=68 fell between samples at 67.5 and
   68.33, so one panel drew **−23.5% under a label reading −25%** beside a panel at exactly
   −25%. A comparison figure whose halves are not comparable, and nothing errored. The
   target is now solved against the same function that draws the curve (11c-iii).
2. **One vertical scale across both panels.** Given its own axis each panel would fill its
   own box, the markers would land at different heights, and the argument would evaporate
   while both panels still looked beautiful. Guarded by measuring the two dots.
3. **Every other number is derived** — each company's average fall and deepest-before-today
   come from `seriesStats` over its own curve, and the article's prose renders those same
   values, so reshaping a path restates the sentence instead of contradicting the picture.

⚠️ **The markers show on phones here, unlike the drawdown article's** (`hidden sm:block`
there). The number *is* the argument in this figure, and hiding it left a phone reader with
two dots and no way to see they match. It shifts to the left of the dot below `sm`, because
centred it overhangs a 269px panel by ~6px.

### Candlesticks in a Learn figure — 52 weekly candles (2026-08-19)

`WeekHighFigure` is the only Learn schematic drawn as candlesticks, at the owner's
direction, and it is the better picture: a candle draws the article's whole distinction
by itself. The **body** is open-to-close, the **wick** is everything traded, and the
quoted 52-week high and low are the tips of two wicks that no close ever reached. A line
chart could only assert that in a caption.

**The palette is the product's**, lifted from `components/stocks/PriceChart.tsx` rather
than chosen here — `#228B22` up, `#B22222` down, `#006400` / `#8B0000` for wicks and
borders — because a reader who signs up meets that chart (11m).

⚠️ **Weekly, not daily, and the granularity IS the readability.** 260 daily candles in a
570px panel is ~2px each and ~1px on a phone: a smear. One candle per week gives exactly
52 of them, which is literally the window the article is about — measured at **11px per
candle at 1280px and 2.5px at 375px**, with wicks visible at both.

⚠️ **Two tuning faults, both found by measuring rather than looking.** (i) The first
version put the up-spike where an ordinary week already held the high, so both extremes
landed in the same week and the gap collapsed to **0.78%** — about two pixels, with the
markers overlapping. (ii) The down-wick was first placed mid-range, where an *ordinary*
week's wick still set the 52-week low: the figure was correct and demonstrated nothing.
**An extreme has to be made by an extreme**, which is now asserted rather than eyeballed.

⚠️ **Labels anchor to their RULE, not to their marker.** The two extremes fall at opposite
ends of the plot, so a label pinned to each marker puts one hard against the right edge at
narrow widths. Anchored to the rule, both stay inside the panel at every width and the
rule carries the eye across to the wick that set it.

### The Learn illustrations — REGENERATED 2026-08-16

Three topic pictures, one per band. **Generated on `google/gemini-3-pro-image` ("Nano Banana
Pro") at 4K via Vercel AI Gateway**, then cropped to the shipping size.

⚠️ **This replaced a hand-authored SVG set built earlier the same day.** The owner's brief
was a picture in the register of a reference image they had generated themselves —
populated, atmospheric, human — which is not what hand-drawn geometry produces. The SVG set
was accurate and lifeless; the section below used to describe it, and every value in it was
correct and is now historical.

| Rule | Value |
|---|---|
| Master | **5056 × 3392 lossless PNG** in `reference/learn-masters/` — gitignored, ~47 MB, **irreplaceable** |
| Shipped crop | **1600 × 1000 (16:10)**, identical on all three. Three bands stack down one page; one odd shape makes a different band height |
| Ground | Deep navy mass carrying **stepped horizontal strata** — flat contour bands, crisp straight edges, each a step lighter than the one below |
| Accent | `#0E7C8B` teal — **every share-price line, always** |
| Warmth | Gold, **lit windows only**. Never a teal window |
| Figure | A small navy-suited person **seen from behind**, in all three. The recurring human anchor |
| Words | **None.** Text in an image is unreadable at 335px, invisible to a screen reader, and stale the moment a heading is reworded |

**Two semantic rules hold the set together.** *Teal is always the share price; navy is
always the company.* And **no green, no red anywhere** — the product tints a **deeper**
price fall *green*, because deeper is more cyclically favourable, so a picture using the
conventional green-up/red-down would contradict the tool one click away. It is also the one
colour pair a colour-blind reader cannot separate. **No arrows**, either: an arrowhead is
the visual grammar of a forecast, and this product does not forecast.

⚠️ **THE MASTERS CANNOT BE RECREATED, and that governs every decision about them.** The same
prompt returns a *different* picture — different skyline, different valley shapes, a
differently posed figure. The prompts are stored beside the masters and document *intent*;
they are not a recipe for getting these images back. Two consequences that have already
bitten: **render at the maximum size you will ever need** (4K is the Gateway's ceiling — no
model there offers 8K), and **fix colour by correcting the file, never by re-rolling.**

⚠️ **FOUR PROMPT INSTRUCTIONS ARE LOAD-BEARING.** Each was learned from a roll that failed
without it, and each fails *silently* — the picture comes back plausible and wrong:

1. **"SOLID FILLED SHAPES … absolutely NOT line art, no thin stroke outlines."** Without it
   the model returns white boxes with teal outlines — a visibly different illustrator from
   the rest of the set.
2. **"PLAIN LINES with blunt flat ends — no arrowheads, no pointed tips, no triangles."**
   Saying *"no arrows"* is **not enough**; it drew arrowheads anyway. The prohibition needs
   a positive description of what the ending *is*.
3. **"at least three times taller than it is wide"** for towers. *"Tall office building"*
   yields squat six-storey blocks.
4. **"the ground surface is completely plain — no plazas, no steps, no trapezoids"**, stated
   **separately** from the strata. ⚠️ And do not then also say *"stepped bands"* in the same
   paragraph: image 2 shipped with a physical stepped plinth because the brief asked for
   both, and the model resolved the contradiction by building stairs.

⚠️ **Describe the SCENE, not the LAYOUT.** Image 3 kept coming back with a hard vertical
seam at exactly 50% because the brief said *"left side … right side"*. Told there are two
sides, the model draws the border between them. Rewritten as **one continuous landscape in
thickening fog**, never naming a region, the seam fell from Δ3.23 to Δ0.51 against a 0.25
baseline.

⚠️ **Match the pale areas to `--bg-page` `#F0F4F8`, and measure it.** Image 3 is the only one
with a large flat pale area meeting the page, and at RGB distance **16–21** it read as a
panel sitting *on* the background rather than part of it — where images 1 and 2 sit at 4–6
and 11–13. Corrected with a **lightness-weighted** shift of `(+16, +4, −3)`: full strength on
the background, zero below L=0.72, so the navy and teal came out byte-identical (asserted,
not assumed). Right edge now measures **1**.

⚠️ **A composition approved on the cheap model is not guaranteed by the expensive one.**
Drafts ran on `gemini-3.1-flash-image-lite` ($0.034, ~4s); finals on Pro ($0.24 at 4K).
Pro **reframed image 2** and ran both price lines off the top edge — two teal pipes hanging
from the sky, the fall invisible, the picture's whole argument gone. Always re-verify the
finals; the draft only settles the idea. *(And check the uncropped master before blaming
your own crop — that was the first thing ruled out.)*

⚠️ **Neither Canva nor an image generator could produce the ORIGINAL geometric set**, which
is why it was hand-drawn: Canva's generator arranges layouts and cannot be handed geometry,
and four candidates came back with no share price falling in any of them. The owner's own
generated attempt had the right *composition* — and doors and windows, which is what turns a
stack of slabs into a building — but shipped green/red arrows, embedded text, and "PROFIT
INCREASE" beside piles of coins: a compliance problem for a not-financial-advice product
(decision #24) rather than a matter of taste. **The composition was adopted; the execution
was rebuilt** — first as SVG, then, with the house style above pinning the palette and the
bans, as generated artwork that keeps the compliance posture intact.

## 12. Animations

Subtle, fast, purposeful. No bouncy easings.

| Transition | Duration | Easing |
|---|---|---|
| Hover state changes | 150ms | `ease-out` |
| Card fade-in on mount | 250ms | `ease-out` |
| Modal open/close | 200ms | `ease-in-out` |
| Tab switch | 0ms (instant) | — |
| Chart updates | 300ms | `ease-out` (built into chart libs) |

Use `prefers-reduced-motion` to disable on user request.

### The three Learn skies — and why image 3 is the UNTOUCHED original (2026-08-18)

All three illustrations share one sky family: a cool blue-white. The measurement is
the **blue cast**, `B − R` on the sky band, plus that sky's distance from
`--bg-page` (`#F0F4F8`):

| Image | Sky | Blue cast | Distance from page bg | Provenance |
|---|---|---|---|---|
| 1 · Falls and recoveries | `#ECF5F9` | +13 | 4 | untouched |
| 2 · Judging the business | `#E6F0F9` | +19 | 11 | untouched |
| 3 · Using MajorCycle | `#E2ECF6` | +20 | 16 | **untouched** |

**All three are now the raw generated images. No colour editing survives on any of
them, and that is the point.**

⚠️ **The history is worth keeping, because two edits were made and both were wrong.**
On 2026-08-16 image 3's background was shifted toward `--bg-page` because it read as
a visible panel on the page. That shift also **stripped its blue** — it went to
`#F1F0F3`, a cast of **+2** against its siblings' +13 and +19, i.e. grey. No guard
covers image colour, and each picture looks fine *on its own*; the owner found it only
by comparing the three. On 2026-08-18 it was re-tinted to image 1's exact sky, which
fixed the colour and cost a little fidelity (193 of 31,717 distinct colours, 0.6%) for
a defect that was mine to begin with.

**The owner's call, and it was the right one: put the original back.** The shipped
crop is recoverable from the master exactly — `extract({ left: 0, top: 116, width:
5056, height: 3160 })` then `resize(1600, 1000)`, established by scoring three
candidate crops against the shipped file on dark pixels only (centred **0.83** mean
absolute difference out of 255, against 23.5 top-aligned and 12.8 bottom-aligned). So
image 3 is now regenerated straight from `reference/learn-masters/`, never
colour-edited and never re-encoded from an edited file. At +20 it sits **closer to
image 2 (+19) than any edited version ever did.**

⚠️ **The residual, accepted knowingly:** image 3's sky is 16 from `--bg-page` against
image 2's 11, so it has slightly more edge against the page than its siblings. That is
the thing the 2026-08-16 edit set out to remove, and two attempts at removing it cost
more than it did. **Fidelity beat blending.**

⚠️ **If any of these is ever regenerated or re-edited, re-measure all three skies and
compare them TO EACH OTHER.** A single image that looks right in isolation is exactly
what this defect looked like for two days.

### Scroll-reveal on the landing page — BUILT 2026-08-15

Three moments, all on `/`, all specified by the approved storyboard: the **ruler fills**
grow from 0 to their real width, the **Opportunity Map bubbles** fade in, and the
**briefing ring** sweeps to its arc. `components/landing/LandingMotion.tsx` (client) runs
one `IntersectionObserver` at `rootMargin: '0px 0px -12% 0px'` and **only ever adds** the
`.in` class — it never removes one, so nothing can re-hide as you scroll back up.

⚠️ **The server renders the FINAL state; JavaScript arms the initial one.** `LandingMotion`
sets `data-motion="on"` on the `.lp` root, and every "hidden" rule is scoped behind it:

```css
.lp .ruler-fill                          { width: var(--w, 0); }   /* final */
.lp[data-motion] .ruler-fill:not(.in)    { width: 0; }             /* armed */
```

**Written the other way round — hide in CSS, reveal in JS — a hydration error or a stalled
bundle strands the whole page, with no error anywhere.** Reduced motion reveals everything
immediately rather than animating it fast.

⚠️ **Do not over-claim what this buys, because measuring it turned up something else.**
A reader with scripting fully **off** currently sees "Loading…" on `/` regardless, because
⚠️ **RESOLVED 2026-08-18 — `app/loading.tsx` was deleted; this paragraph is the history.**
It *used to* wrap every route in a Suspense boundary, and React defers any page whose
HTML overruns the first flush — `/` and the three legal documents all do. That is an open,
recorded finding (coding-standards §14 item 11), not something the motion design can fix.
What this pattern *does* protect against is the far likelier case: JavaScript that loads
and then fails — a hydration mismatch, a thrown effect, an observer that never fires. In
all of those the CSS never arms, and the page stands.

Guarded by `e2e/landing.spec.ts`: the server payload must contain every section and no
`data-motion`, and stripping the flag in-browser must leave every section at `opacity: 1;
transform: none`. ⚠️ `toBeVisible()` is **not** sufficient — Playwright counts an
`opacity: 0` element as visible, and eight such assertions stayed green through a
deliberate break.

⚠️ **Publish an animated value as a CUSTOM PROPERTY, never as an inline `style`.** The
fills first shipped as `style={{ width: '61%' }}`, which is (1,0,0,0) and out-specifies
*any* class rule — so the armed `width: 0` never applied and each bar animated from its
final value to its final value. It looked like the animation had simply not been wired
up. `--w` carries the number and the stylesheet owns the property, so the cascade works
normally. **A visibly absent animation is more often a specificity loss than a missing
listener.**

---

## 13. Iconography

Use **Lucide React** (`lucide-react`) exclusively. Stroke width 1.5 by default, 24px size for most uses, 16-18px inline with text.

Common icons used:
- `TrendingUp` / `TrendingDown` — direction
- `Info` — tooltips
- `ChevronDown` — dropdowns
- `Search` — search inputs
- `Upload` — file upload
- `RotateCw` — refresh
- `LogIn` / `LogOut` — auth
- `User` — account
- `Settings` — preferences

---

## 14. Accessibility Floor

Phase 1 minimums (not aspirations — requirements):

- All interactive elements have `:focus-visible` ring (2px brand-bright outline)
- Contrast ratio ≥ 4.5:1 for body text, ≥ 3:1 for large text

> ### ⚠️ MEASURED 2026-08-07 — the contrast floor above is currently BREACHED
>
> Read off the live `/methodology` at 1440×900 with the WCAG relative-luminance formula
> computed in-page (not estimated). **8 elements fail.** Two of them are material rather
> than cosmetic:
>
> | Element | Ratio | Needs | Status |
> |---|---|---|---|
> | **Rating tier badges** — white on `--c-tier-3` / `--c-tier-4` | **2.38 : 1** | 4.5 : 1 | ✅ **fixed 2026-08-08 — now 4.73 : 1 worst case** |
> | **"Full disclaimer" link** (`--text-muted` on `--bg-page`) | **2.69 : 1** | 4.5 : 1 | ✅ **fixed 2026-08-08 — now 6.8 : 1** |
> | "Financial Terminal" wordmark, 9px | 2.69 : 1 | 4.5 : 1 | ⏭️ Layer H (shared header) |

### The brand lockup is ONE component

`components/BrandLockup.tsx` — the mark, the wordmark and the "Financial Terminal"
subtitle. Rendered by **both** the public header and the signed-in sidebar.

It was two hand-maintained copies until 2026-08-18, and they had drifted on three
things nobody lists when comparing two files:

| | Sidebar | Public header |
|---|---|---|
| `leading-none` | on the **wordmark** | on the **wrapper** — inherited, so it crushed the subtitle's line box too |
| logo `flex-shrink-0` | yes | no |
| lockup gap | `gap-[10px]` | `gap-[10px]` when linked, **`gap-2.5` = 8.75px** on the two confinement pages |

⚠️ **None of those is a wrong line.** Each file is internally coherent and reads
correctly on its own; the defect existed only in the COMPARISON, which is why review
never caught it and the owner putting two screens side by side did. That is CLAUDE.md
11c — extracting the shared piece is the fix, and "I'll just make the second one match"
is how you get a third copy later.

The **gap lives inside the component**, not on the callers' containers: a shared
component whose spacing is still supplied by two different parents has only moved the
drift somewhere less visible.

> ⚠️ **The 9px subtitle was the named `KNOWN_DEFERRED` exemption in `contrast.spec.ts`.**
> Resolved in the 2026-08-22 sweep; that array is now empty and there are no deferred
> contrast failures left on any public page.
>
> ⚠️ The guard that asserts the 10px gap now measures the **rendered distance** between
> the mark and the wordmark, not `gap` on a named element. The old form went red on this
> refactor while nothing on screen had changed by a pixel — a guard that names an
> IMPLEMENTATION breaks on refactors and teaches you to loosen it (CLAUDE.md 11i-b).
>
> **How the tier badges were fixed, and why it is not a colour change.** `/methodology`
> painted white on the SOLID tier fill. The five `.tier-badge--N` classes the product
> actually uses are tint-plus-ink and already cleared 4.5:1 — so the page now renders the
> real component. It is both legible and pedagogically right: the reader learns the badge
> they will actually meet. **No locked tier colour was touched** (decision #25).
>
> **Measured after: 8 failures → 1**, the deferred wordmark. `e2e/contrast.spec.ts`
> measures every public page on every run, and the exemption is listed BY TEXT so it cannot
> quietly widen to cover a second element. *(The list read `/`, `/methodology`,
> `/disclaimer`, `/terms`, `/privacy` when this was written. `/methodology` retired, and
> the spec now covers the three legal pages as `READING_PAGES`, `/` as a `LAID_OUT_PAGES`
> entry with its own sentinel, and the four form pages as `FORM_PAGES` — together every
> entry in `PUBLIC_PAGES`.)*
>
> ⚠️ **A state that cannot be REACHED cannot be MEASURED — the auth error banner
> (2026-08-12).** The red `role="alert"` shared by all four auth forms and `/contact`
> (`--c-tier-5-ink` on `--tint-tier-5`) had never been contrast-checked by anything,
> because it does not exist in the DOM until something fails, and a page is only measured
> in the state it is loaded in. So the one element a reader is guaranteed to be squinting
> at, in the moment they are most stuck, was the one with no evidence. The dead-link notice
> gave it a URL that renders it **on load**, so `/login?error=auth_confirm_failed` is now in
> `FORM_PAGES` and the banner is measured every run. It passes; washing its text to
> `#c9c9c9` makes the guard name it at **1.4:1**, which is how we know it is genuinely being
> measured rather than silently absent. **Generalise this:** if a state can only be produced
> by an interaction, give it a URL, or accept that no page-level guard will ever see it.
>
> The first is **§4 of this document — "THE Most Important Spec"**. The five tier labels
> are the product's entire vocabulary and they are the hardest text on the page to read.
> The second is **compliance-adjacent** (CLAUDE.md #4/#12): a legally material link must
> not be the faintest thing on the page.
>
> **Scope, decided with the owner:** the Layer G plan puts accessibility fixes in Layer H,
> and that still holds for the signed-in app. **These two are fixed inside Layer G**,
> because they sit on pages G is redesigning anyway and "we rebuilt this page and left the
> illegible badge" is not defensible. The remaining six go to H with the rest of the sweep.
>
> ✅ **Overtaken on 2026-08-22: the owner brought the whole sweep forward**, signed-in app
> included, rather than launch with known failures. The scope note above is the state at
> the time it was written, and the reasoning in it is still the right reasoning — it is only
> the boundary that moved.
>
> ⚠️ **`--text-muted` (#8A97A8) is 2.69:1 on `--bg-page` and 2.97:1 on `--bg-surface`
> wherever it appears** — it is not a `/methodology` problem, it is a token problem.
> Before using it for anything a reader must actually read, check the pairing. It is
> fine for genuinely decorative text.
>
> ### Layer G, commit group 1 (2026-08-12) — the guard was extended and found six more
>
> The measurement had only ever run on the five READING pages. Extending it to the six
> form pages (`/login`, `/signup`, `/reset-password`, `/contact`, `/pricing`,
> `/deletion-requested`) found six failures that had been there since those pages were
> built, all `--text-muted` at **2.97:1**, all now `--text-secondary`:
>
> | Element | Where | Why it counts as material |
> |---|---|---|
> | Every form field label ("Email", "Password", "Name", "Message") | `ui/label.tsx` — one fix, ~20 labels app-wide | §14 lists "all form inputs have a visible label" as a Phase 1 floor; 2.97:1 is only nominally visible |
> | "or continue with" | `AuthDivider` | The only thing saying the Google button is an alternative, not an extra step |
> | "/month", "USD", "Billed monthly", "Already have an account?", "No refunds — cancel any time…" | `/pricing` | These are the TERMS OF THE DEAL on the page where somebody hands over a card |
> | "Our ratings… nothing is charged until day 7" | `/signup` | The sentence that stops "free account" being read as "free trial, card required" |
>
> Scope is unchanged: the muted sweep is still Layer H **except on pages Layer G is
> rebuilding**. These are on the sign-in and payment path, and every fix was a single
> colour token — no size, weight or spacing moved.
>
> **State after the 2026-08-22 sweep, measured on every public page at 1280px and 375px:**
> **zero failures at either width.** The 9px "Financial Terminal" wordmark, the last
> deferral, is fixed; `KNOWN_DEFERRED` is an empty array and stays that way.
>
> #### The second deferral — the product's score palette, on the landing page (2026-08-15)
>
> The landing's worked run draws the screener's `.score-num` chips with the screener's own
> colours: **white numerals on `scoreColor()`**. Three of the five tier fills are far too
> light to sit behind white — **Neutral measures 2.38:1**, the identical figure G2 fixed on
> the tier *badges*. This had never been caught because the contrast guard walks **public**
> routes and the screener is gated, so `/` was the first measured page ever to draw one.
>
> ⚠️ **It was deferred by owner decision, not by oversight.** The instruction was *"whatever
> is present on the live site, the color should exactly match that"* — a landing page that
> quietly repaints a paid surface is a scope breach, however real the defect. The debt was
> carried in the open instead, via a `[data-legacy-contrast]` marker on `Mag7Table`'s
> wrapper: excluded from pass/fail but **counted**, bounded at 42, and required to be
> non-empty so it could not sit there excusing nothing (14g).
>
> ✅ **PAID OFF 2026-08-22.** The owner authorised the palette change; three of the five
> tier fills were darkened by the minimum factor that clears white text, and the marker was
> deleted. It no longer exists in any markup.
>
> **Record a defect you are not authorised to fix; do not fix it quietly and call it
> tidying.** An exemption with no ceiling and no floor is a blindfold, not a decision —
> and one that outlives its defect is worse, because it goes on excusing whatever wanders
> into it.
>
> ⚠️ **Two more measurement lessons from the same sweep.** (i) The Neutral badge scores
> 4.73:1 on white and **4.32:1** on `--bg-page` — the badge did not change, what sat behind
> it did. Composited colours must be measured where they actually sit. (ii) The dark
> honesty band reported *every* line failing at ~1.1:1, on a band that is obviously navy —
> the gradient-shorthand bug below, one level up.
>
> ⚠️ **A gradient button reports NO background colour.** `bg-gradient-to-br` paints via
> `background-image`, leaving the computed `background-color` transparent — so any tool
> asking the DOM what is behind a white label reads straight through to the page and
> scores ~1:1. `Button`'s `primary` variant therefore also declares
> `[background-color:var(--brand-mid)]`, the gradient's lighter stop, so the element
> reports its own worst case (6.7:1). Visually a no-op; both stops are opaque.
- All charts have a `aria-label` describing their data
- All form inputs have a visible `<label>`
- Keyboard navigable: Tab moves through everything in document order
- Screen-reader announces tier badges as "High Conviction rating" (via `aria-label`)

**Control patterns (C-R3 deep a11y pass).** Applied across every Stock-Detail control:

- **Mutually-exclusive view toggles** — chart range buttons (1Y / 3Y / All / Max on Price,
  Drawdown, Smart Money, Relative Performance), the Drawdown/Profit toggle, and the
  clickable legend chips — are `<button type="button">` with **`aria-pressed`** reflecting
  the active option, wrapped in a **`role="group"` with an `aria-label`** ("Price chart date
  range" etc.).
- **A button that opens a dialog** carries **`aria-haspopup="dialog"` + `aria-expanded`**
  (the subnav Methodology button).
- **Dialogs** trap focus, close on Esc, and restore focus: the MethodologyModal uses the
  Radix `Dialog` (handles all of this + `aria-modal`/labelledby/describedby); the Smart-Money
  day-panel (`role="dialog"`) moves focus to its Close button on open.
- **Data gauges** (the 52-week range) use **`role="img"` + a spoken `aria-label`** (position
  summary), not just a hover `title`. **Data tables** carry an `aria-label`.
- Charts already carry an `aria-label`; InfoTips are full (`role=tooltip`,
  `aria-label`/`aria-expanded`/`aria-describedby`, Esc, hover+focus+tap).

---

## 15. Disclaimers — Visual Treatment

Disclaimers are mandatory on any page showing a rating. Visual style:

- **Inline (under rating):** 11px italic muted text, brief: *"Information only — not financial advice."*
- **Footer (every page):** Full disclaimer block, 12px muted text, with link to `/disclaimer`.
- **First-login modal:** Modal with full methodology + disclaimer summary, "I understand and acknowledge" checkbox required to proceed.
- **Methodology modal (in-app):** The primary scoring explainer is a modal opened from the "Methodology" button in the Stock Detail subnav — visual parity with the reference methodology modal (`reference/original-design.html:794`), content corrected to the current engine, formula blocks included (it's behind sign-up). It carries its own footer disclaimer. See `web/components/stocks/MethodologyModal.tsx`.
- **Public methodology — now `/#how-it-works`, not a page (2026-08-13).** The
  **high-level, no-formula** explainer for first-time visitors lives in sections ⑤+⑥ of
  the landing page. The standing rule is unchanged: **do not expose the full formula
  detail publicly** — the formulas stay in the in-app modal, behind sign-up. ❌ This entry
  used to describe a separate `/methodology` page as "a later Layer F item"; that page was
  built, then folded into `/` and retired with a 308 carrying the fragment. The reason was
  that the two competed for the same search intent while neither was the page we most want
  to rank.

Wording must include: "Information only", "Not financial advice", "Past performance does not indicate future results", "Conduct your own research".

---

## 16. Where The Reference Diverges From This Doc

The reference HTML uses old labels (STRONG BUY etc.). The new build uses the labels defined in section 4. **Everything else** in the reference is canonical: layouts, sizes, colours, spacing, tooltips, hover behaviour.

If you find another conflict during build, surface it. Don't silently choose.

### Run Analysis tab — intentional layout deviation (Layer D, owner-approved)

The reference Run tab (two co-equal cards: a large **CSV upload** drop-zone + a
raw **Analysis Settings** card, plus a cosmetic clock-based progress bar) is a
power-user layout. It fails our **mass-retail beginner** audience: the blank-canvas
problem ("I have no tickers.csv and can't name 50 tickers"), over-promoted CSV,
and intimidating raw thresholds. Layer D **departs from the mock-up for this tab only**
(a deviation that needed defending under the old #1; since 2026-08-22 the mock-up is a
reference rather than a contract, so this is simply a recorded decision), keeping all
brand tokens/typography, and reframes it as a single
**"Build your analysis"** flow (`web/components/run/`):

- **Choose what to analyse** — ready-made **baskets** lead (`BasketPicker`: index /
  top-by-cap / "By sector ▾" / **"By industry ▾"** (industries grouped under their
  sector via native `<optgroup>`, ~126 across 11 sectors) / Magnificent Seven). The
  three **index baskets** (S&P 500 / ASX 200 / S&P/TSX 60) resolve to the *actual
  index constituents we cover* — the intersection of the `index_membership` table
  (read at request time via `web/lib/index-membership.server.ts`, threaded into
  `BasketPicker` via `buildQuickBaskets`) with the universe — **not** "every equity
  in that market" (which would absorb Request-a-Ticker additions). Membership is
  refreshed **automatically every night** from official ETF holdings files
  (SPY/IOZ/XIU; `analytics/cron/refresh_index_membership.py`) — no hand-edited CSVs,
  no redeploy. A new constituent we don't yet cover is enqueued + fetched the same
  night, so the basket stays complete.
  **search-and-add** autocomplete (`TickerSearchAdd`), and **CSV demoted** to a small
  import (`CsvImport`, with a 15-ticker sample download — 5 US / 5 AU / 5 CA real
  symbols), all feeding a visible **selected-tickers chip list** with a live count
  (`SelectedTickers`).
- **Investing horizon** — Short/Medium/Long preset cards up front; **Custom + raw
  pullback/profit/lookback behind an "Advanced" disclosure** (`HorizonSettings`),
  with `InfoTip` explainers and §7 bounds validation. Validation is **live and
  per-field**: each input shows a red border + inline note *only* on the offending
  field, clearing the instant the value is valid (shared `boundError` helper in
  `presets.ts`, also used by Browse's Custom horizon inputs). When Advanced is
  collapsed, a single prompt surfaces if a hand-edited value is out of range.
- **Honest progress** — `RunProgress` shows *real* batches completed (not a fake
  clock), elapsed, ETA, scored/skipped counts, and a **Cancel** button. The
  fabricated per-stage pipeline log from the reference is intentionally dropped.
- **Run complete / Last Analysis** — `RunComplete` (top pick + "Constructive or
  better" count, computed client-side) and `LastAnalysisCard` (Re-run).

**Simplified, 2026-12 (simplify plan, Stage 2 — supersedes the layout above; the
components and their behaviour are kept).** The page now shows four things: a line of
intro, **four list cards** (the reader's own market first: ASX 200 in Australia, S&P/TSX 60 in Canada, S&P 500 everywhere else; All stocks last — `ListCards`,
styled as `.preset-btn`; two by two on a phone, one row from 600px), the **three horizon
cards**, and **"› Customise"**. A list card **replaces** the selection and stays pressed
until the selection changes another way; the reader's own market's list is chosen on
arrival (`defaultListFor`, from `effectiveBillingCountry`). Everything else — Top 50/100
and the Magnificent Seven (these **add**), search, sector and industry, the selected list
(folded to 8 with "+N more"), the three horizon numbers and the CSV import — is in
`CustomisePanel`, drawn as a **bottom sheet below 768px**, a **centred pop-up 768–1023px**
and an **in-place card from 1024px** (two columns; the CSV drop area there, a "Choose a
.csv file" button elsewhere). Editing a number makes the horizon Custom: no preset stays
pressed and a `Custom · −6 / +5 / 252` label sits beside the horizon title.

The **run area** holds ONE thing at a time: the Run button (with "Uses 1 of your N free
screens · See what's included" for a free reader — kept from the old free box because a
tap uses something limited), the live progress, the finished summary (until the choice
changes), or — free reader, none left — a short note and the subscribe button. On a phone
(below 768px and at least 520px tall) the button and the progress are **pinned above the
tab bar** (`.run-dock`, height measured into `--run-dock-h` for the page padding and the
scroll-padding); the finished summary is too tall to pin and sits in the page. A reader
who has never subscribed and has used their three free screens now sees this screener
with the subscribe button rather than the lock page (nothing premium is on the setup;
`check:entitlement-gates` allows exactly that one case). **Last Analysis** offers
**View** only when this browser holds that run's results.

Styling **ports the reference run-tab classes into `globals.css`** (mapped to the
live tier/brand tokens: `.preset-btn`, `.set-field-*`, `.adv-toggle`, `.btn-run`,
`.lastrun-*`, `.rc-*`, `.progress-bar-*`, `.upload-zone`, `.basket-chip`,
`.tk-chip`, `.run-search-*`) so the page matches the reference's compact look and
blends with Browse + Stock Detail (JetBrains-mono numerals, brand-gradient
accents). The in-page `<h1>` is omitted — the app `Header` already renders the
page title.

---

## 17. Auth Email Design (Layer F0)

Thirteen Supabase emails are branded to one shell: the **six auth emails** (Confirm
signup, Magic Link, Invite, Change email, Reset password, Reauthentication) **plus the
seven "security" notification emails** (password / email-address / phone-number changed,
sign-in-method linked/removed, MFA method added/removed). Delivered via **Custom SMTP →
Resend** from `noreply@majorcycle.com`.

**Header — slim hybrid (~72px), NOT a full banner.** *(An earlier full-width banner
image was dropped after a design review: too tall — it pushed the CTA below the fold
on mobile — and it baked the wordmark + tagline into a JPEG, which fails image-blocking
and accessibility.)* The header row is:
- **Background:** `linear-gradient(120deg,#010F2C 0%,#04214F 58%,#063A80 100%)` — the
  brand banner's diagonal navy→blue — with a **solid `#04163E` fallback** set via
  `bgcolor` + `background-color` (Outlook ignores CSS gradients and gets the solid).
- **Accent:** `border-bottom: 3px solid #2E7DE8` (brand-bright).
- **Mark:** the **floating transparent icon** `https://www.majorcycle.com/email-icon.png`
  at `height:44px`. Source `reference/email/email-icon.png` (pristine, transparent); optimized
  web copy `web/public/email-icon.png` (107×128, ~17KB). Transparent so it floats on the
  gradient with no square/ghost — do **not** use the navy-square `logo.png` here (it
  blends into the navy).
- **Wordmark:** "MajorCycle" as **live HTML text in Sora** (never an image) — accessible,
  survives image-blocking, on-brand.

**Body.** White card (`#ffffff`, `border-radius:14px`, `overflow:hidden`), 32px pad:
heading (`#0f172a`, 20px/700), intro (`#475569`, 14.5px), a **`#1E5CB3` CTA button**,
a "paste this link" fallback (`#1E5CB3`, `word-break:break-all`), and a muted security
note (`#94a3b8`). Reauthentication swaps the button for the OTP `{{ .Token }}` in a
JetBrains-Mono code box (`letter-spacing:8px`, `#1A3A6E`).

**Footer.** `© MajorCycle — Information only, not financial advice.` (compliance #12).
Standardised across **all 13 templates** (6 auth + 7 security): a **grey footer cell**
`padding:18px 32px;background:#f8fafc;border-top:1px solid #e2e8f0;` with the disclaimer
`<p>` at `#94a3b8`, 12px, Sora. (Earlier the 6 auth footers were white with a `#eef2f7`
top border and no fill; unified to the grey security-template style 2026-07-04.)

**Fonts.** Each template opens with `<style>@import url('…Sora…');</style>` and every text
element carries the Sora stack (`'Sora',-apple-system,BlinkMacSystemFont,'Segoe UI',
Roboto,Helvetica,Arial,sans-serif`). Sora renders where web fonts are allowed (Apple
Mail, iOS Mail); **Gmail/Outlook strip custom fonts** — a universal email limitation, not
a bug — and fall back to the system sans.

**Links.** Auth templates use the **token-hash** pattern → `https://www.majorcycle.com/auth/confirm?
token_hash=…&type=…&next=…` (never `supabase.co`). Verified by `web/app/auth/confirm/
route.ts`. Per-template `type`/`next` mapping and the Supabase-Monaco editing method are
recorded in project memory; see `architecture.md` §7 for the auth-branding overview.

**Security notification emails (the 7).** Same header + grey footer, **no CTA/link** (they
notify, not act): heading, a short plain-language message, and a **red "didn't do this?"
callout** (`#fff5f5` box, `#9b2c2c` text) pointing to `security@majorcycle.com`. They're
toggle-only in Supabase's Emails list — each has a real HTML editor only at its own
`/auth/templates/<slug>` URL, with **two independent saves** (Configuration = the enable
toggle; Content = subject + body). Available vars: `{{ .Email }}`, `{{ .Data }}`,
`{{ .SiteURL }}`. `security@majorcycle.com` is a real inbox (Cloudflare Email Routing →
owner Gmail; see `architecture.md` §7).

**Reply/signature templates (built).** Owner replies from `security@majorcycle.com` and
`support@majorcycle.com` go out from Gmail via Resend-SMTP "Send mail as" identities, each
with its own **branded HTML signature** (navy header mark + Sora + `#1E5CB3`/grey palette,
role line "Security Team" / "Support Team") so human replies match the transactional emails.
They live as per-identity Gmail signatures (`reference/email/email-signature.html` +
`web/public/signature-logo.png`), not Supabase templates. Both inboxes forward to owner Gmail
via Cloudflare Email Routing and are filed under `MajorCycle/Security` and `MajorCycle/Support`
labels. The `/contact` form's own inbound notification email is rendered through the shared
brand wrapper `web/lib/email/brandEmail.ts` (`renderBrandEmail()`) — the same gradient header
(`#010F2C→#063A80`, solid `#04163E` fallback) + floating `email-icon.png` + Sora wordmark + grey
`#f8fafc` disclaimer footer as the transactional/auth emails — with all user-supplied fields
HTML-escaped. It sends **from `support@majorcycle.com`** (via `CONTACT_FROM_EMAIL`, not `noreply@` —
these are messages the owner replies to) with **reply-to = the submitter**, delivered to the `support@`
inbox. That wrapper is the single source of chrome for any future app-sent HTML email.

---

**End of design-system.md.**

### The end-of-article call to action (2026-08-29)

Every `/articles` piece closes with one block: a short line, a primary button to
`/signup`, and "Free, and it takes no card." — a claim the free tier honours.
Owner's request. It sits in a `--brand-light` panel at the end of the argument
rather than interrupting it, which is the brief's "a quiet invitation, never a
wall".

⚠️ **It renders OUTSIDE `[data-article-body]`**, passed to `ArticleDoc` as a
`cta` prop. Two guards read that container's text — the reading-time check and
the duplicate-prose check — so an identical block inside every article would
inflate every stated reading time and make every pair of articles look like they
share long runs of copy. On screen the position is the same either way; only the
guards can tell the difference.

⚠️ **The heading is a `<p>`, not an `<h2>`.** A heading here would put "Try it
yourself" into the document outline beside "What we measured" — which is what a
screen-reader user navigates by and what a crawler reads as the page's structure.

**Google's Preferred Sources button** sits in the same block and is switched off
(`lib/preferredSource.ts`). It costs exactly two CSP origins, measured rather
than guessed, and they are granted only on `/articles` — never site-wide, and not
at all while the flag is false.

### The featured figure is SHORT; the link does not move (2026-08-29)

The drawing hung 100px below the card's own call to action.

⚠️ **My first fix was reversed by the owner, and the reversal is the lesson.** I
stretched the text column and pushed "Read the analysis" to the bottom so the two
ended level. It worked — 0.0px at three widths — and it solved the problem by
moving the one element on the card that should not move. *"I don't want you to
move Read the analysis down, I want the graph to be of less height."* **Making
two things line up is not the same as making the wrong one move.**

⚠️ **The second attempt was still tuning the wrong number.** The plot went 220 →
180, which was as short as it could go: the ASX 200 and S&P 500 end labels are
0.7 of a point apart out of a 6.0 point range — a ninth of the plot — so
shrinking the plot squeezes them, and 155px was the hard floor.

| plot height | label clearance |
|---|---|
| 220px | 10.1px |
| 180px | 6.2px |
| 160px | 3.9px |
| 150px | 2.7px — under the guard |
| 120px | −0.6px — they overlap |

The owner then sent a mock-up of the size they wanted, and it was **120px** —
below the floor. So the height stopped being the thing to tune. `declutter()`
spaces colliding labels apart at a fixed pixel pitch, the dot and the line stay
exactly where the data puts them, and the plot is free to be whatever the layout
wants. The figure now ends **0.9px** from the link at 1280px, the link has not
moved (13px under the pills, as always), and clearance is a constant **7.2px at
every width** rather than something that shrank with the plot.

⚠️ **The cost is that a label sits up to 5.3px off its own dot**, and that is a
real trade rather than a free win: fine at a few pixels, a lie at twenty, because
the reader would read the wrong number against the wrong line. `articles.spec.ts`
bounds it at 10px, and the figure looks perfectly tidy whether the bound holds or
not — which is why it needs a test rather than an eye.

### Two tables a reader compares must share their columns (2026-08-29)

The article says *"And then the miners, on the same scale"*, and the two tables
sized themselves independently: **Typical fall landed 43.6px apart**, because
"Mineral Resources — median" is longer than "Bendigo & Adelaide". Each table was
individually perfect, which is why nothing looked wrong — the eye simply cannot
run down two columns that do not line up. The owner found it by reading.

`DataTable` columns now take an optional `width`, which switches the table to
`table-layout: fixed`. Both tables declare 46/27/27 and a 440px `minWidth` —
derived from the widest content either one holds (a 186px name, a 117px header),
below which a header that cannot wrap would overflow its own cell. Asserted at
1280px **and** 375px, because percentages are exactly where two tables agree at
one width and part company at another.

---

## The delisting notice — `DelistedNotice`

A slim red banner above everything else on a retired ticker's Stock Detail page, and at the
top of the downloadable report. Added 2026-08-31 (audit F-035).

> ⓘ  **Bank of New York Mellon Corp no longer trades.** Every figure below is frozen at
> 23 Jul 2026 and is not current.

**One sentence, and red — both owner decisions, both taken before the code was written the
second time.**

The copy went first. The original ran to four paragraphs: the three-source test, the date the
sweep noticed, why the history is kept, the ways a company can stop trading. Owner: *"I still
feel it is way too much"*, then *"First agree with me what you will show and than update."*
⚠️ **Everything cut was us explaining OURSELVES**, not telling the reader anything they need.
All true, none load-bearing. A reader needs two facts — this is dead, and the numbers below
are old, from this date — and every extra line made those two harder to find. Worth holding as
a general habit for this product: **the reason we did something belongs in the code and the
docs, not on the page.**

Then the look. My build was a full card in the neutral `role="note"` style, argued for on the
grounds that the site owns no warning colour and inventing one would put a hue outside
`check:tier-palette`'s reach. Owner: *"I don't like how it looks, can't you just make it a
notice in red?"* — with the checkout-cancelled banner from `/account` as the shape.

⚠️ **The reference answered my objection rather than overriding it, and that is the lesson.**
That banner (`SubscriptionCard`) was, in August, built from the **rating tier tokens** — tier 3,
the neutral amber — used purely as a UI tint with no rating meaning. So the red here is
`--c-tier-5-ink` / `--tint-tier-5`: the same established set, one hue over. No new colour, no
literal hex, nothing the palette guard cannot see, and a shape the product already used for
this exact job. **The objection was sound and the answer was already in the codebase**; I had
reached for "invent or refuse" without looking for the third option.

⚠️ **BOTH HALVES OF THAT ARGUMENT EXPIRED TWO DAYS LATER, AND THE PARAGRAPH ABOVE WENT ON
STATING THEM** (found re-reading P2 on 2026-09-03, finding 5A-100). P2 gave the site a real
warning palette — `--status-warning` with its own ink, tint, surface and border — so *"the
site owns no warning colour"* stopped being true; and it moved `SubscriptionCard` onto that
palette, so *"already built from the rating tier tokens"* stopped being true as well. The
whole reason 5A-050 existed was that a billing warning borrowing tier 3 had turned **grey on
grey** when the rating palette moved underneath it.

**The banner is unchanged and stays unchanged** — red is an owner decision, a delisting is a
terminal fact rather than a warning, and it measures 8.06 / 7.32. What changed is that its
justification is now a historical note rather than a live argument. Anyone reading the old
wording would have concluded the product still has no warning colour and reached for a rating
token again. **A correct sentence describing superseded work is worse than no sentence,
because it closes a question that is open** (CLAUDE.md 11ae). ⚠️ Note the shape: P2 moved one
component and left the doc that REASONED ABOUT that component behind. Grep for what a change
is cited by, not only for what it touches.

**Contrast measured before it was written**, on the grounds it actually sits on: **8.06:1** on
a white card, **7.32:1** on the page ground, against a 4.5 floor. A margin, not a boundary —
this repo once solved a colour against white and shipped 4.41 (11l).

⚠️ **`role="note"`, not `role="alert"`** — the one place it departs from the banner it copies.
`alert` is an ARIA live region for messages that *arrive*; this is static content present on
first paint, and announcing it as an interruption makes the page noisier for a screen-reader
user on every visit.

⚠️ **The icon is an inline SVG, not `lucide-react`.** No component the report renders imports
lucide today — the four that do are page-only — so importing it here would pull that library
into the esbuild bundle for the first time. That bundle rendered a blank page for every stock
for four days when `next/link` arrived through a component three imports away (11d).

⚠️ **NOT wrapped in `<ReportSection>`.** That helper always emits its wrapper div whatever it
is given, so wrapping a component which returns null for 866 of 871 stocks would have put an
empty padded box at the top of almost every report ever downloaded — a defect introduced by the
fix for another one.

⚠️ **The date is the point of the component, and the first build printed the wrong one.** It
showed `inactiveSince` — the day the sweep *noticed* — under *"every figure is frozen at"*,
reading **2026-08-31** while `StockHeader` two inches below read **Updated Jul 23**. Both dates
are real and answer different questions. It now uses `updatedAt`, the same value the header
formats, so one page cannot state one fact two ways (11c). The formatter parses the **string**
and never calls `new Date()`: `new Date('2026-07-23')` is UTC midnight and renders as the 22nd
west of Greenwich — the off-by-one-day class of 14a.

**Default is ACTIVE.** Only an explicit `is_active === false` renders it. Telling a customer
that a healthy company has stopped trading is worse than the status quo it replaced.

## The Watchlist (`/watchlist`) — BUILT 2026-12-31, owner-approved design v3

Its stylesheet is a route file (`app/(app)/watchlist/watchlist.css`). The search box, two-way switch, dropdown, buttons, cards and ⓘ are the site's own classes. Since 2027-01-02 its labels and titles match too: column names, figure labels and Smallest / Middle / Biggest in 10px capitals, section titles as `.card-title` (12px capitals; a sentence or a date stays in its own letters), big figures at the 22px of a KPI tile, and 38px controls from 1024px. Problems are said in the same bar as Undo, which is always on screen.

- **Falls and Rises say the same three words**: Smallest, Middle, Biggest, each with a percentage (owner: not "fastest, middle, slowest"). Two past moves show no Middle box; one shows "Only time".
- **The setting is above what it changes** and its value is drawn on the bars as a dashed line.
- **No Edit button**: drag with a mouse, hold with a finger, swipe left to remove, Alt + ↑/↓ and Delete on a keyboard. Every removal can be undone for 7 seconds.
- **The drawing is about the fall.** After it ends, the line runs to 1.4 × the old high at most: a price that rose tenfold straight afterwards squashed the fall into a flat strip.
- **A figure never overlaps the price line**: the low's label looks for a clear place, then falls back to a pale outline.
- Below 1024px the open stock is a screen of its own with the header's back link, and Back closes it; from 1024px it stays beside the list.

## The landing film and the film-style pictures — BUILT November 2026

Owner decision: the public site's pictures are one drawn world. The landing page's
hero is a 35-second cartoon, and the Learn index and the landing's three check cards
carry pictures drawn with the same kit.

**Where it is drawn.** `reference/landing-concept/`: `kit.js` (the investor, the
company tile, our mark), `film.js` (nine scenes as one pure function of time),
`learn-images.js` (the three Learn pictures and the Articles picture). Unlike the
generated Learn illustrations these replaced, every picture here is code and can be
re-rendered exactly: `export.mjs` (film frames) and `learn-export.mjs` (stills).
The earlier generated Learn images are still in `web/public/learn/` and unused.

**The film on the page** (`components/landing/LandingFilm.tsx`, `lib/landingFilm.ts`):

- Four files in `web/public/film/` (1080p and 720p, WebM and MP4); phones take 720p.
- The nine lines are real text, timed from `lib/landingFilm.ts`: laid over the
  picture when the film is 520px or wider, set under it when narrower. They are not
  in the video. `e2e/landing.spec.ts` holds the timings against the file's duration.
- **The last scene shows real scores, and they are pixels.** Rebuilding `mag7-snapshot.json`
  means re-exporting the film: edit scene 9 in `film.js`, export, copy the old audio streams
  in, and set `FILM_RUN_AS_OF`. `e2e/landing-copy.spec.ts` fails until all of them agree.
- No `autoplay` attribute. Script starts the film muted for everyone, reduced motion
  and data saving included (owner, 2026-12-22; the pause button is what WCAG 2.2.2
  needs). A phone in Low Power Mode refuses to start any film by itself, so it shows
  the poster and the play button. It pauses off screen and in a background tab.
- **The voice.** Each file carries a narration track: the owner-approved marketing script
  (one line per scene), read by Kokoro's "Heart" voice (open-source, Apache-2.0; chosen by
  the owner on 15 Nov 2026 over the channel's Chatterbox narrator, which suits investing
  videos, not marketing). Each line is its own whole recording: nothing is ever cut inside
  speech, and `mc-video-tools/landing-film/kokoro_place.py` checks every ending is silent.
  It is off until the reader presses the sound button. No "AI voice" label on the film
  (owner: it does not look professional).
- **Sound effects** (owner-approved, 15 Nov 2026) sit under the voice on the same track, so the
  one sound button turns both on: a night-room bed (room tone, crickets, a clock) that opens
  and closes the film, a swoosh into the navy card, typing, the machine's hum, stamps, beeps,
  boings and a sparkle, each placed on the frame of its action in `film.js`. Mostly Pixabay
  (Content License: free, no attribution, none flagged for YouTube Content ID), plus one ding and
  one beep built in code; the list is `mc-video-tools/landing-film/sfx/CREDITS.txt`. Every pick
  was checked by two open listening models (AST, CLAP) because a wrong sound looks right in
  every number: the first picks included a whoosh the models heard as an owl and a swell they
  heard as an explosion. `sfx/verify.py` gates the finished mix: every voice line transcribed
  word for word FROM THE MIX (the busy last scene once masked "Your shortlist, in minutes."),
  effects at least 12 dB under the voice while it speaks, no sudden cut-offs. The effects breathe
  out over the last 0.3 s and back in over the first 0.25 s, so a browser that stalls on the loop
  restart stalls in silence instead of clicking. To change one, edit `sfx/mix.py`, run it and
  `verify.py`, then swap the track into the four files with the video stream COPIED (never
  re-encoded) and check the picture's md5 is unchanged.
- `proxy.ts` excludes `mp4|webm` from the session matcher, or a signed-out visitor's
  video request is bounced to `/login`.
- **MP4 is offered before WebM** (2026-12-22). WebKit, the engine of every iPhone browser, says
  it can play WebM and hung on ours with no error, so it never fell through to the MP4: the film
  stayed on its poster and the page's `load` event never fired. Google Analytics waited for
  `load`; it now waits at most 4 s after React is ready (`lib/whenLoaded.ts`). Measured in
  Playwright's WebKit on Windows, not on a real iPhone. Guarded in `e2e/landing.spec.ts`.

**The landing page is six sections** (was eight): the film, the proof strip, the
three checks, the real seven-company run, free vs paid, the honesty band. The
Analyst Briefing card, the three-step explainer, the Apple rulers and the
Opportunity Map still were removed from the page because the film shows them;
`CycleRulers.tsx`, `OpportunityMapStill.tsx` and `FallByMarketFigure.tsx` are no
longer rendered anywhere.

**The Articles featured card keeps its line chart.** A film-style picture was tried there
on 14 November and the owner reversed it on 15 November ("I don't like the vibes"); the
picture is kept, unshipped, in `reference/landing-concept/retired/`.
