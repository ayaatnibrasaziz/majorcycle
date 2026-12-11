import { expect, test } from '@playwright/test';

import { buildRows } from '../components/results/columns';
import {
  INITIAL_FILTER,
  NEGATIVE_LABELS,
  POSITIVE_LABELS,
  activeFilterCount,
  applyFilters,
  defaultRule,
  isFilterActive,
  onlyTier,
  ruleChipLabel,
  ruleIsStated,
  runMarkets,
  showOnlyTiers,
  showsExactly,
  shownTiers,
  tierSummary,
  toggleTier,
} from '../components/results/filters';
import { CHUNK_SIZE, chunkSizeFor } from '../lib/analysis';
import { RUN_SNAPSHOT } from './fixtures/runSnapshot';

/**
 * The Results table and the Opportunity Map share ONE list of tiers switched off
 * (owner, 2026-10-02: "both the table and opportunity map is linked"), and a small
 * screen is split so its progress bar can move (beta review C-15). Pure and
 * credential-free: these drive the real functions both surfaces call.
 */

const rows = () => buildRows(RUN_SNAPSHOT.results, {});
const tiersOf = (f: typeof INITIAL_FILTER) =>
  [...new Set(applyFilters(rows(), f).map((r) => r.overallLabel))].sort();

test.describe('one tier list for the table and the map', () => {
  test('hiding a tier on the map hides it in the table', () => {
    const f = toggleTier(INITIAL_FILTER, 'Bearish');
    expect(tiersOf(f)).not.toContain('Bearish');
    expect(tiersOf(f)).toContain('Cautious');
    // ...and switching it back on restores it.
    expect(tiersOf(toggleTier(f, 'Bearish'))).toContain('Bearish');
  });

  test('the dropdown picks one tier, and the map legend then shows only that one on', () => {
    const f = onlyTier(INITIAL_FILTER, 'Constructive');
    expect(shownTiers(f)).toEqual(['Constructive']);
    expect(tiersOf(f)).toEqual(['Constructive']);
  });

  test('asking for the only tier showing again shows every tier', () => {
    const f = onlyTier(onlyTier(INITIAL_FILTER, 'Neutral'), 'Neutral');
    expect(f.hiddenTiers).toEqual([]);
  });

  test('"All Tiers" clears whatever the legend switched off', () => {
    const f = onlyTier(toggleTier(toggleTier(INITIAL_FILTER, 'Bearish'), 'Neutral'), '');
    expect(f.hiddenTiers).toEqual([]);
  });

  test('CONTROL: the map is given every non-tier filter, so a search narrows it too', () => {
    // Results.tsx hands the map `applyFilters(rows, { ...filter, hiddenTiers: [] })`.
    const f = { ...toggleTier(INITIAL_FILTER, 'Bearish'), query: 'AAAA' };
    const forMap = applyFilters(rows(), { ...f, hiddenTiers: [] });
    expect(forMap.map((r) => r.ticker)).toEqual(['AAAA']);
  });
});

test.describe('a small screen is split so the progress bar moves', () => {
  for (const [n, size] of [[1, 1], [8, 1], [20, 3], [25, 4], [100, 13], [200, 25]] as const) {
    test(`${n} tickers → requests of ${size}`, () => expect(chunkSizeFor(n)).toBe(size));
  }

  test('CONTROL: a large screen still uses the full chunk', () => {
    expect(chunkSizeFor(761)).toBe(CHUNK_SIZE);
  });
});

/**
 * The simplify plan (Stage 3) folded the briefing's "quick" filters INTO the tier list,
 * so the pill, the tier chips and the applied-filter chip can never disagree about what
 * is showing. These drive the real functions the three of them call.
 */
test.describe('the briefing pills, the chips and the badge read one state', () => {
  test('a pill shows exactly its tiers, and pressing it again shows every tier', () => {
    const on = showOnlyTiers(INITIAL_FILTER, POSITIVE_LABELS);
    expect(shownTiers(on)).toEqual(['High Conviction', 'Constructive']);
    expect(tierSummary(on)).toBe('Constructive or better');
    expect(showsExactly(on, POSITIVE_LABELS)).toBe(true);
    expect(showOnlyTiers(on, POSITIVE_LABELS).hiddenTiers).toEqual([]);
    expect(tierSummary(showOnlyTiers(INITIAL_FILTER, NEGATIVE_LABELS))).toBe('Cautious / Bearish');
  });

  test('the chip names a single tier, and counts any other mix', () => {
    expect(tierSummary(INITIAL_FILTER)).toBeNull();
    expect(tierSummary(onlyTier(INITIAL_FILTER, 'Neutral'))).toBe('Neutral');
    expect(tierSummary(toggleTier(INITIAL_FILTER, 'Bearish'))).toBe('4 of 5 tiers');
  });

  test('a rule with a blank box is not a filter: no chip, no badge, not "filtered"', () => {
    const blank = defaultRule('health');
    const f = { ...INITIAL_FILTER, rules: [blank] };
    expect(ruleIsStated(blank)).toBe(false);
    expect(activeFilterCount(f)).toBe(0);
    expect(isFilterActive(f)).toBe(false);
  });

  test('CONTROL: a stated rule, a market and a minimum each count once, and read in words', () => {
    const rule = { ...defaultRule('health'), value: '80' };
    const f = { ...toggleTier(INITIAL_FILTER, 'Bearish'), market: 'au' as const, minRating: 65, rules: [rule] };
    expect(activeFilterCount(f)).toBe(4);
    expect(isFilterActive(f)).toBe(true);
    expect(ruleChipLabel(rule)).toBe('Health ≥ 80');
    const between = { ...defaultRule('pe'), op: 'between' as const, value: ['5', '20'] };
    expect(ruleChipLabel(between)).toBe('P/E 5–20');
  });

  test('the markets offered are the ones in the run, in a fixed order', () => {
    expect(runMarkets(rows())).toEqual(['us']);
    const mixed = buildRows(RUN_SNAPSHOT.results.slice(0, 3), {
      AAAA: { name: null, sector: null, market: 'ca' },
      BBBB: { name: null, sector: null, market: 'us' },
      CCCC: { name: null, sector: null, market: 'au' },
    });
    expect(runMarkets(mixed)).toEqual(['us', 'au', 'ca']);
  });
});
