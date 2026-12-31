import { expect, test } from '@playwright/test';

import { dayToDate, measureMoves, WATCH_CALC, type DayBar } from '../lib/watchlist/moves';
import { applyChange } from '../lib/watchlist/store';
import { readPrefs, type WatchItem } from '../lib/watchlist/types';
import {
  answerFor, fallen, nextSizes, risen, rowSentence, share, sizeStep, term, termRange,
} from '../lib/watchlist/words';

/**
 * The Watchlist's measurements and words, driven with prices small enough to work out by
 * hand. Pure: no browser, no database. The real rules were also compared with a separate
 * Python version on all 892 stocks before this was written.
 */

const DAY0 = 20_000;
/** One bar per day: `[high, close]`, or one number for both. */
const bars = (...p: (number | [number, number])[]): DayBar[] =>
  p.map((x, i) => ({ day: DAY0 + i, high: Array.isArray(x) ? x[0] : x, close: Array.isArray(x) ? x[1] : x }));
const measure = (...p: (number | [number, number])[]) => measureMoves(bars(...p))!;

test.describe('falls', () => {
  test('a fall runs from the high to the day that touches it again, sized by its lowest close', () => {
    //           0    1   2   3    4
    const { summary, detail } = measure(100, 80, 60, 90, 101);
    expect(detail.falls).toEqual([[dayToDate(DAY0), 0.4, 4]]);
    expect(summary.newHigh).toBe(true);
    expect(summary.below).toBe(0);
    expect(summary.everBack).toBe(true);
  });

  test('the high is the best price of a day, and getting back means touching it, not closing there', () => {
    // Day 0 traded at 110 and closed at 100. Day 3 touched 110 and closed at 105.
    const { detail } = measure([110, 100], [100, 88], [99, 99], [110, 105]);
    expect(detail.falls).toHaveLength(1);
    expect(detail.falls[0]![1]).toBeCloseTo(1 - 88 / 110, 10);
    expect(detail.falls[0]![2]).toBe(3);
  });

  test('today: how far below, and the share of days that low or lower', () => {
    const { summary, detail } = measure(100, 50, 80, 100, 100, 75);
    expect(summary.below).toBeCloseTo(-0.25, 10);
    // Only day 1 (−50%) and today (−25%) stood this low, out of six days.
    expect(summary.belowShare).toBeCloseTo(2 / 6, 10);
    expect(summary.backs).toEqual({ n: 1, min: 3, max: 3 });
    expect(detail.drawnFalls.at(-1)).toMatchObject({ open: true, size: 0.25 });
  });

  test('a deeper fall is never the more common one', () => {
    const series = Array.from({ length: 400 }, (_, i) => 100 + 40 * Math.sin(i / 17) + 20 * Math.sin(i / 5));
    let last = 2;
    for (const end of [0.98, 0.9, 0.8, 0.6, 0.4]) {
      const high = Math.max(...series);
      const s = measure(...series, high * end).summary;
      expect(s.belowShare).toBeLessThanOrEqual(last);
      last = s.belowShare;
    }
    expect(last, 'the control: the deepest one is well under half').toBeLessThan(0.2);
  });

  test('never back at its first high, and one price only', () => {
    expect(measure(100, 90, 80).summary).toMatchObject({ everBack: false, newHigh: false, highDate: dayToDate(DAY0) });
    expect(measure(5).summary).toMatchObject({ newHigh: true, below: 0, rise: null });
    expect(measureMoves([])).toBeNull();
  });

  test('a missing price is left out, never read as zero', () => {
    const { summary, detail } = measure(100, [NaN, NaN], [100, 0], 100);
    expect(summary.below).toBe(0);
    expect(detail.falls).toEqual([]);
  });
});

