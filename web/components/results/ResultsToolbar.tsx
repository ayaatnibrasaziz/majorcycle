'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ChevronDown,
  FileSpreadsheet,
  FileText,
  ListFilter,
  MoreHorizontal,
  Search,
  ScatterChart as MapIcon,
  X,
} from 'lucide-react';

import { Dialog, DialogSheetContent, DialogTitle } from '@/components/ui/dialog';
import { RESULTS_TABLE_MIN_PX, SHELL_DESKTOP_MIN_PX } from '@/lib/shell';
import { adoptEarlyInput } from '@/lib/useHydrated';
import { useMinWidth } from '@/lib/useMinWidth';
import type { Market } from '@/lib/types';

import { FIELD_BY_KEY, VIEW_MODE_LABELS, type ResultRow, type ViewMode } from './columns';
import { activeFilterCount, type FilterState } from './filters';
import { ResultsFilters } from './ResultsFilters';

/*
 * The Results toolbar (simplify plan, Stage 3 — owner-approved 2026-12-10).
 *
 *   Below 1024px  search · "Sort & filter" (an icon, with a count) · More (⋯)
 *   1024px and up search · Filter (a panel under the button) · Detail switch · More ▾
 *
 * Everything else that used to sit in a row of eleven controls lives in the filter
 * pop-up (`ResultsFilters`), and the map and both downloads live in More. A desktop
 * still sorts from the table's headings; below 1024px there are cards, which have
 * none, so Sort lives in the pop-up there, with the three common orders one tap away in
 * the row underneath (`QuickSort`).
 *
 * ⚠️ Which pop-up opens is decided by width at the moment of the tap (`useMinWidth`);
 * which BUTTON shows is CSS, so the first paint is right before anything hydrates.
 * The toolbar is pinned under the header (`position: sticky`) so the search and the
 * filters stay in reach down a long list.
 */

const VIEW_ORDER: ViewMode[] = ['simple', 'analyst', 'full'];

export function ResultsToolbar({
  rows,
  markets,
  filter,
  setFilter,
  viewMode,
  onViewMode,
  sortKey,
  sortAsc,
  onSortKey,
  onSortDir,
  resultCount,
  onOpenMap,
  onExport,
  onExportXlsx,
}: {
  rows: ResultRow[];
  markets: Market[];
  filter: FilterState;
  setFilter: (fn: (f: FilterState) => FilterState) => void;
  viewMode: ViewMode;
  onViewMode: (mode: ViewMode) => void;
  sortKey: string;
  sortAsc: boolean;
  onSortKey: (key: string) => void;
  onSortDir: () => void;
  /** How many rows the filters leave — the pop-up's "Show N results". */
  resultCount: number;
  onOpenMap: () => void;
  onExport: () => void;
  onExportXlsx: () => void;
}) {
  const wide = useMinWidth(RESULTS_TABLE_MIN_PX);
  // WHICH kind was opened, not just "open": crossing 1024px with one open then shows
  // neither, rather than swapping a sheet for a panel under the reader's finger.
  const [opened, setOpened] = useState<'panel' | 'sheet' | null>(null);
  const panelOpen = opened === 'panel' && wide;
  const sheetOpen = opened === 'sheet' && !wide;
  const count = activeFilterCount(filter);

  const filters = (sortAndDetail: boolean) => (
    <ResultsFilters
      rows={rows}
      markets={markets}
      filter={filter}
      setFilter={setFilter}
      sortAndDetail={
        sortAndDetail ? { viewMode, onViewMode, sortKey, sortAsc, onSortKey, onSortDir } : undefined
      }
    />
  );

  const reset = () =>
    setFilter((f) => ({ ...f, hiddenTiers: [], market: '', minRating: 0, rules: [] }));

  return (
    <div className="results-toolbar" data-results-toolbar>
      <div className="search-box rt-search">
        <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
        <input
          type="search"
          placeholder="Search ticker or company…"
          value={filter.query}
          ref={adoptEarlyInput(filter.query, (query) => setFilter((f) => ({ ...f, query })))}
          onChange={(e) => {
            const query = e.target.value;
            setFilter((f) => ({ ...f, query }));
          }}
          aria-label="Search results"
        />
      </div>

      {/* ── Filter: a panel under the button from 1024px, a pop-up below it ── */}
      <FilterPanel
        open={panelOpen}
        onOpenChange={(o) => setOpened(o ? 'panel' : null)}
        count={count}
        onReset={reset}
      >
        {filters(false)}
      </FilterPanel>

      <button
        type="button"
        className="tool-btn tool-btn--icon rt-narrow"
        aria-label={count > 0 ? `Sort and filter, ${count} applied` : 'Sort and filter'}
        aria-haspopup="dialog"
        data-filter-trigger
        onClick={() => setOpened('sheet')}
      >
        <ListFilter className="h-[18px] w-[18px]" aria-hidden="true" />
        {count > 0 && (
          <span className="tool-badge" aria-hidden="true">
            {count}
          </span>
        )}
      </button>

      {!wide && (
        <Dialog open={sheetOpen} onOpenChange={(o) => setOpened(o ? 'sheet' : null)}>
          <DialogSheetContent
            aria-describedby={undefined}
            data-filter-sheet
            className="min-[768px]:w-[min(520px,calc(100vw-2rem))]"
          >
            <div className="flex-shrink-0 border-b border-[var(--border)] px-[18px] py-[15px] pr-14">
              <DialogTitle className="card-title">Sort &amp; filter</DialogTitle>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">{filters(true)}</div>
            <div className="rf-foot">
              <button type="button" className="tool-btn rf-reset" onClick={reset} disabled={count === 0}>
                Reset
              </button>
              <button type="button" className="btn-run rf-show" onClick={() => setOpened(null)}>
                Show {resultCount} result{resultCount === 1 ? '' : 's'}
              </button>
            </div>
          </DialogSheetContent>
        </Dialog>
      )}

      {/* ── Detail level, on the toolbar from 1024px (in the pop-up below it) ── */}
      <div className="rt-view rt-wide" role="group" aria-labelledby="rt-detail-label">
        <span id="rt-detail-label" className="rt-view-label">
          Detail
        </span>
        <div className="view-switch">
          {VIEW_ORDER.map((mode) => (
            <button
              key={mode}
              type="button"
              className={`vs-btn${viewMode === mode ? ' active' : ''}`}
              onClick={() => onViewMode(mode)}
              aria-pressed={viewMode === mode}
            >
              {VIEW_MODE_LABELS[mode]}
            </button>
          ))}
        </div>
      </div>

      <MoreMenu onOpenMap={onOpenMap} onExport={onExport} onExportXlsx={onExportXlsx} />
    </div>
  );
}

