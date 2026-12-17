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
      return { lit: 'section[aria-labelledby="run-lists-title"]', allow: '.run-list-card' };
    case 4:
      return {
        lit: 'section[aria-labelledby="run-horizon-title"]',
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
      return { lit: LIST, allow: '[data-row], .result-card-open', wide: true };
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
      return { kind: 'act', title: 'Pick a market', body: <P>Any of the four. Most people start with the S&P 500.</P> };
    case 4:
      return {
        kind: 'act',
        title: 'Choose Long-Term',
        body: <P>The most conservative setting: only the deepest falls count.</P>,
      };
    case 5:
      return {
        kind: 'act',
        title: 'Run it',
        body: <P>{example === null ? 'Your whole market, scored in a minute or two.' : 'A real screen of this market, ready to read.'}</P>,
      };
    case 6:
      return {
        kind: 'next',
        title: 'Your ranked list',
        body: (
          <>
            <P>{`${total.toLocaleString('en-US')} companies, scored and sorted. Best first.`}</P>
            {example && <p className="tour-small">{`Example from ${example}.`}</p>}
          </>
        ),
      };
    case 7:
      return page.noneGood
        ? {
            kind: 'next',
            title: 'Tip 1 · Keep Constructive or better',
            body: <P>It drops the companies whose finances or price look risky. None on this list pass today, so we’ll keep them all.</P>,
          }
        : {
            kind: 'act',
            title: 'Tip 1 · Keep Constructive or better',
            body: <P>Drops the companies whose finances or price look risky.</P>,
          };
    case 8: {
      const why = 'The deepest falls against their own past come first.';
      const how = !page.narrow
        ? 'Click the column.'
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
        body: <P>The scores help you choose which deserve your research.</P>,
      };
    case 10:
      return { kind: 'act', title: 'See its whole history', body: <P>Press Max.</P> };
    case 11:
      return {
        kind: 'next',
        title: 'This line is the fall',
        body: <P>{`How far below its high, every day${page.first ? ` since ${page.first.slice(0, 4)}` : ''}.`}</P>,
      };
    case 12:
      return {
        kind: 'next',
        title: 'The typical fall',
        body: (
          <>
            <P>The Avg line. Most past falls stopped near here.</P>
            <p className="tour-note">
              Every past shock is in these lines: bad news, scandals, lawsuits, changes in the business. They are the
              average of them all.
            </p>
          </>
        ),
      };
    case 13:
      return {
        kind: 'next',
        title: 'The lower bound',
        body: (
          <P>
            The Low line: its deepest fall so far. Each fall is measured from the high of the past 3 years on Long-Term,
            1 year on Medium, 3 months on Short.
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
              {' to see the recoveries.'}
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
            <P>What a fall has usually cost, against what a recovery has usually paid.</P>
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
                  {' of history behind these. The more years, the stronger the signal.'}
                </P>
              ) : (
                <P>
                  {'Only '}
                  <strong>{`${years} ${years === 1 ? 'year' : 'years'}`}</strong>
                  {' of history behind these, so treat them as a weaker signal.'}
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
        { label: 'Lower bound', value: fine(low), tone: 'down' as const },
      ];
      return {
        kind: 'next',
        title: 'What could you sit through?',
        body: (
          <>
            <Figures
              items={
                below
                  ? boxes
                  : [
                      ...boxes,
                      { label: 'To the low', value: `−${Math.max(1, Math.round(furtherToLow(now, low)))}% more`, tone: 'ink' },
                    ]
              }
            />
            <P>
              {below
                ? 'It has already fallen further than ever before. No past fall shows how much lower it could go, so be ready for more.'
                : 'That’s what has happened so far. It could fall further than ever before, so be ready for that.'}
            </P>
            <p className="tour-small">Past patterns don’t guarantee future ones.</p>
          </>
        ),
      };
    }
    default:
      return null;
  }
}

export const isNarrow = () => window.innerWidth < RESULTS_TABLE_MIN_PX;