test.describe('rises', () => {
  test('a rise runs from the lowest close of a 10% fall to the top before the next one', () => {
    // 100 → 80 (−20%), up to 160, down to 120 (−25%), up to 150.
    const { summary, detail } = measure(100, 80, 160, 120, 150);
    expect(detail.rises).toEqual([[dayToDate(DAY0 + 1), 1, 1]]);
    expect(summary.rise!.up).toBeCloseTo(0.25, 10);
    expect(summary.rise!.lowDate).toBe(dayToDate(DAY0 + 3));
    expect(summary.rise).toMatchObject({ n: 1, min: 1, max: 1 });
  });

  test('a fall of 9% does not end a rise; one of 10% does', () => {
    expect(measure(100, 80, 160, 145.7, 170).detail.rises).toHaveLength(0);
    expect(measure(100, 80, 160, 144, 170).detail.rises).toHaveLength(1);
  });

  test('a stock that never fell 10% has no low to measure from', () => {
    const { summary } = measure(100, 95, 101, 99);
    expect(summary.rise).toBeNull();
    expect(rowSentence({ active: true, stats: { ...summary, first: '2000-01-01' } }, 'rises', Date.parse(summary.last))[0]!.text).toMatch(
      /never fallen 10%/,
    );
  });
});

test.describe('the drawings', () => {
  test('at most the 20 biggest, in date order, with the running one last', () => {
    const up: number[] = [];
    for (let i = 0; i < 30; i++) up.push(100 + i * 10, (100 + i * 10) * (0.9 - i / 100));
    const { detail } = measure(...up);
    expect(detail.falls).toHaveLength(29);
    expect(detail.drawnFalls).toHaveLength(21);
    expect(detail.drawnFalls.at(-1)!.open).toBe(true);
    const dates = detail.drawnFalls.map((m) => m.from);
    expect([...dates].sort()).toEqual(dates);
    const kept = detail.drawnFalls.filter((m) => !m.open).map((m) => m.size);
    expect(Math.min(...kept)).toBeGreaterThan(Math.min(...detail.falls.map((m) => m[1])));
  });

  test('thinning keeps the start, the low and the end exactly', () => {
    const long = [100, ...Array.from({ length: 900 }, (_, i) => 90 - 40 * Math.sin((i / 900) * Math.PI)), 101];
    const m = measure(...long).detail.drawnFalls[0]!;
    expect(m.d.length).toBeLessThan(135);
    expect(m.a).toBe(0);
    expect(m.b).toBe(m.d.length - 1);
    expect(Math.min(...m.c)).toBe(m.c[m.m]);
    expect(m.d[m.b]).toBe(m.days);
  });
});

