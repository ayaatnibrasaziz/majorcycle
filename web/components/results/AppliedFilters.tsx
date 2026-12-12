'use client';

import { X } from 'lucide-react';

import { marketLabel } from '@/lib/ticker';

import {
  activeFilterCount,
  ruleChipLabel,
  ruleIsStated,
  tierSummary,
  type FilterState,
} from './filters';

/*
 * The filters in force, one chip each, under the toolbar (simplify plan, Stage 3).
 * The filters themselves live in a pop-up, so without these a narrowed list would not
 * say WHY it is narrow. Each ✕ removes just that filter; "Clear all" removes every one.
 * The search box is not a chip — its words are already on screen above.
 *
 * A rule whose box is still blank filters nothing (`ruleIsStated`), so it gets no chip.
 */
export function AppliedFilters({
  filter,
  setFilter,
}: {
  filter: FilterState;
  setFilter: (fn: (f: FilterState) => FilterState) => void;
}) {
  if (activeFilterCount(filter) === 0) return null;

  const chips: Array<{ key: string; label: string; remove: () => void }> = [];
  const tiers = tierSummary(filter);
  if (tiers) chips.push({ key: 'tiers', label: tiers, remove: () => setFilter((f) => ({ ...f, hiddenTiers: [] })) });
  if (filter.market) {
    chips.push({
      key: 'market',
      label: `${marketLabel(filter.market)} only`,
      remove: () => setFilter((f) => ({ ...f, market: '' })),
    });
  }
  if (filter.minRating > 0) {
    chips.push({
      key: 'min',
      label: `Min rating ${filter.minRating}+`,
      remove: () => setFilter((f) => ({ ...f, minRating: 0 })),
    });
  }
  for (const rule of filter.rules.filter(ruleIsStated)) {
    chips.push({
      key: `rule-${rule.id}`,
      label: ruleChipLabel(rule),
      remove: () => setFilter((f) => ({ ...f, rules: f.rules.filter((r) => r.id !== rule.id) })),
    });
  }

  return (
    <ul className="applied-filters" aria-label="Filters applied" data-applied-filters>
      {chips.map((c) => (
        <li key={c.key}>
          {/* One button per chip, named by what it does: the label alone would read as a
              control that shows the filter, not one that removes it. The visible words
              start the name, so speech input can say what it sees (11ax). */}
          <button type="button" className="applied-chip" onClick={c.remove} data-applied-chip={c.key}>
            {c.label}
            <span className="sr-only">, remove</span>
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </li>
      ))}
      <li>
        <button
          type="button"
          className="applied-clear"
          onClick={() => setFilter((f) => ({ ...f, hiddenTiers: [], market: '', minRating: 0, rules: [] }))}
        >
          Clear all
        </button>
      </li>
    </ul>
  );
}
