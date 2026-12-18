'use client';

import { useState } from 'react';
import { X } from 'lucide-react';

import { marketLabel, tickerToUrlParts } from '@/lib/ticker';

// The shared selection list — every source (lists, search, CSV) feeds this. It lives in
// Customise (simplify plan, Stage 2) and starts FOLDED to its first few stocks, because
// a market list is hundreds of names and the count already says how many; "+N more"
// opens the rest in place, scrolling inside its own tray.

/** How many stocks show before "+N more". */
export const SELECTED_PREVIEW = 8;

export function SelectedTickers({
  tickers,
  onRemove,
  onClear,
}: {
  tickers: string[];
  onRemove: (ticker: string) => void;
  onClear: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const hidden = Math.max(0, tickers.length - SELECTED_PREVIEW);
  const shown = expanded || hidden === 0 ? tickers : tickers.slice(0, SELECTED_PREVIEW);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <span className="run-sublabel run-sublabel--inline">
          Selected ·{' '}
          <span className="font-[family-name:var(--font-mono)]" data-selected-count={tickers.length}>
            {tickers.length}
          </span>
        </span>
        {tickers.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setExpanded(false);
              onClear();
            }}
            className="text-[11px] font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)]"
          >
            Clear all
          </button>
        )}
      </div>
      {tickers.length === 0 ? (
        <div className="rounded-[var(--radius-sm)] border border-dashed border-[var(--border-strong)] bg-[var(--bg-stripe)] px-4 py-4 text-center text-[12px] text-[var(--text-muted)]">
          No stocks selected yet. Pick a list, search and add, or import a CSV.
        </div>
      ) : (
        <>
          <ul className={expanded ? 'tk-tray m-0 list-none' : 'm-0 flex list-none flex-wrap gap-1.5 p-0'}>
            {shown.map((t) => (
              <li key={t} className="tk-chip">
                {tickerToUrlParts(t).symbol}
                {/* The market, as Stocks shows it: "BHP" alone reads as a US listing, and
                    NEM and NEM.AX were otherwise identical chips (visual audit, 2026-10-07). */}
                <span className="text-[9px] font-semibold uppercase tracking-[0.5px] text-[var(--text-muted)] bg-[var(--bg-stripe)] border border-[var(--border)] rounded-[4px] px-1.5 py-px flex-shrink-0">
                  {marketLabel(tickerToUrlParts(t).market)}
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${t}`}
                  onClick={() => onRemove(t)}
                  className="tk-chip-x"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {hidden > 0 && (
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((e) => !e)}
              className="mt-1.5 text-[11px] font-semibold text-[var(--text-secondary)] hover:text-[var(--brand-mid)]"
            >
              {expanded ? 'Show fewer' : `+${hidden} more`}
            </button>
          )}
        </>
      )}
    </div>
  );
}