test.describe('the words', () => {
  test('a length of time reads the way a person says it', () => {
    const cases: [number, string][] = [
      [0, '1 day'], [1, '1 day'], [13, '13 days'], [14, '2 weeks'], [80, '11 weeks'], [92, '3 months'],
      [487, '16 months'], [731, '2 years'], [3105, '8.5 years'], [3650, '10 years'], [4750, '13 years'],
    ];
    for (const [d, words] of cases) expect(term(d), String(d)).toBe(words);
    expect(termRange(92, 274)).toBe('3 to 9 months');
    expect(termRange(92, 3105)).toBe('3 months to 8.5 years');
    expect(termRange(400, 402)).toBe('13 months');
  });

  test('percentages never round into something untrue', () => {
    expect(fallen(-0.4234)).toBe('−42.3%');
    expect(fallen(-0.99997), 'a price cannot lose all of itself').toBe('−99.9%');
    expect(fallen(0)).toBe('0.0%');
    expect(risen(20.84)).toBe('+2,084%');
    expect(risen(0.0002)).toBe('0.0%');
    expect(share(0.0004)).toBe('<1%');
    expect(share(0.9996)).toBe('99%');
    expect(share(1)).toBe('100%');
    expect(sizeStep(0.2, true)).toBe('20%');
    expect(sizeStep(0.4234, true)).toBe('42.3%');
    expect(sizeStep(0.9997, true), 'the same words as `fallen`').toBe('99.9%');
    expect(sizeStep(0.9997, false), 'and as `risen`').toBe('100.0%');
  });

  test('the setting steps through round sizes and keeps today’s own size among them', () => {
    expect(nextSizes('falls', 0.423, 0.423, 0.9)).toEqual({ down: 0.4, up: 0.5 });
    expect(nextSizes('falls', 0.4, 0.423, 0.9).up).toBe(0.423);
    expect(nextSizes('falls', 0.05, 0.1, 0.9).down).toBeNull();
    // Past the biggest it ever had, nothing further can change the answer.
    expect(nextSizes('falls', 0.8, 0.8, 0.3).up).toBeNull();
  });

  test('what past falls of a size say', () => {
    const a = answerFor([['a', 0.2, 10], ['b', 0.5, 300], ['c', 0.3, 40], ['d', 0.4, 20]], 0.25)!;
    expect(a).toMatchObject({ n: 3, middleSize: 0.4, minDays: 20, maxDays: 300, middleDays: 40 });
    expect(a.smallest[0]).toBe('c');
    expect(a.biggest[0]).toBe('b');
    expect(answerFor([['a', 0.2, 10]], 0.3)).toBeNull();
  });

  test('every kind of row says something true and different', () => {
    const base = measure(100, 80, 100, 70, 100, 75).summary;
    const s = { ...base, first: '2000-01-03', last: '2026-12-30', highDate: '2026-10-01' };
    const now = Date.parse('2026-12-31');
    const say = (over: object, mode: 'falls' | 'rises' = 'falls', active = true) =>
      rowSentence({ active, stats: { ...s, ...over } }, mode, now).map((p) => p.text).join('');
    expect(say({})).toBe('Got back once before, in 2 days.');
    expect(say({ backs: { n: 7, min: 92, max: 3105 } })).toBe('Got back before in 3 months to 8.5 years.');
    expect(say({ backs: { n: 0, min: 0, max: 0 } })).toBe('Has never come back from a fall this deep.');
    expect(say({ everBack: false })).toBe('Never back at its first high, set Oct 2026.');
    expect(say({ newHigh: true })).toBe('Touched a new high on 30 Dec.');
    expect(say({ below: -0.04, backs: { n: 9, min: 10, max: 3000 } })).toBe('Small fall. Bigger ones took 10 days to 8.2 years.');
    expect(say({ below: -0.04, backs: { n: 0, min: 0, max: 0 } })).toBe('Small fall so far.');
    expect(say({ last: '2026-10-30' })).toMatch(/Prices stop at 30 Oct 2026\.$/);
    expect(say({ first: '2024-04-01' })).toMatch(/Only 2\.7 years of prices\.$/);
    expect(say({}, 'falls', false)).toBe('No longer trading since Dec 2026.');
    const rise = { up: 0.3, lowDate: '2026-11-01', since: '2000-02-01', share: 0.5, n: 4, min: 0.35, max: 20.84 };
    expect(say({ rise }, 'rises')).toBe('Past rises went on to +35.0% to +2,084%.');
    expect(say({ rise: { ...rise, n: 0 } }, 'rises')).toBe('Its biggest rise so far.');
    expect(rowSentence({ active: true, stats: null }, 'falls', now)[0]!.text).toMatch(/No prices yet/);
    expect(rowSentence({ active: true, stats: null, waiting: true }, 'falls', now)[0]!.text).toMatch(/Getting its prices/);
  });
});

test.describe('the list', () => {
  const item = (ticker: string): WatchItem => ({ ticker, name: ticker, market: 'us', currency: 'USD', active: true, stats: null });
  const list = ['A', 'B', 'C'].map(item);
  const names = (l: WatchItem[]) => l.map((i) => i.ticker).join('');

  test('add, remove, undo and reorder', () => {
    expect(names(applyChange(list, { op: 'remove', ticker: 'B' }))).toBe('AC');
    expect(names(applyChange(list, { op: 'add', ticker: 'D' }, item('D')))).toBe('ABCD');
    expect(names(applyChange(list, { op: 'add', ticker: 'D', before: 'B' }, item('D')))).toBe('ADBC');
    expect(names(applyChange(list, { op: 'add', ticker: 'B' }, item('B'))), 'never twice').toBe('ABC');
    expect(names(applyChange(list, { op: 'order', tickers: ['C', 'A'] })), 'one not named goes last').toBe('CAB');
  });

  test('the remembered view survives nonsense', () => {
    expect(readPrefs(undefined)).toEqual({ mode: 'falls', sort: 'rare' });
    expect(readPrefs('rises.mine')).toEqual({ mode: 'rises', sort: 'mine' });
    expect(readPrefs('<script>')).toEqual({ mode: 'falls', sort: 'rare' });
  });

  test('stored measurements carry the version of the code that made them', () => {
    expect(WATCH_CALC).toBeGreaterThanOrEqual(1);
  });
});
