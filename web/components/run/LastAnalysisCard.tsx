'use client';

import { RotateCcw } from 'lucide-react';

// "Last Analysis" — the reader's previous screen, at the top of the Screener.
//
// Two sources, one card (simplify plan, Stage 2): the results THIS BROWSER kept from
// that screen (lib/analysis.tsx), or failing that the latest analysis_runs row, which
// holds the INPUTS ONLY. Results left the menu, so "View" is how a reader gets back to
// them — and it is offered only when this browser holds them. Otherwise there is
// nothing to show, and "Re-run" rebuilds them from the inputs.

function relTime(iso: string): string {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function LastAnalysisCard({
  tickerCount,
  preset,
  startedAt,
  canView,
  onView,
  onRerun,
}: {
  tickerCount: number;
  preset: string;
  startedAt: string;
  canView: boolean;
  onView: () => void;
  onRerun: () => void;
}) {
  const horizon = preset.charAt(0).toUpperCase() + preset.slice(1);
  return (
    <div className="lastrun-card mb-3.5" data-last-analysis>
      <span className="lastrun-icon">
        <RotateCcw className="h-5 w-5" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="lastrun-title">Last Analysis</h2>
        <div className="lastrun-stats">
          <b>{tickerCount}</b> ticker{tickerCount === 1 ? '' : 's'} · {horizon} horizon ·{' '}
          <b>{relTime(startedAt)}</b>
        </div>
      </div>
      <div className="flex shrink-0 gap-1.5">
        {canView && (
          <button type="button" onClick={onView} className="lastrun-btn">
            View
          </button>
        )}
        <button type="button" onClick={onRerun} className="lastrun-btn primary">
          Re-run
        </button>
      </div>
    </div>
  );
}
