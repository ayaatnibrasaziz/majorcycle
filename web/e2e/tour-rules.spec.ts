import { expect, test } from '@playwright/test';

import example from '../lib/tour/example-screen.json';
import { placeCard, type PlaceInput } from '../lib/tour/place';
import { furtherToLow, parseTourProgress, tourGroup, tourOpensItself, usesExample } from '../lib/tour/progress';
import { chartVerdict, EMPTY_PAGE, NO_CHART_MS, stepAfter, stepBefore, targetOf } from '../components/tour/steps';

/** The onboarding tour's rules (docs/onboarding-plan.md), as pure functions: no browser. */

test.describe('what is saved', () => {
  test('a clean marker survives, anything else does not', () => {
    const good = { status: 'active', step: 12, market: 'sp500', run: 'real', stock: 'us/BRK-B', scored: 500, good: 42 };
    expect(parseTourProgress(good)).toEqual(good);
    for (const bad of [null, 'x', [], {}, { status: 'nope', step: 2 }]) expect(parseTourProgress(bad)).toBeNull();
    const odd = parseTourProgress({ status: 'later', step: 99, market: 'nyse', stock: '../admin', scored: -1, extra: 1 })!;
    expect(odd).toEqual({ status: 'later', step: 3 });
  });

  test('a step that needs a market or a stock falls back to where it is asked for', () => {
    expect(parseTourProgress({ status: 'active', step: 5 })?.step).toBe(3);
    expect(parseTourProgress({ status: 'active', step: 13, market: 'asx200' })?.step).toBe(9);
  });

  test('it opens by itself only for a reader it is due to', () => {
    expect(tourOpensItself(null), 'an account from before the tour').toBe(false);
    expect(tourOpensItself({ status: 'due', step: 1 })).toBe(true);
    expect(tourOpensItself({ status: 'active', step: 7 })).toBe(true);
    expect(tourOpensItself({ status: 'later', step: 7 })).toBe(false);
    expect(tourOpensItself({ status: 'done', step: 17 })).toBe(false);
  });
});

test.describe('which version a reader gets', () => {
  test('the five groups', () => {
    const g = (entitled: boolean, reason: Parameters<typeof tourGroup>[0]['reason'], freeLeft: number | null) =>
      tourGroup({ entitled, reason, freeLeft });
    expect(g(true, null, null)).toBe('paid');
    expect(g(false, 'no_subscription', 3)).toBe('new');
    expect(g(false, 'canceled', 1)).toBe('back');
    expect(g(false, 'no_subscription', 0)).toBe('none');
    expect(g(false, 'canceled', null), 'a count we could not read is never promised').toBe('none');
    expect(g(false, 'payment_failed', 3)).toBe('hold');
    expect(g(false, 'billing_blocked', 3)).toBe('hold');
  });

  test('who sees the stored example', () => {
    expect(usesExample('new', undefined)).toBe(false);
    expect(usesExample('paid', undefined)).toBe(false);
    expect(usesExample('none', undefined)).toBe(true);
    expect(usesExample('none', 'real'), 'their last screen was run inside the tour').toBe(false);
    expect(usesExample('hold', 'real'), 'a plan on hold is refused its own results').toBe(true);
    expect(usesExample('new', 'example'), 'after a screen that failed').toBe(true);
  });
});

test.describe('moving between steps', () => {
  const page = { ...EMPTY_PAGE, typical: -20, low: -60, current: -10, rise: 40 };

  test('nothing is skipped when every figure is there', () => {
    for (let n = 1; n < 17; n++) expect(stepAfter(n, page, 'new')).toBe(n + 1);
    for (let n = 17; n > 1; n--) expect(stepBefore(n, page, 'new')).toBe(n - 1);
  });

  test('a figure the stock does not have is skipped both ways', () => {
    const bare = { ...page, typical: null, rise: null };
    expect(stepAfter(11, bare, 'new')).toBe(13);
    expect(stepBefore(13, bare, 'new')).toBe(11);
    expect(stepAfter(13, bare, 'new')).toBe(15);
    expect(stepAfter(11, { ...bare, low: null }, 'new')).toBe(16);
  });

  test('a plan on hold is not shown what the plan would add', () => {
    expect(stepAfter(15, page, 'hold')).toBe(17);
    expect(stepBefore(17, page, 'hold')).toBe(15);
  });

  test('every step that asks for a press says what may be pressed', () => {
    for (const n of [3, 4, 5, 7, 8, 9, 10, 14]) {
      for (const narrow of [true, false]) expect(targetOf(n, { ...page, narrow, mode: 'drawdown' })?.allow, `step ${n}`).toBeTruthy();
    }
    for (const n of [6, 11, 12, 13, 15]) expect(targetOf(n, page)?.allow, `step ${n} has a Next button`).toBeUndefined();
  });
});

test('how much further to the low is measured from today, not from the high', () => {
  // 100 → 90 today, 40 at the low: 50 of the 90 left is 55.6%.
  expect(furtherToLow(-10, -60)).toBeCloseTo(55.56, 1);
  expect(furtherToLow(-60, -60)).toBeCloseTo(0, 6);
});