/** The three orders a reader reaches for, one tap each. Every other column is in the pop-up. */
const QUICK_SORTS = ['overall', 'valuation', 'cyclePos'] as const;

/**
 * One-tap sorting below 1024px, under the search box (owner-approved 2026-12-23). The
 * cards have no column headings to press, and the way to sort them took three presses
 * (open the pop-up, choose, show the results): half the readers who ran a screen left the
 * tour at that step or the two after it. From 1024px the table's own headings do this.
 *
 * A button reads as pressed only for the order it gives, highest first: with the pop-up's
 * direction switched to "Low to high" none is, and a press puts the highest back on top.
 */
export function QuickSort({
  sortKey,
  sortAsc,
  onSortKey,
}: {
  sortKey: string;
  sortAsc: boolean;
  onSortKey: (key: string) => void;
}) {
  return (
    <div className="quick-sort" role="group" aria-label="Sort the list by" data-quick-sort>
      <span className="rf-label quick-sort-label" aria-hidden="true">
        Sort by
      </span>
      {QUICK_SORTS.map((key) => (
        <button
          key={key}
          type="button"
          className="rf-seg-btn"
          data-sort={key}
          aria-pressed={sortKey === key && !sortAsc}
          onClick={() => onSortKey(key)}
        >
          {FIELD_BY_KEY[key]!.label}
        </button>
      ))}
    </div>
  );
}

/**
 * The desktop "Filter" button and its panel: non-modal, under the button, closed by
 * Escape, ✕ or a click elsewhere, with focus moved in on open and back on close.
 * Below 1024px only the button's narrow twin shows and the pop-up is used instead.
 */
