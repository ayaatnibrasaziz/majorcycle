'use client';

import { useId, useState } from 'react';
import { ArrowDownUp, ChevronDown } from 'lucide-react';

import { InfoTip } from '@/components/ui/InfoTip';
import { OVERALL_LABELS, tierFromLabel } from '@/lib/ratings';
import { RATING_BANDS_TEXT } from '@/lib/ratingDefinition';
import { marketLabel } from '@/lib/ticker';
import type { Market, OverallLabel } from '@/lib/types';

import { AdvancedFilters } from './AdvancedFilters';
import {
  FIELD_BY_KEY,
  VIEW_MODES,
  VIEW_MODE_LABELS,
  columnsForBand,
  type ResultRow,
  type ViewMode,
} from './columns';
import { ruleIsStated, toggleTier, type AdvRule, type FilterState } from './filters';

/*
 * EVERY filter the Results list has, in one place (simplify plan, Stage 3 — owner-
 * approved 2026-12-10). The same controls fill the phone/tablet "Sort & filter" pop-up
 * and the desktop "Filter" panel; only the pop-up adds Sort and Detail level, because a
 * desktop sorts from the table's headings and keeps Detail level on the toolbar. One
 * component, so the two can never offer different filters (11c).
 *
 * Every control applies AT ONCE — the list behind updates as the reader taps — so the
 * pop-up's "Show N results" only closes it, and says what they will find.
 */

export const MIN_RATING_OPTIONS = [
  { value: 0, label: 'Any' },
  { value: 50, label: '50+' },
  { value: 65, label: '65+' },
  { value: 80, label: '80+' },
] as const;

const VIEW_ORDER: ViewMode[] = ['simple', 'analyst', 'full'];

