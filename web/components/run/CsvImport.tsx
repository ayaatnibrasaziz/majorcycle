'use client';

import { useId, useRef, useState } from 'react';
import { Upload, Download } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// A small example file so users see the expected format: a single `ticker`
// column, one symbol per row. Non-US tickers use their storage suffix (.AX / .TO)
// — that's how they must be written to match our universe. 15 real large-caps
// across all three markets (5 US, 5 AU, 5 CA), so every row validates on import.
const SAMPLE_CSV =
  'ticker\n' +
  'AAPL\nMSFT\nNVDA\nGOOGL\nAMZN\n' +
  'BHP.AX\nRIO.AX\nCBA.AX\nWBC.AX\nNAB.AX\n' +
  'RY.TO\nTD.TO\nSHOP.TO\nENB.TO\nBNS.TO\n';

function downloadSampleCsv() {
  const blob = new Blob([SAMPLE_CSV], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'tickers_sample.csv';
  a.click();
  URL.revokeObjectURL(url);
}

// CSV import — demoted to a small secondary action (most beginners use baskets
// or search). Detect a 'ticker' column (or treat as a single-column list), dedupe,
// and split into known (in our universe) vs not-yet-covered. BOTH are added to the
// selection: the unknowns flow through the run into the "outside our coverage"
// strip, where they can be requested (Request-a-Ticker queue). This is the only
// input path that can carry an uncovered ticker (baskets + search are universe-only).

interface Preview {
  kind: 'ok' | 'warn' | 'error';
  lines: string[];
}

const PREVIEW_COLOR: Record<Preview['kind'], string> = {
  ok: 'var(--status-success)',
  warn: 'var(--status-warning)',
  error: 'var(--status-danger)',
};

export function CsvImport({
  knownTickers,
  retiredTickers,
  onAdd,
  variant = 'zone',
}: {
  /**
   * `zone`: the drop area, where a mouse can drag a file onto it (desktop). `button`:
   * one "Choose a .csv file" button, where there is nothing to drag from — a phone or a
   * tablet (simplify plan, Stage 2). The messages under it are the same either way.
   */
  variant?: 'zone' | 'button';
  knownTickers: Set<string>;
  /** Stopped trading: named in the preview and NOT added — we never rate them (C-4). */
  retiredTickers: Set<string>;
  onAdd: (tickers: string[]) => void;
}) {
  const previewId = useId();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const parse = (filename: string, text: string) => {
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    if (lines.length === 0) {
      setPreview({ kind: 'error', lines: [`${filename} is empty.`] });
      return;
    }
    const header = (lines[0] ?? '').split(',').map((c) => c.trim().toLowerCase());
    let col = header.indexOf('ticker');
    let dataLines: string[];
    if (col >= 0) {
      dataLines = lines.slice(1);
    } else {
      col = 0; // no header — assume a single-column ticker list
      dataLines = lines;
    }

    const seen = new Set<string>();
    const valid: string[] = [];
    const unknown: string[] = [];
    const retired: string[] = [];
    let dupes = 0;
    for (const line of dataLines) {
      const raw = (line.split(',')[col] ?? '').trim().toUpperCase();
      if (!raw) continue;
      if (seen.has(raw)) {
        dupes += 1;
        continue;
      }
      seen.add(raw);
      if (knownTickers.has(raw)) valid.push(raw);
      else if (retiredTickers.has(raw)) retired.push(raw);
      else unknown.push(raw);
    }

    const total = valid.length + unknown.length + retired.length;
    if (total === 0) {
      setPreview({ kind: 'error', lines: [`No tickers found in ${filename}.`] });
      return;
    }

    const out: string[] = [`${filename} · ${total} ticker${total === 1 ? '' : 's'} detected`];
    if (valid.length > 0) out.push(`✓ ${valid.length} in our coverage`);
    // Unknowns are NO LONGER dropped: they're added too, so once the run completes
    // they surface in the Results "couldn't be scored" strip, where the listed ones
    // can be requested (one-click) and fetched by the next daily cron. The copy
    // points at the run because nothing shows in Results until the analysis runs.
    if (unknown.length > 0) {
      const sample = unknown.slice(0, 6).join(', ') + (unknown.length > 6 ? '…' : '');
      out.push(`+ ${unknown.length} not in our coverage (${sample}) — run the analysis, then request ${unknown.length === 1 ? 'it' : 'them'} in the Results tab`);
    }
    if (retired.length > 0) {
      const sample = retired.slice(0, 6).join(', ') + (retired.length > 6 ? '…' : '');
      out.push(`✕ ${retired.length} no longer trade${retired.length === 1 ? 's' : ''} (${sample}) — left out of the run`);
    }
    if (dupes > 0) out.push(`⚠ ${dupes} duplicate${dupes === 1 ? '' : 's'} removed`);

    setPreview({ kind: unknown.length > 0 || retired.length > 0 || dupes > 0 ? 'warn' : 'ok', lines: out });

    onAdd([...valid, ...unknown]);
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!/\.csv$/i.test(file.name)) {
      setPreview({ kind: 'error', lines: [`${file.name} is not a .csv file.`] });
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => parse(file.name, String(ev.target?.result ?? ''));
    reader.onerror = () => setPreview({ kind: 'error', lines: [`Could not read ${file.name}.`] });
    reader.readAsText(file);
  };

  const statusClass = cn(
    preview?.kind === 'ok' && 'upload-valid',
    preview?.kind === 'warn' && 'upload-warn',
    preview?.kind === 'error' && 'upload-error',
  );

  return (
    <div>
      {variant === 'button' ? (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <Button
            type="button"
            variant="secondary"
            aria-describedby={preview ? previewId : undefined}
            onClick={() => inputRef.current?.click()}
          >
            <Upload className="h-[14px] w-[14px]" aria-hidden="true" />
            Choose a .csv file
          </Button>
          <SampleLink />
        </div>
      ) : (
      <div
        role="button"
        tabIndex={0}
        /* ⚠️ AUDIT 5A-151. There WAS an `aria-label` here, and it was a second
           copy of the sentence printed inside the zone — written once as
           "… activate to browse for a file" and once as "… drop here or click to
           browse". The two had drifted, and because an `aria-label` REPLACES
           element content when the accessible name is computed, the words on
           screen were not the name: a voice-control user could read the zone
           aloud and never reach it. WCAG 2.5.3 Level A.

           Deleted rather than corrected. The visible sentence is the instruction;
           an `aria-label` restating it is exactly the second copy that 11c says
           will drift, and it had. The name now comes from the content, so the two
           cannot disagree in principle.

           ⚠️ It was found only on an ENTITLED account: the shared E2E account
           holds no subscription, so `/run` renders the upsell and this zone is
           not on the page the a11y scan looks at. `app-a11y.spec.ts` now carries
           a paid scan for that reason. */
        aria-describedby={preview ? previewId : undefined}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          // Keyboard users can't reach the display:none file input, so the zone
          // itself opens the picker on Enter/Space (matches its click behaviour).
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handleFile(e.dataTransfer.files[0]);
        }}
        className={cn(
          'upload-zone',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-bright)]',
          dragging && 'drag-over',
          statusClass,
        )}
      >
        <Upload className="h-4 w-4" aria-hidden="true" />
        <span>
          Import a CSV with a <span className="font-[family-name:var(--font-mono)]">ticker</span> column —
          drop here or click to browse
        </span>
      </div>
      )}
      <input
        ref={inputRef}
        type="file"
        accept=".csv"
        className="hidden"
        // Reset the value AFTER capturing the file so picking the SAME file again
        // (or re-opening the dialog) still fires onChange.
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          handleFile(file);
        }}
      />
      {variant === 'zone' && (
        <div className="mt-2">
          <SampleLink />
        </div>
      )}
      {/* The live region is ALWAYS mounted and only its CONTENTS change. A region
          added to the DOM at the same moment as its text is routinely missed by
          screen readers, which is the difference between announcing the result of
          an import and announcing nothing — and this is the only feedback channel
          the control has, errors included ("not a .csv file", "is empty", "No
          tickers found"). `polite` rather than `alert`: the same node carries the
          success summary, and one node cannot switch role mid-life reliably. */}
      <div role="status" aria-live="polite" id={previewId}>
        {preview && (
          <div className="upload-preview" style={{ color: PREVIEW_COLOR[preview.kind] }}>
            {preview.lines.map((l, i) => (
              <div key={i}>{l}</div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function SampleLink() {
  return (
    <button
      type="button"
      onClick={downloadSampleCsv}
      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-mid)] hover:text-[var(--brand-deep)] hover:underline"
    >
      <Download className="h-3 w-3" aria-hidden="true" /> Download sample CSV
    </button>
  );
}
