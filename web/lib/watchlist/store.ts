'use client';

import {
  PREFS_COOKIE, type AddResult, type ChangeReply, type WatchDetailReply, type WatchItem, type WatchlistChange, type WatchlistData,
  type WatchPrefs,
} from '@/lib/watchlist/types';
import type { WatchDetail } from '@/lib/watchlist/moves';

/**
 * The list as this tab knows it, kept outside React so it survives a visit to another
 * page. The tab bar fetches /watchlist in the background and keeps it for five minutes,
 * so coming back can show a copy read BEFORE the reader's last change; `newest()` picks
 * whichever of the two is later, by the server's clock.
 *
 * ⚠️ Written only from the browser. Module state on the server is shared by every reader.
 */
let held: WatchlistData | null = null;
let saving = 0;
let queue: Promise<unknown> = Promise.resolve();

export function newest(fromServer: WatchlistData): WatchlistData {
  return held && (saving > 0 || held.at > fromServer.at) ? held : fromServer;
}
export function hold(items: WatchItem[], at: number): void {
  held = { items, at: Math.max(at, held?.at ?? 0) };
}
/** Falls or Rises, and the order: a cookie, so the server's first paint already has them. */
export function rememberPrefs(p: WatchPrefs): void {
  document.cookie = `${PREFS_COOKIE}=${p.mode}.${p.sort}; path=/; max-age=31536000; samesite=lax`;
}

let lastId = 0;
export const nextId = () => ++lastId;

export const isSaving = () => saving > 0;

/** The list after a change. Used for what the reader sees and for what was saved. */
export function applyChange(items: readonly WatchItem[], change: WatchlistChange, item?: WatchItem | null): WatchItem[] {
  if (change.op === 'remove') return items.filter((i) => i.ticker !== change.ticker);
  if (change.op === 'order') {
    const place = new Map(change.tickers.map((t, i) => [t, i]));
    return [...items].sort((a, b) => (place.get(a.ticker) ?? 1e3) - (place.get(b.ticker) ?? 1e3));
  }
  if (!item) return [...items];
  // Already drawn while it was being saved: the server's copy, with its figures, takes over.
  if (items.some((i) => i.ticker === item.ticker)) {
    return items.map((i) => (i.ticker === item.ticker && !i.stats ? item : i));
  }
  const at = items.findIndex((i) => i.ticker === change.before);
  return at < 0 ? [...items, item] : [...items.slice(0, at), item, ...items.slice(at)];
}

export type SaveOutcome = { ok: true; at: number; result?: AddResult; item?: WatchItem | null } | { ok: false };

/** Saves one change. Changes go one at a time, in the order they were made. */
export function save(change: WatchlistChange): Promise<SaveOutcome> {
  saving++;
  const run = queue.then(async (): Promise<SaveOutcome> => {
    try {
      const res = await fetch('/api/watchlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(change),
        // A reader who removes a stock and leaves at once must not find it back.
        keepalive: true,
        redirect: 'manual',
      });
      if (!res.ok) return { ok: false };
      return { ok: true, ...((await res.json()) as ChangeReply) };
    } catch {
      return { ok: false };
    } finally {
      saving--;
    }
  });
  queue = run;
  return run;
}

/* ── One stock's falls and rises, fetched once per set of prices. ─────────────────── */

const details = new Map<string, Promise<WatchDetail | null>>();
const ready = new Map<string, WatchDetail | null>();

/** Changes when the prices do, so a new day's prices are never drawn from old ones. */
const keyOf = (item: WatchItem) => `${item.ticker} ${item.stats?.last} ${item.stats?.price} ${item.stats?.highDate}`;

/** Already here, or `undefined`. */
export function readyDetail(item: WatchItem): WatchDetail | null | undefined {
  return ready.get(keyOf(item));
}

export function loadDetail(item: WatchItem): Promise<WatchDetail | null> {
  const key = keyOf(item);
  let p = details.get(key);
  if (!p) {
    p = fetch(`/api/watchlist/detail?ticker=${encodeURIComponent(item.ticker)}`, { redirect: 'manual' })
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        const { detail } = (await res.json()) as WatchDetailReply;
        ready.set(key, detail);
        return detail;
      })
      .catch((err: unknown) => {
        details.delete(key); // the next try asks again
        throw err;
      });
    details.set(key, p);
  }
  return p;
}
