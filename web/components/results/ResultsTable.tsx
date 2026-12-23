'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Fragment, memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { InfoTip } from '@/components/ui/InfoTip';
import {
  RATING_WEIGHTS,
  compositionRamp,
  fmtAnalyst,
  healthColor,
  healthRatingLabel,
  metricTintColor,
  ratingComposition,
  scoreColor,
  tierFromLabel,
  valuationAppealLabel,
} from '@/lib/ratings';
import { RESULTS_TABLE_MIN_PX } from '@/lib/shell';
import { useMinWidthNow } from '@/lib/useMinWidth';
import { MARKET_CURRENCY, marketLabel, tickerToPath, tickerToUrlParts } from '@/lib/ticker';
import type { OverallLabel } from '@/lib/types';
import {
  BAND_META,
  VIEW_MODES,
  columnsForBand,
  formatValue,
  type BandKey,
  type Field,
  type ResultRow,
  type ViewMode,
} from './columns';

// The ranked results table. From 1024px it renders a banded, sortable table driven by
// the active view mode (Simple / Analyst / Full); below that it is stacked cards (no
// horizontal scroll at 320px). A row click opens that stock's detail
// page; the Overall tier badge is clickable and filters by that tier instead of
// navigating. Labels are our compliant tiers/zones — only the Analyst column shows
// the Wall-Street consensus verbatim (third-party, CLAUDE.md #17).

function tipTitle(tip?: string): string | undefined {
  return tip ? tip.replace('|', ' — ') : undefined;
}

/** Split a "Title|body" tip string into its parts for an InfoTip. */
function tipParts(tip: string): { title: string; body: string } {
  const i = tip.indexOf('|');
  return i === -1 ? { title: tip, body: tip } : { title: tip.slice(0, i), body: tip.slice(i + 1) };
}

