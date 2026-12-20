import type { ReactNode } from 'react';

import { RESULTS_TABLE_MIN_PX } from '@/lib/shell';
import { furtherToLow, TOUR_LAST_STEP, type TourGroup } from '@/lib/tour/progress';

/**
 * Every step of the onboarding tour that stands on a real page — its words, what it lights
 * and what the reader may press. The ONE place to change them (docs/onboarding-plan.md).
 * The four full-window steps (1, 2, 16, 17) are in Panels.tsx.
 *
 * ⚠️ The rules the owner set: a heading and one or two short lines; never "buy" and never
 * a promise of profit; a past fall is described, never predicted.
 */
export const NAV = { run: '/run', results: '/results' } as const;

export function sceneOf(step: number): 'run' | 'results' | 'stock' {
  return step <= 5 ? 'run' : step <= 9 ? 'results' : 'stock';
}

/** What the page under the tour says right now, read from the page itself every frame. */
export interface PageState {
  /** Where each step's control is. `wait` = the page is still loading it. */
  ready: boolean;
  narrow: boolean;
  running: boolean;
  /** The phone's Sort & filter pop-up: closed, choosing, or chosen. */
  sheet: 'closed' | 'pick' | 'show';
  noneGood: boolean;
  chart: 'ok' | 'wait' | 'none';
  mode: 'drawdown' | 'profit' | null;
  current: number | null;
  typical: number | null;
  low: number | null;
  rise: number | null;
  first: string | null;
  last: string | null;
}

// ⚠️ Was 3 s. Since the stock page builds a closed tab only when it opens (StockTabPanels,
// <Activity>), the chart starts AFTER the tour opens the Cycle tab, and on a phone that
// took longer than 3 s, so a stock that HAS a chart was called "No chart to read here".
// A genuinely missing chart now says so itself (`data-drawdown-wait="failed"`, page.tsx),
// so this timer is only the last resort.
export const NO_CHART_MS = 12_000;

/**
 * Has this stock got a chart for the tour to read? `wait` while its page is still coming.
 *
 * ⚠️ Until 20 Dec a page with no tabs yet was called chartless 12 s after the tap. On a
 * budget phone the stock page had not drawn its tabs by then, so a stock that HAS a chart
 * was called "No chart to read here" and the reader was sent back to the list (19 Dec: 2
 * of the 3 who reached a stock left there; reproduced at a 6x slower processor on a slow
 * network, where the tabs took ~14 s and the chart ~27 s). Only the page's own "not in our
 * coverage" (`data-stock-missing`) or a failed history may say no before the tabs exist.
 */
export function chartVerdict(p: {
  card: boolean;
  failed: boolean;
  loading: boolean;
  tab: boolean;
  missing: boolean;
  tabWithoutChartMs: number;
}): PageState['chart'] {
  if (p.card) return 'ok';
  if (p.failed) return 'none';
  if (p.loading || !p.tab) return p.missing && !p.loading ? 'none' : 'wait';
  return p.tabWithoutChartMs > NO_CHART_MS ? 'none' : 'wait';
}

export const EMPTY_PAGE: PageState = {
  ready: false,
  narrow: false,
  running: false,
  sheet: 'closed',
  noneGood: false,
  chart: 'wait',
  mode: null,
  current: null,
  typical: null,
  low: null,
  rise: null,
  first: null,
  last: null,
};

export interface Target {
  /** The block that stays bright. */
  lit: string;
  /** What inside it must stay in sight on a small screen. Default: the block itself. */
  must?: string;
  /** How much of `must` has to be in sight, when less than all of it will do. */
  peek?: number;
  /** A second, inner ring on the control to press, when the block is bigger than it. */
  press?: string;
  /** What answers a press. Everything else on the page does not. */
  allow?: string;
  wide?: boolean;
}

const CARD = '[data-drawdown-card]';
const LIST = '[data-results-list]';

