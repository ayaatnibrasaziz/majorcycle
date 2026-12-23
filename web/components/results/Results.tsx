'use client';

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { FolderSearch, Loader2, SearchX, Sparkles } from 'lucide-react';

import { useAnalysis, useRunRestored } from '@/lib/analysis';
import { track } from '@/lib/analytics';
import { horizonQueryFromRequest } from '@/lib/horizon';
import { downloadCsv, toCsv } from '@/lib/ratings';
import { downloadXlsx } from '@/lib/xlsx';
import type { Market, OverallLabel, RunResult, SkippedStatus } from '@/lib/types';
import { exampleDate } from '@/lib/tour/client';
import { useTourView } from '@/lib/tour/store';

import { InterruptedRunNotice } from '@/components/run/InterruptedRunNotice';
import { Dialog, DialogSheetContent, DialogTitle } from '@/components/ui/dialog';

import { AppliedFilters } from './AppliedFilters';
import { BriefingCard } from './BriefingCard';
import { OpportunityMap, OpportunityMapTip } from './OpportunityMap';
import { QuickSort, ResultsToolbar } from './ResultsToolbar';
import { ResultsTable } from './ResultsTable';
import { SkippedTickers } from './SkippedTickers';
import { CSV_COLUMNS, FIELD_BY_KEY, buildRows, type ViewMode } from './columns';
import {
  INITIAL_FILTER,
  NEGATIVE_LABELS,
  POSITIVE_LABELS,
  applyFilters,
  isFilterActive,
  onlyTier,
  runMarkets,
  showOnlyTiers,
  showsExactly,
  sortRows,
  toggleTier,
  type FilterState,
} from './filters';

/** What an example-only reader has before the example arrives. */
const NOTHING_YET = {
  results: [] as RunResult[],
  unavailable: [] as string[],
  params: null,
  runMeta: null,
  progress: { running: false } as const,
};

export type ResultsLookup = Record<string, { name: string | null; sector: string | null; market: Market }>;

// Results orchestrator. Reads the SAME in-memory results as the Run tab via
// useAnalysis() (which itself hydrates from the sessionStorage snapshot), so
// navigating Run → Results and back, or a soft reload, keeps the run with no
// recompute. Ratings are DERIVED here from those results — never read from or
// written to the DB (CLAUDE.md #15). `lookup` (company name / sector / market)
// comes from the cached light universe index, passed by the server page.

