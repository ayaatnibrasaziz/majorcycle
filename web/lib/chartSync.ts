// Tiny pub/sub used to synchronise the crosshair across the two date-axis
// Lightweight Charts on the Stock Detail page (Price chart + Drawdown overlay).
// They share the same trading-day X-axis, so hovering one moves the crosshair
// on the other. Each participant has a unique source symbol and ignores its own
// emissions; combined with an "applying remote" flag in each chart, this
// prevents feedback loops.

import type { Time } from 'lightweight-charts';

type Listener = (time: Time | null, source: symbol) => void;

const listeners = new Set<Listener>();

/** Stable per-chart identity so a chart never reacts to its own emissions. */
export function createSyncSource(): symbol {
  return Symbol('chart-crosshair-sync');
}

export function subscribeCrosshairSync(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function emitCrosshairSync(time: Time | null, source: symbol): void {
  for (const l of listeners) {
    try {
      l(time, source);
    } catch {
      /* a misbehaving listener must never break the emitter */
    }
  }
}

/* ── Visible time-range (date range) sync ───────────────────────────────────
   Both charts plot the same trading days, so a date range maps identically on
   each — panning/zooming/range-buttons on one chart move the other. We sync the
   *time* range (not the logical index range) because the two charts have
   slightly different margins, which would make a shared logical range settle on
   the wrong window. The last broadcast range is replayed to new subscribers so
   a later-mounting chart (the Drawdown overlay) catches up to the Price chart. */

export interface SyncTimeRange {
  from: Time;
  to: Time;
}

/** Convert a Lightweight Charts Time to epoch ms, for tolerance comparisons.
 *  Our charts use 'yyyy-mm-dd' string times; numbers (UTCTimestamp, seconds)
 *  and BusinessDay objects are handled defensively. */
export function timeToMs(t: Time): number {
  if (typeof t === 'number') return t * 1000;
  if (typeof t === 'string') return new Date(t + 'T00:00:00Z').getTime();
  const b = t as { year: number; month: number; day: number };
  return Date.UTC(b.year, b.month - 1, b.day);
}

type RangeListener = (range: SyncTimeRange, source: symbol) => void;

const rangeListeners = new Set<RangeListener>();
let lastRange: { range: SyncTimeRange; source: symbol } | null = null;

export function subscribeTimeRangeSync(listener: RangeListener): () => void {
  rangeListeners.add(listener);
  // Replay the latest known range so a late subscriber syncs immediately.
  if (lastRange) {
    try {
      listener(lastRange.range, lastRange.source);
    } catch {
      /* ignore */
    }
  }
  return () => {
    rangeListeners.delete(listener);
  };
}

export function emitTimeRangeSync(range: SyncTimeRange, source: symbol): void {
  lastRange = { range, source };
  for (const l of rangeListeners) {
    try {
      l(range, source);
    } catch {
      /* a misbehaving listener must never break the emitter */
    }
  }
}

/**
 * "A Stock page tab has just opened" (simplify plan, Stage 5).
 *
 * ⚠️ A date chart in a CLOSED tab loses its range if the window changes size while it
 * is closed: found by the Stage 5 audit, AE.V's 1Y price chart opened on 2021–2022
 * after the window was resized with the Cycle tab shut, while the same resize with the
 * tab open kept 1Y. So every date chart re-applies the range its reader chose when its
 * tab opens, rather than trusting whatever it held while hidden. The downloaded report
 * has no tabs and never sends this.
 */
const TAB_SHOWN = 'mc:stock-tab-shown';

export function emitStockTabShown(): void {
  window.dispatchEvent(new Event(TAB_SHOWN));
}

export function onStockTabShown(cb: () => void): () => void {
  window.addEventListener(TAB_SHOWN, cb);
  return () => window.removeEventListener(TAB_SHOWN, cb);
}

/**
 * What the onboarding tour is pointing at on the Drawdown chart (components/tour/): the
 * Avg line, the Low line, or the distance from today's fall to the deepest one. `null`
 * draws the chart exactly as always. The last value is replayed to a chart that mounts
 * later (the full history streams in after the page).
 */
export type DrawdownFocus = 'typical' | 'low' | 'gap' | null;
const focusListeners = new Set<(focus: DrawdownFocus) => void>();
let lastFocus: DrawdownFocus = null;

export function emitDrawdownFocus(focus: DrawdownFocus): void {
  if (focus === lastFocus) return;
  lastFocus = focus;
  for (const l of focusListeners) l(focus);
}

export function subscribeDrawdownFocus(cb: (focus: DrawdownFocus) => void): () => void {
  focusListeners.add(cb);
  if (lastFocus) cb(lastFocus);
  return () => {
    focusListeners.delete(cb);
  };
}