export function targetOf(step: number, page: PageState): Target | null {
  switch (step) {
    case 3:
      return { lit: 'section[aria-labelledby="run-lists-title"]', must: '.run-list-grid', allow: '.run-list-card' };
    case 4:
      return {
        lit: 'section[aria-labelledby="run-horizon-title"]',
        must: 'section[aria-labelledby="run-horizon-title"] .card-body',
        allow: '.preset-btn[data-preset="long"]',
        press: '.preset-btn[data-preset="long"]',
      };
    case 5:
      return page.running
        ? { lit: '[data-run-dock]', allow: '[data-run-dock] button' }
        : { lit: '[data-run-dock] .btn-run', allow: '[data-run-dock] .btn-run' };
    case 6:
      return { lit: LIST, wide: true };
    case 7:
      return page.noneGood
        ? { lit: LIST, wide: true }
        : { lit: '[data-pill="constructive"]', allow: '[data-pill="constructive"]' };
    case 8:
      if (!page.narrow) {
        return { lit: LIST, press: 'th[data-col="cyclePos"]', allow: 'th[data-col="cyclePos"]', wide: true };
      }
      if (page.sheet === 'closed') return { lit: '[data-filter-trigger]', allow: '[data-filter-trigger]' };
      return page.sheet === 'pick'
        ? { lit: '[data-filter-sheet] .rf-select', allow: '[data-filter-sheet] .rf-select' }
        : { lit: '[data-filter-sheet] .rf-show', allow: '[data-filter-sheet] .rf-show, [data-filter-sheet] .rf-select' };
    case 9:
      // The first stock's name has to show, so there is something to tap: on a phone held
      // sideways (844 x 390) the card covered every stock in the list (2026-12-20).
      return { lit: LIST, must: '[data-row], .result-card', peek: 72, allow: '[data-row], .result-card-open', wide: true };
    case 10:
      return {
        lit: '.card:has([data-price-chart])',
        must: '[data-range="max"]',
        press: '[data-range="max"]',
        allow: '[data-range="max"]',
        wide: true,
      };
    case 14:
      return {
        lit: CARD,
        must: page.mode === 'profit' ? '[data-drawdown-chart]' : '.overlay-toggle',
        press: page.mode === 'profit' ? undefined : `${CARD} [data-mode="profit"]`,
        allow: page.mode === 'profit' ? undefined : `${CARD} [data-mode="profit"]`,
        wide: true,
      };
    case 11:
    case 12:
    case 13:
    case 15:
      return { lit: CARD, must: '[data-drawdown-chart]', wide: true };
    default:
      return null;
  }
}

/** Does this step apply to this stock and this reader? A figure we do not have is skipped. */
function applies(step: number, page: PageState, group: TourGroup): boolean {
  if (step === 12) return page.typical !== null;
  if (step === 13 || step === 15) return page.low !== null && page.current !== null;
  if (step === 14) return page.typical !== null && page.rise !== null;
  if (step === 16) return group !== 'hold';
  return true;
}

export function stepAfter(step: number, page: PageState, group: TourGroup): number {
  let n = step + 1;
  while (n < TOUR_LAST_STEP && !applies(n, page, group)) n += 1;
  return Math.min(n, TOUR_LAST_STEP);
}

export function stepBefore(step: number, page: PageState, group: TourGroup): number {
  let n = step - 1;
  while (n > 1 && !applies(n, page, group)) n -= 1;
  return Math.max(n, 1);
}