export function Results({
  lookup,
  exampleOnly = false,
}: {
  lookup: ResultsLookup;
  /**
   * A reader without access, here only because the onboarding tour is showing its example
   * (`?tour=1`). Their own stored results are NEVER drawn: the server refused those.
   */
  exampleOnly?: boolean;
}) {
  const analysis = useAnalysis();
  const { example } = analysis;
  const { results, unavailable, params, runMeta, progress } =
    exampleOnly && !example ? NOTHING_YET : analysis;
  const looked = useRunRestored();
  const restored = looked || !!example || exampleOnly;

  const rows = useMemo(() => buildRows(results, lookup), [results, lookup]);

  // The horizon this run used, as a `?…` suffix for every detail-page link on
  // this surface — so opening a stock lands on the SAME Major Cycle window that
  // produced its row, not the page's Medium default.
  const horizonQuery = horizonQueryFromRequest(params);

  // Live status for the "couldn't be scored" tickers (in listings? covered?
  // already requested?) so the strip shows the right state up front. One batch
  // call when the unavailable set changes; setState only runs after the await.
  const [skippedStatus, setSkippedStatus] = useState<Record<string, SkippedStatus>>({});
  const unavailableKey = unavailable.join(',');
  useEffect(() => {
    if (unavailable.length === 0) return;
    const ctrl = new AbortController();
    void (async () => {
      try {
        const res = await fetch('/api/listings/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symbols: unavailable }),
          signal: ctrl.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as { statuses?: Record<string, SkippedStatus> };
        setSkippedStatus(json.statuses ?? {});
      } catch {
        // aborted or non-fatal — strip falls back to a neutral state
      }
    })();
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unavailableKey]);

  const [filter, setFilterState] = useState<FilterState>(INITIAL_FILTER);
  const setFilter = useCallback((fn: (f: FilterState) => FilterState) => setFilterState(fn), []);
  // Scroll target for the briefing's pills — applying a filter from up in the briefing
  // should bring the list into view.
  const tableRef = useRef<HTMLDivElement>(null);
  // Every size starts on Simple (simplify plan, Stage 3): the four scores a reader
  // came for, before the ratios.
  const [viewMode, setViewMode] = useState<ViewMode>('simple');
  const [sortKey, setSortKey] = useState('overall');
  const [sortAsc, setSortAsc] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);

  // The onboarding tour's two tips (steps 7 and 8), as a state rather than a click: once
  // the reader has pressed a tip it stays applied through Back, a reload and the way back
  // from a stock, and going back before it undoes it.
  const tourStep = useTourView()?.step ?? null;
  const tipsOn = tourStep === null || tourStep < 6 ? null : tourStep >= 9 ? 2 : tourStep >= 8 ? 1 : 0;
  // Tip 1 is never applied to a list with nobody on it: an empty table teaches nothing.
  const anyGood = rows.some((r) => POSITIVE_LABELS.includes(r.overallLabel));
  const tips = tipsOn === null || rows.length === 0 ? null : `${tipsOn}|${anyGood}`;
  const [tipsShown, setTipsShown] = useState<string | null>(null);
  if (tips !== null && tips !== tipsShown) {
    setTipsShown(tips);
    setFilterState(tipsOn! >= 1 && anyGood ? showOnlyTiers(INITIAL_FILTER, POSITIVE_LABELS) : INITIAL_FILTER);
    setSortKey(tipsOn! >= 2 ? 'cyclePos' : 'overall');
    setSortAsc(false);
  }
  const pickerOpen = useRef(false);
  const onPickerChange = useCallback((open: boolean) => {
    pickerOpen.current = open;
  }, []);

  const markets = useMemo(() => runMarkets(rows), [rows]);
  // ⚠️ THE LIST FOLLOWS THE CONTROLS, one beat later (2026-12-23). The button a reader
  // pressed is drawn first and the list re-orders behind it: sorting a full screen held a
  // mid-range phone for 0.7 s, and a slow laptop for 2.6 s, with nothing on screen to say
  // the press had landed. Everything that describes the LIST reads these; every control
  // reads the state itself.
  const listFilter = useDeferredValue(filter);
  const listSortKey = useDeferredValue(sortKey);
  const listSortAsc = useDeferredValue(sortAsc);
  const listView = useDeferredValue(viewMode);
  const listBehind =
    listFilter !== filter || listSortKey !== sortKey || listSortAsc !== sortAsc || listView !== viewMode;
  const filtered = useMemo(() => applyFilters(rows, listFilter), [rows, listFilter]);
  // The map follows every filter EXCEPT the tier list, which it draws as its legend:
  // a tier switched off must still have a chip to switch it back on.
  const mapRows = useMemo(() => applyFilters(rows, { ...listFilter, hiddenTiers: [] }), [rows, listFilter]);
  const sorted = useMemo(() => sortRows(filtered, listSortKey, listSortAsc), [filtered, listSortKey, listSortAsc]);

  // A Market choice is offered only when the run spans more than one market. A run's
  // rows only ever grow, so a market that was offered never stops being offered and a
  // Market filter cannot be stranded without its control.

  // Which controls a reader actually uses on the results (Analytics, 2026-11-27): one
  // `filter_results` per control per visit — the first time it changes — so typing in
  // the search box is one event, not one per keystroke. Names only, never the values.
  const usedControls = useRef(new Set<string>());
  const lastSeen = useRef({ filter, viewMode, sortKey });
  useEffect(() => {
    const prev = lastSeen.current;
    lastSeen.current = { filter, viewMode, sortKey };
    const changed = (Object.keys(filter) as Array<keyof FilterState>)
      .filter((k) => prev.filter[k] !== filter[k])
      .map(String);
    if (prev.viewMode !== viewMode) changed.push('view_mode');
    if (prev.sortKey !== sortKey) changed.push('sort');
    for (const control of changed) {
      if (usedControls.current.has(control)) continue;
      usedControls.current.add(control);
      track('filter_results', { filter: control });
    }
  }, [filter, viewMode, sortKey]);

  const clearFilters = () => setFilter(() => INITIAL_FILTER);

  // Choosing a column to sort by (the pop-up, the one-tap row): the same default as a
  // desktop header click on a new column.
  const onSortKey = (key: string) => {
    setSortKey(key);
    setSortAsc(FIELD_BY_KEY[key]?.type === 'text');
  };

  const onSort = (key: string) => {
    if (key === sortKey) {
      setSortAsc((a) => !a);
    } else {
      setSortKey(key);
      // Text columns read better ascending; scores/numbers best-first (desc).
      setSortAsc(FIELD_BY_KEY[key]?.type === 'text');
    }
  };

  // ⚠️ Not while the tour is showing the page (owner, 2026-12-20): the tour scrolls the page
  // itself, and this jump fought it, so step 7's filter sent the page 270px in one frame on a
  // phone before the tour scrolled it back.
  const toList = useCallback(() => {
    if (document.documentElement.dataset.tour) return;
    tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  // A tier badge on a row or card: just that tier, and its chip says so.
  // Stable, because every row holds it: a new one each time would redraw them all.
  const onTierFilter = useCallback(
    (label: OverallLabel) => {
      setFilter((f) => onlyTier(f, label));
      toList();
    },
    [setFilter, toList],
  );

  const onToggleTier = (label: OverallLabel) => setFilter((f) => toggleTier(f, label));

  const onPill = (labels: OverallLabel[]) => {
    setFilter((f) => showOnlyTiers(f, labels));
    toList();
  };

  // Every download used to be called `majorcycle_results`, so a second screen saved
  // over (or beside, as "(1)") the first. The run's date and horizon tell them apart.
  const fileName = exportFileName(runMeta?.startedAt ?? null, params?.preset ?? null);
  const onExport = () => {
    downloadCsv(`${fileName}.csv`, toCsv(sorted, CSV_COLUMNS));
    track('export_results', { format: 'csv', rows: sorted.length });
  };
  const onExportXlsx = () => {
    void downloadXlsx(`${fileName}.xlsx`, sorted, CSV_COLUMNS);
    track('export_results', { format: 'xlsx', rows: sorted.length });
  };

  // ── Empty: no usable results ───────────────────────────────────────────────
  if (exampleOnly && !example) {
    return (
      <div className="results-empty" role="status">
        <FolderSearch className="results-empty-icon" aria-hidden="true" />
        <div className="results-empty-title">Opening the example screen</div>
        <div className="results-empty-text">
          This opens inside the tour. To start it, go to{' '}
          <Link href="/account" className="results-empty-link">
            Account
          </Link>{' '}
          and choose Take the tour.
        </div>
      </div>
    );
  }
  // Not read back yet: say so, never "No analysis run yet" (lib/analysis.tsx, `useRunRestored`).
  if (!restored) {
    return (
      <div className="results-empty" role="status" data-results-opening>
        <Loader2 className="results-empty-icon animate-spin motion-reduce:animate-none" aria-hidden="true" />
        <div className="results-empty-title">Opening your results</div>
      </div>
    );
  }
  if (rows.length === 0) {
    const ran = runMeta != null || results.length > 0;
    return (
      <div>
        <InterruptedRunNotice showRunLink />
        {unavailable.length > 0 && (
          <SkippedTickers unavailable={unavailable} lookup={lookup} statusMap={skippedStatus} horizonQuery={horizonQuery} />
        )}
        <div className="results-empty">
          {progress.running ? (
            // ⚠️ This branch used to be reachable only as "finished": mid-run, before the
            // first batch came back, the page said "Your run finished — none scored"
            // about a run that was still going (beta review C-6).
            <>
              <Loader2 className="results-empty-icon animate-spin motion-reduce:animate-none" aria-hidden="true" />
              <div className="results-empty-title">Your analysis is still running</div>
              <div className="results-empty-text">
                Results appear here as each batch comes back. You can follow it on the{' '}
                <Link href="/run" className="results-empty-link">
                  Screener
                </Link>{' '}
                tab.
              </div>
            </>
          ) : ran ? (
            <>
              <SearchX className="results-empty-icon" aria-hidden="true" />
              <div className="results-empty-title">No stocks could be scored</div>
              <div className="results-empty-text">
                Your run finished, but none of the selected tickers produced a Major Cycle reading.
                See the skipped list above, then{' '}
                <Link href="/run" className="results-empty-link">
                  run a new analysis
                </Link>
                .
              </div>
            </>
          ) : (
            <>
              <FolderSearch className="results-empty-icon" aria-hidden="true" />
              <div className="results-empty-title">No analysis run yet</div>
              <div className="results-empty-text">
                Pick some stocks in the{' '}
                <Link href="/run" className="results-empty-link">
                  Screener
                </Link>{' '}
                tab and your ranked results will appear here.
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ── Populated ──────────────────────────────────────────────────────────────
  // ⚠️ No <h1> here: the page's one h1 is the header's "Results". This component used
  // to add a second, visually hidden — two h1s on one page.
  const filteredView = isFilterActive(listFilter);
  return (
    <div className="results-layout">
      {example ? (
        <div className="tour-example-note" data-tour-example-note>
          <Sparkles className="mt-px h-3.5 w-3.5 flex-shrink-0" aria-hidden="true" />
          <p>
            <strong>Example screen</strong>
            {` · a real ${example.label} Long-Term screen from ${exampleDate(example.asOf)}. It used none of your screens.`}
          </p>
        </div>
      ) : (
        <InterruptedRunNotice showRunLink olderResultsBelow />
      )}
      {progress.running && (
        <div className="results-running" role="status">
          <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          Still running: {rows.length} of {runMeta?.tickerCount ?? rows.length} stocks scored so far. The
          list and map fill in as more come back.
        </div>
      )}
      <BriefingCard
        rows={rows}
        params={params}
        runMeta={runMeta}
        constructiveOn={showsExactly(filter, POSITIVE_LABELS)}
        weakOn={showsExactly(filter, NEGATIVE_LABELS)}
        onConstructive={() => onPill(POSITIVE_LABELS)}
        onWeak={() => onPill(NEGATIVE_LABELS)}
        horizonQuery={horizonQuery}
      />
      {unavailable.length > 0 && (
        <SkippedTickers unavailable={unavailable} lookup={lookup} statusMap={skippedStatus} horizonQuery={horizonQuery} />
      )}

      <div ref={tableRef} className="results-list" data-results-list aria-busy={listBehind || undefined}>
        <ResultsToolbar
          rows={rows}
          markets={markets}
          filter={filter}
          setFilter={setFilter}
          viewMode={viewMode}
          onViewMode={setViewMode}
          sortKey={sortKey}
          sortAsc={sortAsc}
          onSortKey={onSortKey}
          onSortDir={() => setSortAsc((a) => !a)}
          resultCount={sorted.length}
          onOpenMap={() => setMapOpen(true)}
          onExport={onExport}
          onExportXlsx={onExportXlsx}
        />

        <QuickSort sortKey={sortKey} sortAsc={sortAsc} onSortKey={onSortKey} />

        <AppliedFilters filter={filter} setFilter={setFilter} />

        {/* Always in the page so a screen reader hears the count change — including
            when the filters are cleared and it stops being shown. */}
        <div
          className={filteredView ? 'result-count' : 'sr-only'}
          role="status"
          aria-live="polite"
          data-result-count
        >
          {filteredView
            ? `${sorted.length} of ${rows.length} result${rows.length === 1 ? '' : 's'}`
            : `${rows.length} result${rows.length === 1 ? '' : 's'}`}
        </div>

        {sorted.length > 0 ? (
          <ResultsTable
            rows={sorted}
            viewMode={listView}
            sortKey={sortKey}
            sortAsc={sortAsc}
            onSort={onSort}
            onTierFilter={onTierFilter}
            horizonQuery={horizonQuery}
          />
        ) : (
          <div className="results-empty">
            <SearchX className="results-empty-icon" aria-hidden="true" />
            <div className="results-empty-title">No stocks match your filters</div>
            <div className="results-empty-text">
              Your analysis ran successfully, but nothing matches the current search or filters. Try
              widening them or{' '}
              <button type="button" className="results-empty-link" onClick={clearFilters}>
                clear all filters
              </button>
              .
            </div>
          </div>
        )}
      </div>

      {/* The Opportunity map, from More (simplify plan, Stage 3): a sheet on a phone, a
          large pop-up from 768px. It shares the list's tier switches, so hiding a tier
          on its legend hides it in the list behind. */}
      <Dialog open={mapOpen} onOpenChange={setMapOpen}>
        <DialogSheetContent
          aria-describedby={undefined}
          data-map-dialog
          className="min-[768px]:w-[min(920px,calc(100vw-2rem))] min-[768px]:max-h-[90vh]"
          onOpenAutoFocus={(e) => {
            // Focus the pop-up itself, not its first control: that is the title's ⓘ,
            // and focusing it opens its bubble over the map before anything is read.
            e.preventDefault();
            (e.currentTarget as HTMLElement).focus();
          }}
          onEscapeKeyDown={(e) => {
            // Escape closes the stack picker first, then the map.
            if (pickerOpen.current) e.preventDefault();
          }}
        >
          <div className="flex flex-shrink-0 items-center gap-2 border-b border-[var(--border)] px-[18px] py-[15px] pr-14">
            <DialogTitle className="card-title">Opportunity Map — Financial Health vs Valuation</DialogTitle>
            <OpportunityMapTip />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">
            <OpportunityMap
              rows={mapRows}
              totalCount={rows.length}
              hiddenTiers={filter.hiddenTiers}
              onToggleTier={onToggleTier}
              horizonQuery={horizonQuery}
              onPickerChange={onPickerChange}
            />
          </div>
        </DialogSheetContent>
      </Dialog>
    </div>
  );
}

/** `majorcycle_results_2026-10-02_medium` — the run's own date and horizon. */
function exportFileName(startedAt: string | null, preset: string | null): string {
  const d = startedAt ? new Date(startedAt) : new Date();
  const day = Number.isNaN(d.getTime())
    ? ''
    : `_${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `majorcycle_results${day}${preset ? `_${preset}` : ''}`;
}