test('the stored example is whole, dated and every company is scored', () => {
  expect(example.asOf).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  const at = (c: string) => example.cols.indexOf(c);
  const tickers = new Set((example.rows as unknown[][]).map((r) => r[at('ticker')]));
  for (const [list, members] of Object.entries(example.lists)) {
    const there = members.filter((t) => tickers.has(t)).length;
    expect(there / members.length, list).toBeGreaterThan(0.95);
  }
  for (const r of example.rows as unknown[][]) {
    expect(r).toHaveLength(example.cols.length);
    expect(typeof r[at('overallRating')]).toBe('number');
    expect(r[at('overallLabel')]).toMatch(/^(High Conviction|Constructive|Neutral|Cautious|Bearish)$/);
  }
});

test.describe('where the card goes', () => {
  /** Every screen size, every place a control can be: the card never covers the control. */
  test('a control that fits beside the card is never covered, and the card is on the screen', () => {
    let tried = 0;
    for (const [vw, vh] of [[320, 568], [320, 640], [360, 740], [375, 812], [414, 896], [768, 1024], [844, 390], [1024, 768], [1280, 800], [1920, 1080]] as const) {
      const phone = vw < 768;
      for (const h of [30, 44, 80, 140]) for (const w of [60, 180, 400]) for (const t of [-700, 70, 200, 500, 1400]) for (const l of [10, vw / 2, vw - w - 10]) {
        const left = Math.max(phone ? 10 : 230, Math.min(l, vw - w - 10));
        const lit = { l: left, t, w: Math.min(w, vw - left - 10), h };
        const cardW = phone ? vw - 20 : 340;
        const input: PlaceInput = { vw, vh, top: 58, bottom: phone ? 65 : 0, dock: 0, lit, must: lit, pinned: false, phone, cardW, cardH: 185, wide: false };
        const p = placeCard(input);
        const at = { ...lit, t: lit.t - p.scroll };
        const where = JSON.stringify({ vw, vh, lit, p });
        expect(p.x, where).toBeGreaterThanOrEqual(0);
        expect(p.x + p.w, where).toBeLessThanOrEqual(vw);
        expect(p.y, where).toBeGreaterThanOrEqual(0);
        expect(p.y + 185, where).toBeLessThanOrEqual(vh);
        const room = vh - 58 - input.bottom;
        if (h + 185 + 40 <= room) {
          const over = Math.min(p.x + p.w, at.l + at.w) > Math.max(p.x, at.l) && Math.min(p.y + 185, at.t + at.h) > Math.max(p.y, at.t);
          expect(over, `covered: ${where}`).toBe(false);
          expect(at.t, `under the header: ${where}`).toBeGreaterThanOrEqual(58);
        }
        tried += 1;
      }
    }
    expect(tried).toBeGreaterThan(500);
  });

  test('a button in an open pop-up is left uncovered, held upright or sideways', () => {
    for (const [vw, vh, lit] of [
      [768, 1024, { l: 150, t: 700, w: 470, h: 44 }],
      [844, 390, { l: 190, t: 330, w: 464, h: 42 }],
      [1000, 700, { l: 270, t: 20, w: 460, h: 40 }],
    ] as const) {
      const p = placeCard({ vw, vh, top: 0, bottom: 0, dock: 0, lit, must: lit, pinned: true, phone: false, cardW: 340, cardH: 185, wide: false });
      const over = Math.min(p.x + p.w, lit.l + lit.w) > Math.max(p.x, lit.l) && Math.min(p.y + 185, lit.t + lit.h) > Math.max(p.y, lit.t);
      expect(over, JSON.stringify({ vw, vh, p })).toBe(false);
      expect(p.scroll).toBe(0);
    }
  });
});

test('the marker keeps where the tour was opened and the fall it read, and nothing odd', () => {
  const p = parseTourProgress({ status: 'active', step: 16, market: 'sp500', stock: 'us/AAPL', from: 'account', fall: -12.345 })!;
  expect(p.from).toBe('account');
  expect(p.fall).toBe(-12.3);
  const odd = parseTourProgress({ status: 'active', step: 16, market: 'sp500', stock: 'us/AAPL', from: 'elsewhere', fall: 40 })!;
  expect(odd.from).toBeUndefined();
  expect(odd.fall, 'a fall is below the high, never above it').toBeUndefined();
});

test('the tour stylesheet has no :has() — it made every page under the tour re-style itself on each change', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const css = readFileSync(join(process.cwd(), 'components/tour/tour.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  // Measured 2026-12-18: html:has([data-support-dialog]) .tour-root cost 10 ms of style work for
  // every label a chart measured, and opening a stock froze a mid-range phone for 10 s.
  expect(css).not.toContain(':has(');
});

test.describe('a stock with no chart', () => {
  const page = { card: false, failed: false, loading: false, tab: false, missing: false, tabWithoutChartMs: 0 };
  test('a stock page still drawing is waited for, however long it takes', () => {
    // 19 Dec: budget phones took longer than 12 s to draw the tabs, and the tour gave up.
    expect(chartVerdict(page)).toBe('wait');
    expect(chartVerdict({ ...page, loading: true })).toBe('wait');
    expect(chartVerdict({ ...page, tab: true, loading: true })).toBe('wait');
    expect(chartVerdict({ ...page, tab: true, tabWithoutChartMs: NO_CHART_MS - 1 })).toBe('wait');
  });
  test('it says no only when the page does, or the chart never comes', () => {
    expect(chartVerdict({ ...page, missing: true })).toBe('none');
    expect(chartVerdict({ ...page, failed: true })).toBe('none');
    expect(chartVerdict({ ...page, tab: true, tabWithoutChartMs: NO_CHART_MS + 1 })).toBe('none');
    expect(chartVerdict({ ...page, card: true, missing: true })).toBe('ok');
  });
});