const pct = (v: number) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}%`;
const pct1 = (v: number) => `${v < 0 ? '−' : ''}${Math.abs(v).toFixed(1)}%`;

/** Whole years of price history behind the figures. */
export function yearsOf(page: PageState): number | null {
  if (!page.first || !page.last) return null;
  const years = (Date.parse(page.last) - Date.parse(page.first)) / (365.25 * 86_400_000);
  return Number.isFinite(years) ? Math.max(1, Math.round(years)) : null;
}

export interface CoachCopy {
  title: string;
  body: ReactNode;
  /** `act`: the reader presses the lit control. `next`: a Next button. */
  kind: 'act' | 'next';
}

function Figures({ items }: { items: Array<{ label: string; value: string; tone: 'down' | 'up' | 'ink' }> }) {
  return (
    <div className="tour-figs" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
      {items.map((f) => (
        <div key={f.label} className="tour-fig">
          <div className="tour-fig-label">{f.label}</div>
          <div className={`tour-fig-value tour-fig-value--${f.tone}`}>{f.value}</div>
        </div>
      ))}
    </div>
  );
}

const P = ({ children }: { children: ReactNode }) => <p className="tour-text">{children}</p>;

/** `example`: the day the stored example was scored, when that is what the reader sees. */
export function coachCopy(step: number, page: PageState, total: number, example: string | null): CoachCopy | null {
  switch (step) {
    case 3:
      return { kind: 'act', title: 'Pick a market', body: <P>Choose which companies to check. Any of the four works. Most people start with the S&P 500.</P> };
    case 4:
      return {
        kind: 'act',
        title: 'Choose Long-Term',
        body: <P>It looks back 3 years and counts only the big falls. The best place to start.</P>,
      };
    case 5:
      return {
        kind: 'act',
        title: 'Run it',
        body: <P>{example === null ? 'We’ll score every company in your list. It takes a minute or two.' : 'Here’s a real screen of this market, ready to read.'}</P>,
      };
    case 6:
      return {
        kind: 'next',
        title: 'Your ranked list',
        body: (
          <>
            <P>{`${total.toLocaleString('en-US')} companies, scored and sorted. The strongest are at the top.`}</P>
            {example && <p className="tour-small">{`Example from ${example}.`}</p>}
          </>
        ),
      };
    case 7:
      return page.noneGood
        ? {
            kind: 'next',
            title: 'Tip 1 · Keep Constructive or better',
            body: <P>These are our two best ratings. It hides companies whose finances or price look risky. None make the cut today, so we’ll keep the full list.</P>,
          }
        : {
            kind: 'act',
            title: 'Tip 1 · Keep Constructive or better',
            body: <P>These are our two best ratings. It hides companies whose finances or price look risky.</P>,
          };
    case 8: {
      const why = 'Stocks that have fallen furthest, compared with their own past falls, move to the top.';
      const how = !page.narrow
        ? 'Click the Cycle Position heading.'
        : page.sheet === 'closed'
          ? 'Open Sort & filter.'
          : page.sheet === 'pick'
            ? 'Choose Cycle Position.'
            : 'Now show the results.';
      return { kind: 'act', title: 'Tip 2 · Sort by Cycle Position', body: <P>{`${how} ${why}`}</P> };
    }
    case 9:
      return {
        kind: 'act',
        title: 'Tap any stock that interests you',
        body: <P>The scores help you decide which ones are worth a closer look.</P>,
      };
    case 10:
      return { kind: 'act', title: 'See its whole history', body: <P>Press Max to see every year we have.</P> };
    case 11:
      return {
        kind: 'next',
        title: 'This line is the fall',
        body: <P>{`How far the price was below its last high, on every day${page.first ? ` since ${page.first.slice(0, 4)}` : ''}.`}</P>,
      };
    case 12:
      return {
        kind: 'next',
        title: 'The typical fall',
        body: (
          <>
            <P>The Avg line shows how far it usually falls. Most past falls stopped near here.</P>
            <p className="tour-note">
              Every past setback is built into this line: bad news, scandals, lawsuits, changes in the business.
            </p>
          </>
        ),
      };
    case 13:
      return {
        kind: 'next',
        title: 'The deepest fall so far',
        body: (
          <P>
            The Low line marks its biggest fall so far, measured from its highest price in the 3 years before.
          </P>
        ),
      };
    case 14: {
      if (page.mode !== 'profit') {
        return {
          kind: 'act',
          title: 'Risk against reward',
          body: (
            <P>
              {'You’ve seen the falls. Press '}
              <strong>Profit</strong>
              {' to see how far it usually climbed back.'}
            </P>
          ),
        };
      }
      const years = yearsOf(page);
      return {
        kind: 'next',
        title: 'Risk against reward',
        body: (
          <>
            <P>How much a fall usually cost, next to how much the climb back usually paid.</P>
            <Figures
              items={[
                { label: 'Typical fall', value: pct(page.typical ?? 0), tone: 'down' },
                { label: 'Typical rise', value: pct(page.rise ?? 0), tone: 'up' },
              ]}
            />
            {years !== null &&
              (years >= 10 ? (
                <P>
                  <strong>{`${years} years`}</strong>
                  {' of history behind these. The more years, the more you can rely on them.'}
                </P>
              ) : (
                <P>
                  {'Only '}
                  <strong>{`${years} ${years === 1 ? 'year' : 'years'}`}</strong>
                  {' of history behind these, so rely on them less.'}
                </P>
              ))}
          </>
        ),
      };
    }
    case 15: {
      const now = page.current ?? 0;
      const low = page.low ?? 0;
      const below = now <= low;
      // −68.5 against −67.8 must not read "−68% and −68%".
      const fine = Math.round(now) === Math.round(low) ? pct1 : pct;
      const boxes = [
        { label: 'Today', value: fine(now), tone: 'down' as const },
        { label: 'Deepest fall', value: fine(low), tone: 'down' as const },
      ];
      return {
        kind: 'next',
        title: 'Could you sit through this?',
        body: (
          <>
            {/* ⚠️ No third box (owner, 2026-12-19). "To the low −14% more" sat beside −74%
                and −77% and read as a mistake: those two are falls from the HIGH, and the
                14% is a further drop in TODAY'S price, a different measure. Said in words,
                it is the same fact without the clash. */}
            <Figures items={boxes} />
            <P>
              {below ? (
                'It has already fallen further than ever before. Nothing in its past shows how much lower it could go, so be ready for more.'
              ) : (
                <>
                  {'To fall as far as its worst, the price would drop '}
                  <strong>
                    {furtherToLow(now, low) < 1 ? 'less than 1%' : `another ${Math.round(furtherToLow(now, low))}%`}
                  </strong>
                  {' from today. That’s the worst so far, and it could fall further, so be ready for that.'}
                </>
              )}
            </P>
            <p className="tour-small">The past doesn’t guarantee the future.</p>
          </>
        ),
      };
    }
    default:
      return null;
  }
}

export const isNarrow = () => window.innerWidth < RESULTS_TABLE_MIN_PX;