export function ResultsTable({
  rows,
  viewMode,
  sortKey,
  sortAsc,
  onSort,
  onTierFilter,
  horizonQuery,
}: {
  rows: ResultRow[];
  viewMode: ViewMode;
  sortKey: string;
  sortAsc: boolean;
  onSort: (key: string) => void;
  onTierFilter: (label: OverallLabel) => void;
  /** `?…` horizon suffix (from the run) so links open the same Major Cycle window. */
  horizonQuery: string;
}) {
  const router = useRouter();
  const bands = VIEW_MODES[viewMode];
  // Sector is shown UNDER the company's name rather than as a column of its own
  // (simplify plan, Stage 3): the same line a card shows, and one column narrower.
  // It is still a field — sortable from the Company heading's neighbour in a CSV, and
  // filterable under "More filters".
  const columns: Field[] = useMemo(() => bands.flatMap(columnsOf), [bands]);

  const open = useCallback(
    (ticker: string) => router.push(tickerToPath(ticker) + horizonQuery),
    [router, horizonQuery],
  );

  // Does the table run past its box? Then say so: the columns beyond the edge are not
  // otherwise visible, and a laptop shows no scrollbar until it is touched.
  const wrapRef = useRef<HTMLDivElement>(null);
  // Build only the layout the reader sees: the table from 1024px, the cards below it.
  // `null` (server, hydration) builds both and lets CSS choose, as before.
  const wide = useMinWidthNow(RESULTS_TABLE_MIN_PX);
  const [overflows, setOverflows] = useState(false);
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return undefined;
    const ro = new ResizeObserver(() => setOverflows(wrap.scrollWidth > wrap.clientWidth + 1));
    ro.observe(wrap);
    const table = wrap.firstElementChild;
    if (table) ro.observe(table);
    return () => ro.disconnect();
  }, [wide]);

  return (
    <>
      {/* Desktop / tablet table */}
      {/* ⚠️ The table from 1024px, cards below it — tablets included (simplify plan,
          Stage 3). A tablet beside the 220px rail had a table it could only read by
          scrolling sideways; `RESULTS_TABLE_MIN_PX` in lib/shell.ts. */}
      {overflows && (
        <p className="results-table-hint hidden min-[1024px]:block" data-table-hint>
          Scroll the table sideways for more columns →
        </p>
      )}
      {wide !== false && (
        <div ref={wrapRef} className="results-table-wrap hidden min-[1024px]:block">
          <table className="results-table">
            <thead>
              <tr>
                {bands.map((b) => {
                  const cols = columnsOf(b);
                  return (
                    <th
                      key={b}
                      className={`band ${BAND_META[b].cssClass}`}
                      colSpan={cols.length}
                      title={tipTitle(BAND_META[b].tip)}
                    >
                      {BAND_META[b].label}
                    </th>
                  );
                })}
              </tr>
              <tr>
                {columns.map((col) => {
                  const active = col.key === sortKey;
                  const arrow = active ? (sortAsc ? '↑' : '↓') : '↕';
                  const parts = col.tip ? tipParts(col.tip) : null;
                  return (
                    <th
                      key={col.key}
                      scope="col"
                      data-col={col.key}
                      className={`${active ? 'sorted' : ''} ${col.align === 'right' ? 'text-right' : ''}`}
                      aria-sort={active ? (sortAsc ? 'ascending' : 'descending') : 'none'}
                      tabIndex={0}
                      onClick={() => onSort(col.key)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSort(col.key);
                        }
                      }}
                    >
                      {col.label}
                      {parts && (
                        <span
                          className="th-info"
                          onClick={(e) => e.stopPropagation()}
                          onKeyDown={(e) => e.stopPropagation()}
                        >
                          <InfoTip title={parts.title}>{parts.body}</InfoTip>
                        </span>
                      )}{' '}
                      <span className="sort-arrow">{arrow}</span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <TableRow
                  key={r.ticker}
                  row={r}
                  columns={columns}
                  onOpen={open}
                  onTierFilter={onTierFilter}
                  horizonQuery={horizonQuery}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Mobile cards */}
      {wide !== true && (
        <div className="results-cards flex flex-col gap-2.5 min-[1024px]:hidden">
          {rows.map((r) => (
            <ResultCard
              key={r.ticker}
              row={r}
              bands={bands}
              onOpen={open}
              onTierFilter={onTierFilter}
              horizonQuery={horizonQuery}
            />
          ))}
        </div>
      )}
    </>
  );
}

/** Every column of a band except Sector, which sits under the company's name. */
const columnsOf = (b: BandKey) => columnsForBand(b).filter((c) => c.key !== 'sector');

/*
 * ⚠️ `memo` ON THE ROW AND THE CARD (2026-12-23), and every prop must stay the SAME object
 * between renders or it does nothing (e2e/results-phone.spec.ts checks). A sort
 * only MOVES rows; without this it rebuilt all ~870 of them, each a dozen cells. For the
 * same reason the stripe is CSS (`:nth-child`): a class per position changed on every row.
 */
const TableRow = memo(function TableRow({
  row: r,
  columns,
  onOpen,
  onTierFilter,
  horizonQuery,
}: {
  row: ResultRow;
  columns: Field[];
  onOpen: (ticker: string) => void;
  onTierFilter: (label: OverallLabel) => void;
  horizonQuery: string;
}) {
  return (
    <tr data-row={r.ticker} onClick={() => onOpen(r.ticker)}>
      {columns.map((col) => (
        <td key={col.key} className={col.align === 'right' ? 'text-right' : ''}>
          {renderCell(col, r, onTierFilter, horizonQuery)}
        </td>
      ))}
    </tr>
  );
});

// ── Cell renderers ────────────────────────────────────────────────────────────

function renderCell(
  col: Field,
  r: ResultRow,
  onTierFilter: (label: OverallLabel) => void,
  horizonQuery: string,
): ReactNode {
  switch (col.cell) {
    case 'ticker':
      // A real link gives keyboard users a focusable, announced way into the detail
      // page while the row's mouse onClick stays for convenience. stopPropagation
      // avoids a double navigation (link + row).
      return (
        <Link
          href={tickerToPath(r.ticker) + horizonQuery}
          className="ticker-cell"
          onClick={(e) => e.stopPropagation()}
        >
          {tickerToUrlParts(r.ticker).symbol}
          {/* The market, as Browse and the phone cards show it (visual audit, 2026-10-07). */}
          <span className="ml-1.5 align-[1px] text-[9px] font-semibold uppercase tracking-[0.5px] text-[var(--text-muted)] bg-[var(--bg-stripe)] border border-[var(--border)] rounded-[4px] px-1.5 py-px flex-shrink-0">
            {marketLabel(tickerToUrlParts(r.ticker).market)}
          </span>
        </Link>
      );
    case 'overall':
      return <OverallCell row={r} onTierFilter={onTierFilter} />;
    case 'company':
      return (
        <span className="company-cell">
          <span className="company-cell-name">{r.name ?? '—'}</span>
          {r.sector && <span className="company-cell-sector">{r.sector}</span>}
        </span>
      );
    case 'valuation':
      // The Valuation score is health-gated; its label (Compelling…Expensive) is
      // derived from the SAME score tier that colours it, so the number and word
      // always agree. The Deep Value…Stretched cycle-position zone lives on the
      // Cycle Position column instead (it's a pure cycle-position reading).
      return (
        <span className="score-cell">
          <ScoreNum value={r.valuationScore} />
          <span className="score-tag" style={{ color: scoreColor(r.valuationScore) }}>
            {valuationAppealLabel(r.valuationScore)}
          </span>
        </span>
      );
    case 'health':
      return r.financialHealthScore == null ? (
        <span className="text-[var(--text-muted)]">—</span>
      ) : (
        <span className="score-cell">
          <ScoreNum value={r.financialHealthScore} color={healthColor(r.financialHealthScore)} />
          <span className="score-tag" style={{ color: healthColor(r.financialHealthScore) }}>
            {healthRatingLabel(r.financialHealthScore)}
          </span>
        </span>
      );
    case 'cyclePos':
      return <CyclePosCell pos={r.cyclePos} />;
    case 'analyst':
      return <span className="analyst-cell">{fmtAnalyst((col.get(r) as string | null) ?? null)}</span>;
    default: {
      const raw = col.get(r);
      const text = formatValue(raw, col.fmt, { cap: col.cap, currency: MARKET_CURRENCY[r.market] });
      const color =
        col.tint && typeof raw === 'number' ? metricTintColor(col.tint, raw) : null;
      if (color) return <span style={{ color, fontWeight: 600 }}>{text}</span>;
      return text;
    }
  }
}

function ScoreNum({ value, color }: { value: number; color?: string }) {
  return (
    <span className="score-num" style={{ background: color ?? scoreColor(value) }}>
      {Math.round(value)}
    </span>
  );
}

/** The Health / Valuation / Cycle Payoff make-up of the Overall score — table and card. */
function CompositionBar({ row, className = '' }: { row: ResultRow; className?: string }) {
  const comp = ratingComposition(row);
  const total = comp.health + comp.valuation + comp.payoff || 1;
  const wH = (comp.health / total) * 100;
  const wV = (comp.valuation / total) * 100;
  const wP = (comp.payoff / total) * 100;
  const ramp = compositionRamp(row.overallRating);
  return (
    <div
      className={`micro-bar ${className}`}
      title={`Composition: Health ${Math.round(comp.health)} (${RATING_WEIGHTS.health}%) + Valuation ${Math.round(comp.valuation)} (${RATING_WEIGHTS.valuation}%) + Cycle Payoff ${Math.round(comp.payoff)} (${RATING_WEIGHTS.payoff}%)`}
    >
      <div className="micro-seg" style={{ width: `${wH}%`, background: ramp[0] }} />
      <div className="micro-seg" style={{ width: `${wV}%`, background: ramp[1] }} />
      <div className="micro-seg" style={{ width: `${wP}%`, background: ramp[2] }} />
    </div>
  );
}

function OverallCell({ row, onTierFilter }: { row: ResultRow; onTierFilter: (label: OverallLabel) => void }) {
  const tier = tierFromLabel(row.overallLabel);
  return (
    <div className="score-stack">
      <div className="score-row">
        <ScoreNum value={row.overallRating} />
        <button
          type="button"
          className={`tier-badge tier-badge--${tier}`}
          title={`Filter to ${row.overallLabel}`}
          onClick={(e) => {
            e.stopPropagation();
            onTierFilter(row.overallLabel);
          }}
        >
          {row.overallLabel}
        </button>
        {row.financialHealthScore == null && (
          <span
            className="cycle-only-badge"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            Cycle-only
            <InfoTip title="Cycle-only rating">
              Financial Health data isn’t available for this stock, so this Overall reflects
              price cycle and valuation only — it isn’t directly comparable to fully-scored names,
              and it’s ranked below them.
            </InfoTip>
          </span>
        )}
      </div>
      <CompositionBar row={row} />
    </div>
  );
}

/*
 * ⚠️ UNCOLOURED SINCE 2026-09-02 — audit 5A-063, and it had two problems at once.
 * design-system.md justified not printing the zone words here because "they're
 * described in its tooltip (75+ Deep Value · 50+ Value · 25+ Fair · below
 * Stretched)". **That tooltip did not exist** — so the reader got a green / grey /
 * red number and nothing anywhere said what the colour meant. And the cut-points
 * disagreed even in principle: the colour switched at 66 and 33 (three colours)
 * while the zones switch at 75 / 50 / 25 (four zones), so a stock at 30 was
 * painted the WORST red while its zone was the middling *Fair*.
 *
 * The position IS the information and the marker already shows it. Colouring it
 * added a verdict the number never claimed — the same decision as the fall
 * percentage and the two range gauges (owner, 2026-09-02).
 */
function CyclePosCell({ pos }: { pos: number | null }) {
  if (pos == null) return <span className="text-[var(--data-missing)]">—</span>;
  return (
    <div className="cyc-wrap">
      <div className="cyc-track">
        <div className="cyc-marker" style={{ left: `${pos.toFixed(0)}%`, background: 'var(--brand-mid)' }} />
      </div>
      <span className="cyc-pct">{pos.toFixed(0)}</span>
    </div>
  );
}

// ── Mobile card ───────────────────────────────────────────────────────────────

/*
 * ⚠️ ONE CARD PER VIEW, BUILT FROM THE TABLE'S OWN COLUMNS (owner-approved design,
 * 2026-10-02). The phone card was the same four boxes whatever the Simple / Analyst /
 * Full switch said, so the switch did nothing on a phone. It now shows exactly the
 * column groups the desktop table shows for the chosen view, under the same group
 * names and colours, and every value comes from `renderCell` — the desktop's renderer —
 * so a figure, its colour and its currency cannot differ between the two (11c).
 */
const ResultCard = memo(function ResultCard({
  row,
  bands,
  onOpen,
  onTierFilter,
  horizonQuery,
}: {
  row: ResultRow;
  bands: BandKey[];
  onOpen: (ticker: string) => void;
  onTierFilter: (label: OverallLabel) => void;
  horizonQuery: string;
}) {
  const { symbol } = tickerToUrlParts(row.ticker);
  const tier = tierFromLabel(row.overallLabel);
  // Overall is the card's headline, so the verdict boxes are the other three.
  const verdictCols = columnsForBand('verdict').filter((c) => c.key !== 'overall');
  const groups = bands.filter((b) => b !== 'identity' && b !== 'verdict');
  const cellOf = (col: Field) => renderCell(col, row, onTierFilter, horizonQuery);
  /* ⚠️ The card was a <button> with the tier badge — a second button — INSIDE it
     (axe `nested-interactive`, found at 375px in Layer H5: a screen reader cannot
     reach a control nested in another, and announces the whole card as one button).
     Now the "open" button is a transparent layer over the whole card and the badge
     is its SIBLING, raised above it, so both are real buttons and the card looks and
     taps exactly as before. */
  return (
    <div className="result-card">
      <button
        type="button"
        className="result-card-open"
        onClick={() => onOpen(row.ticker)}
        aria-label={`Open ${symbol}${row.name ? ` — ${row.name}` : ''}`}
      />
      <div className="result-card-head">
        <div className="min-w-0">
          <div className="result-card-ticker">{symbol}</div>
          {row.name && <div className="result-card-name">{row.name}</div>}
          <div className="result-card-sector">
            {row.sector ? `${row.sector} · ` : ''}
            {marketLabel(row.market)}
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end">
          <div className="flex items-center gap-2">
            <ScoreNum value={row.overallRating} />
            <button
              type="button"
              className={`tier-badge tier-badge--${tier} result-card-filter`}
              onClick={() => onTierFilter(row.overallLabel)}
            >
              {row.overallLabel}
            </button>
          </div>
          <CompositionBar row={row} className="mt-1.5" />
        </div>
      </div>
      {row.financialHealthScore == null && (
        <div className="result-card-cycleonly">Cycle-only rating — excludes Financial Health</div>
      )}
      {groups.length > 0 && <div className={`result-card-band ${BAND_META.verdict.cssClass}`}>{BAND_META.verdict.label}</div>}
      <div className="result-card-stats">
        {verdictCols.map((col) => (
          <CardStat key={col.key} label={col.label}>
            {cellOf(col)}
          </CardStat>
        ))}
      </div>
      {groups.map((b) => (
        <Fragment key={b}>
          <div className={`result-card-band ${BAND_META[b].cssClass}`}>{BAND_META[b].label}</div>
          <div className="result-card-stats">
            {columnsForBand(b).map((col) => (
              <CardStat key={col.key} label={col.label}>
                {cellOf(col)}
              </CardStat>
            ))}
          </div>
        </Fragment>
      ))}
    </div>
  );
});

function CardStat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="result-card-stat">
      <div className="result-card-stat-label">{label}</div>
      <div className="result-card-stat-val">{children}</div>
    </div>
  );
}