function FilterPanel({
  open,
  onOpenChange,
  count,
  onReset,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  count: number;
  onReset: () => void;
  children: ReactNode;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // ⚠️ On opening ONLY. Beside the listeners below it ran again on every redraw (the parent
  // hands over a new `onOpenChange` each time), so each filter pressed threw a keyboard
  // reader back to the top of the panel, and a redraw just after Escape lost the focus
  // altogether (CI, 2026-12-23).
  useEffect(() => {
    if (open) panelRef.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) onOpenChange(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onOpenChange(false);
        buttonRef.current?.focus();
      }
    };
    // Tabbing out of it closes it: the panel lies over the table, so the next control a
    // keyboard reader reaches would otherwise be underneath it, out of sight. `relatedTarget`
    // is empty when focus is merely lost (a removed rule, another window): not a departure.
    const wrap = wrapRef.current;
    const onLeave = (e: FocusEvent) => {
      if (e.relatedTarget instanceof Node && !wrap?.contains(e.relatedTarget)) onOpenChange(false);
    };
    wrap?.addEventListener('focusout', onLeave);
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      wrap?.removeEventListener('focusout', onLeave);
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onOpenChange]);

  return (
    <div
      className="rt-wide filter-wrap"
      ref={wrapRef}
      // A panel that floats over the table must not let Tab walk on into the rows it
      // covers: once focus leaves the panel (and its button), close it. A null target
      // (a click on nothing focusable, a removed rule) is left to the pointer handler.
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        if (open && next && !e.currentTarget.contains(next)) onOpenChange(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={`tool-btn${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-controls="rt-filter-panel"
        data-filter-trigger-wide
        onClick={() => onOpenChange(!open)}
      >
        <ListFilter className="h-4 w-4" aria-hidden="true" />
        Filter
        {count > 0 && (
          <span className="tool-badge">
            {count}
            <span className="sr-only"> applied</span>
          </span>
        )}
      </button>
      {open && (
        <div
          ref={panelRef}
          id="rt-filter-panel"
          className="filter-panel"
          role="dialog"
          aria-labelledby="rt-filter-title"
          tabIndex={-1}
          data-filter-panel
        >
          <div className="filter-panel-head">
            <h2 id="rt-filter-title" className="filter-panel-title">
              Filter
            </h2>
            <button type="button" className="filter-panel-reset" onClick={onReset} disabled={count === 0}>
              Reset
            </button>
            <button
              type="button"
              className="filter-panel-close"
              aria-label="Close"
              onClick={() => {
                onOpenChange(false);
                buttonRef.current?.focus();
              }}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="filter-panel-body">{children}</div>
        </div>
      )}
    </div>
  );
}

const MORE_ITEMS = [
  { key: 'map', title: 'Opportunity map', sub: 'Financial Health vs Valuation', Icon: MapIcon },
  { key: 'csv', title: 'Download CSV', sub: 'Raw results — opens in any spreadsheet app', Icon: FileText },
  { key: 'xlsx', title: 'Download Excel', sub: 'Colour-coded report with styled rating cells', Icon: FileSpreadsheet },
] as const;

/**
 * More: the Opportunity map and both downloads. A sheet from the foot of a phone, a
 * dropdown under the button from 768px. Both downloads hold exactly the rows on screen,
 * in the order on screen.
 */
function MoreMenu({
  onOpenMap,
  onExport,
  onExportXlsx,
}: {
  onOpenMap: () => void;
  onExport: () => void;
  onExportXlsx: () => void;
}) {
  const dropdown = useMinWidth(SHELL_DESKTOP_MIN_PX);
  // Which kind was opened (see the filter's note above): resizing across 768px with
  // the menu open shows neither rather than the other kind.
  const [opened, setOpened] = useState<'dropdown' | 'sheet' | null>(null);
  const open = opened === (dropdown ? 'dropdown' : 'sheet');
  const setOpen = (o: boolean) => setOpened(o ? (dropdown ? 'dropdown' : 'sheet') : null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open || !dropdown) return;
    wrapRef.current?.querySelector<HTMLButtonElement>('.more-opt')?.focus();
    const onDoc = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpened(null);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpened(null);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, dropdown]);

  const run = (key: (typeof MORE_ITEMS)[number]['key']) => {
    setOpen(false);
    if (key !== 'map') {
      if (key === 'csv') onExport();
      else onExportXlsx();
      buttonRef.current?.focus();
      return;
    }
    // ⚠️ The map's pop-up remembers what had focus when it opened, to hand focus back
    // when it closes. That must be the More button, not the menu item about to
    // disappear — focus returned to a removed node lands on <body> (5A-112). On a phone
    // the More sheet is still closing, and its focus trap would pull the button's focus
    // back inside, so the map waits one frame for the sheet to let go.
    if (dropdown) {
      buttonRef.current?.focus();
      onOpenMap();
    } else {
      requestAnimationFrame(() => {
        buttonRef.current?.focus();
        onOpenMap();
      });
    }
  };

  const items = (
    <div className="more-list" role={dropdown ? 'menu' : undefined}>
      {MORE_ITEMS.map(({ key, title, sub, Icon }) => (
        <button
          key={key}
          type="button"
          className="more-opt"
          role={dropdown ? 'menuitem' : undefined}
          data-more={key}
          onClick={() => run(key)}
        >
          <span className="more-opt-icon" aria-hidden="true">
            <Icon />
          </span>
          <span className="min-w-0">
            <span className="more-opt-title">{title}</span>
            <span className="more-opt-sub">{sub}</span>
          </span>
        </button>
      ))}
    </div>
  );

  return (
    <div
      className="more-wrap"
      ref={wrapRef}
      // As the Filter panel: Tab out of the dropdown closes it rather than walking into
      // the table it covers.
      onBlur={(e) => {
        const next = e.relatedTarget as Node | null;
        if (opened === 'dropdown' && next && !e.currentTarget.contains(next)) setOpened(null);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className={`tool-btn more-btn${open ? ' is-open' : ''}`}
        aria-haspopup={dropdown ? 'menu' : 'dialog'}
        aria-expanded={open}
        aria-label="More: opportunity map and downloads"
        data-more-trigger
        onClick={() => setOpen(!open)}
      >
        <MoreHorizontal className="h-[18px] w-[18px]" aria-hidden="true" />
        <span className="more-btn-text" aria-hidden="true">
          More
        </span>
        <ChevronDown className="more-btn-caret h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {dropdown ? (
        open && <div className="more-menu">{items}</div>
      ) : (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogSheetContent aria-describedby={undefined} data-more-sheet>
            <div className="flex-shrink-0 border-b border-[var(--border)] px-[18px] py-[15px] pr-14">
              <DialogTitle className="card-title">More</DialogTitle>
            </div>
            <div className="px-2 py-2">{items}</div>
          </DialogSheetContent>
        </Dialog>
      )}
    </div>
  );
}