export function ResultsFilters({
  rows,
  markets,
  filter,
  setFilter,
  sortAndDetail,
}: {
  /** Every scored row of the run — the advanced rules offer the values present in it. */
  rows: ResultRow[];
  /** The markets in this run. The Market choice shows only when there is more than one. */
  markets: Market[];
  filter: FilterState;
  setFilter: (fn: (f: FilterState) => FilterState) => void;
  /** Sort and Detail level, for the pop-up below 1024px. */
  sortAndDetail?: {
    viewMode: ViewMode;
    onViewMode: (mode: ViewMode) => void;
    sortKey: string;
    sortAsc: boolean;
    onSortKey: (key: string) => void;
    onSortDir: () => void;
  };
}) {
  const id = useId();
  const stated = filter.rules.filter(ruleIsStated).length;
  // Open from the start when a rule is already set, so a reader coming back to the
  // pop-up sees the rule that is narrowing their list.
  const [moreOpen, setMoreOpen] = useState(filter.rules.length > 0);

  return (
    <div className="rf">
      {sortAndDetail && <SortAndDetail id={id} {...sortAndDetail} />}

      <section className="rf-group" aria-labelledby={`${id}-tier`}>
        <div className="rf-label-row">
          <h3 id={`${id}-tier`} className="rf-label">
            Rating tier
          </h3>
          <InfoTip title="Rating tier">
            Our five rating tiers, from the Overall score: {RATING_BANDS_TEXT}. Tap a tier to show
            or hide it. The tiers are our ratings, not buy or sell calls.
          </InfoTip>
        </div>
        <div className="rf-tiers">
          {OVERALL_LABELS.map((label) => {
            const on = !filter.hiddenTiers.includes(label);
            return (
              <button
                key={label}
                type="button"
                className={`tier-chip tier-chip--${tierFromLabel(label)}`}
                aria-pressed={on}
                onClick={() => setFilter((f) => toggleTier(f, label as OverallLabel))}
              >
                <span className="tier-chip-dot" aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </section>

      {markets.length > 1 && (
        <section className="rf-group" aria-labelledby={`${id}-market`}>
          <h3 id={`${id}-market`} className="rf-label">
            Market
          </h3>
          <div className="rf-seg" style={{ gridTemplateColumns: `repeat(${markets.length + 1}, minmax(0, 1fr))` }}>
            <SegButton pressed={filter.market === ''} onClick={() => setFilter((f) => ({ ...f, market: '' }))}>
              All
            </SegButton>
            {markets.map((m) => (
              <SegButton
                key={m}
                pressed={filter.market === m}
                onClick={() => setFilter((f) => ({ ...f, market: f.market === m ? '' : m }))}
              >
                {marketLabel(m)}
              </SegButton>
            ))}
          </div>
        </section>
      )}

      <section className="rf-group" aria-labelledby={`${id}-min`}>
        <h3 id={`${id}-min`} className="rf-label">
          Min rating
        </h3>
        <div className="rf-seg" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          {MIN_RATING_OPTIONS.map((o) => (
            <SegButton
              key={o.value}
              pressed={filter.minRating === o.value}
              onClick={() => setFilter((f) => ({ ...f, minRating: o.value }))}
            >
              {o.label}
            </SegButton>
          ))}
        </div>
      </section>

      <div className="rf-more">
        <button
          type="button"
          className="rf-more-toggle"
          aria-expanded={moreOpen}
          aria-controls={`${id}-rules`}
          onClick={() => setMoreOpen((o) => !o)}
        >
          <span>
            More filters
            {stated > 0 && <span className="rf-more-count"> · {stated}</span>}
          </span>
          <ChevronDown className={`h-4 w-4 transition-transform ${moreOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
        </button>
        <div id={`${id}-rules`} hidden={!moreOpen}>
          <AdvancedFilters
            embedded
            rows={rows}
            rules={filter.rules}
            onChange={(rules: AdvRule[]) => setFilter((f) => ({ ...f, rules }))}
          />
        </div>
      </div>
    </div>
  );
}

function SortAndDetail({
  id,
  viewMode,
  onViewMode,
  sortKey,
  sortAsc,
  onSortKey,
  onSortDir,
}: {
  id: string;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  sortKey: string;
  sortAsc: boolean;
  onSortKey: (key: string) => void;
  onSortDir: () => void;
}) {
  // Sorts by exactly the columns the desktop table shows in this view. A key picked in
  // a wider view stays listed, so the box never claims an order it isn't using.
  const sortFields = VIEW_MODES[viewMode].flatMap((b) => columnsForBand(b));
  const current = FIELD_BY_KEY[sortKey];
  if (current && !sortFields.some((f) => f.key === sortKey)) sortFields.unshift(current);
  const isText = current?.type === 'text' || current?.type === 'categorical';
  const dirLabel = isText ? (sortAsc ? 'A to Z' : 'Z to A') : sortAsc ? 'Low to high' : 'High to low';

  return (
    <>
      <section className="rf-group">
        <label htmlFor={`${id}-sort`} className="rf-label">
          Sort by
        </label>
        <div className="rf-sort-row">
          <select
            id={`${id}-sort`}
            className="filter-select rf-select"
            value={sortKey}
            onChange={(e) => onSortKey(e.target.value)}
          >
            {sortFields.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </select>
          {/* The direction IS the label, so the button names what it shows; pressing it
              flips it. aria-live would announce the flip; the visible text already
              changes under the reader's finger. */}
          <button type="button" className="filter-select rf-dir" onClick={onSortDir}>
            <ArrowDownUp className="h-3.5 w-3.5" aria-hidden="true" />
            {dirLabel}
          </button>
        </div>
      </section>

      <section className="rf-group" aria-labelledby={`${id}-detail`}>
        <div className="rf-label-row">
          <h3 id={`${id}-detail`} className="rf-label">
            Detail level
          </h3>
          <InfoTip title="Detail level">
            Simple shows our scores. Analyst adds the price, the analyst targets and the Major
            Cycle figures. Full adds every ratio we hold — valuation, profitability, balance sheet
            and growth.
          </InfoTip>
        </div>
        <div className="rf-seg" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
          {VIEW_ORDER.map((mode) => (
            <SegButton key={mode} pressed={viewMode === mode} onClick={() => onViewMode(mode)}>
              {VIEW_MODE_LABELS[mode]}
            </SegButton>
          ))}
        </div>
      </section>
    </>
  );
}

function SegButton({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button type="button" className="rf-seg-btn" aria-pressed={pressed} onClick={onClick}>
      {children}
    </button>
  );
}
