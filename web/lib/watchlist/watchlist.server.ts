import 'server-only';

import { after } from 'next/server';

import { reportIssue } from '@/lib/observability';
import { createAdminClient } from '@/lib/supabase/server';
import type { Currency, Market } from '@/lib/types';
import { measureMoves, WATCH_CALC, type DayBar, type WatchDetail, type WatchSummary } from '@/lib/watchlist/moves';
import { WATCHLIST_LIMIT, type AddResult, type WatchItem, type WatchlistData } from '@/lib/watchlist/types';

/**
 * The Watchlist's reads and writes. Every function takes the SIGNED-IN reader's id, which
 * callers get from the verified session, never from the request.
 *
 * ⚠️ A failed read THROWS (CLAUDE.md 11e). An empty list shown for a database error would
 * tell a reader their stocks are gone.
 *
 * ⚡ A stock's history is ~200 KB and measuring it takes ~2 ms, so the result is kept in
 * `watch_stats` and the history is read only when a price has changed since (`version`).
 */
export class WatchlistError extends Error {
  constructor(stage: string, cause: unknown) {
    super(`watchlist: ${stage} failed`);
    this.name = 'WatchlistError';
    this.cause = cause;
  }
}

type Admin = ReturnType<typeof createAdminClient>;

/** Histories read at once when several stocks need measuring again. */
const PARALLEL = 6;
/**
 * The longest the page waits for measurements before it is sent without them. They are
 * needed once per stock per day; the rows left over fill in a moment later. So one slow
 * read, or one stock that cannot be read, never holds up or hides the rest of the list.
 */
const PAGE_WAIT_MS = 1_500;

/**
 * The price pack: int32 n | n × int32 day | high, low, close, each n × float8, big-endian
 * (`get_cycle_bars_bin`), sent as `\x…` text. ⚠️ The length is checked: a short pack would
 * pair one day's high with another day's close and still look like prices.
 */
export function decodePack(hex: string): DayBar[] {
  const buf = Buffer.from(hex.startsWith('\\x') ? hex.slice(2) : hex, 'hex');
  const n = buf.length >= 4 ? buf.readInt32BE(0) : 0;
  if (n <= 0 || buf.length !== 4 + n * 28) throw new Error(`price pack: ${buf.length} bytes for ${n} days`);
  const high = 4 + n * 4;
  const close = high + n * 16;
  const bars: DayBar[] = new Array(n);
  for (let i = 0; i < n; i++) {
    bars[i] = { day: buf.readInt32BE(4 + i * 4), high: buf.readDoubleBE(high + i * 8), close: buf.readDoubleBE(close + i * 8) };
  }
  return bars;
}

/** Measurements under way here, so asking again joins them. Prices only, nobody's list. */
const underWay = new Map<string, ReturnType<typeof measure>>();
function measureOnce(admin: Admin, ticker: string, version: number): ReturnType<typeof measure> {
  const key = `${ticker} ${version}`;
  let p = underWay.get(key);
  if (!p) {
    p = measure(admin, ticker, version).finally(() => underWay.delete(key));
    underWay.set(key, p);
  }
  return p;
}

async function measure(
  admin: Admin,
  ticker: string,
  version: number,
): Promise<{ summary: WatchSummary; detail: WatchDetail; kept: Promise<void> } | null> {
  const { data, error } = await admin.rpc('get_cycle_bars_packed', { p_ticker: ticker });
  if (error) throw new WatchlistError('price history', error);
  if (!data) return null;
  let measured;
  try {
    measured = measureMoves(decodePack(data as string));
  } catch (cause) {
    throw new WatchlistError('price history', cause);
  }
  if (!measured) return null;
  return { ...measured, kept: keep(admin, ticker, version, measured) };
}

/** Kept for the next reader, who would otherwise do the same work. Nobody waits for it. */
async function keep(admin: Admin, ticker: string, version: number, m: { summary: WatchSummary; detail: WatchDetail }): Promise<void> {
  const { error } = await admin.from('watch_stats').upsert({
    ticker,
    version,
    calc: WATCH_CALC,
    summary: m.summary,
    detail: m.detail,
    computed_at: new Date().toISOString(),
  });
  if (error) reportIssue('watchlist: could not keep a measurement', { cause: error, level: 'warning', tags: { ticker } });
}

interface ListRow {
  ticker: string;
  name: string | null;
  market: Market;
  currency: Currency;
  is_active: boolean;
  version: number;
  summary: WatchSummary | null;
}

/** ⚠️ In pages: the database answers at most 1,000 rows and says nothing (CLAUDE.md 14c). */
const PAGE_ROWS = 1_000;
async function readList(admin: Admin, userId: string): Promise<ListRow[]> {
  const rows: ListRow[] = [];
  for (let from = 0; ; from += PAGE_ROWS) {
    const { data, error } = await admin.rpc('get_watchlist', { p_user: userId, p_calc: WATCH_CALC }).range(from, from + PAGE_ROWS - 1);
    if (error || !Array.isArray(data)) throw new WatchlistError('list', error);
    rows.push(...(data as ListRow[]));
    if (data.length < PAGE_ROWS) return rows;
  }
}

/** The reader's list; with `only`, the one row just added to it. */
export async function fetchWatchlist(userId: string, only?: string): Promise<WatchlistData> {
  // Taken before the read, so a change saved while it ran counts as the later one.
  const at = Date.now();
  const admin = createAdminClient();
  const rows = (await readList(admin, userId)).filter((r) => only === undefined || r.ticker === only);

  const waiting = new Set(rows.filter((r) => !r.summary));
  if (waiting.size > 0) {
    const stale = [...waiting];
    const kept: Array<Promise<void> | undefined> = [];
    let next = 0;
    const all = Promise.all(
      Array.from({ length: Math.min(PARALLEL, stale.length) }, async () => {
        for (let r = stale[next++]; r; r = stale[next++]) {
          try {
            const m = await measureOnce(admin, r.ticker, r.version);
            kept.push(m?.kept);
            r.summary = m?.summary ?? null;
            waiting.delete(r);
          } catch (cause) {
            reportIssue('watchlist: could not measure a stock', { cause, level: 'warning', tags: { ticker: r.ticker } });
          }
        }
      }),
    );
    after(() => all.then(() => Promise.all(kept))); // whatever is not ready in time is finished and kept for the next ask
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([all, new Promise((done) => (timer = setTimeout(done, PAGE_WAIT_MS)))]);
    clearTimeout(timer);
  }
  const items = rows.map((r) => ({
    ticker: r.ticker,
    name: r.name ?? r.ticker,
    market: r.market,
    currency: r.currency,
    active: r.is_active,
    stats: r.summary,
    ...(waiting.has(r) && { waiting: true }),
  }));
  return { items, at };
}

/** `undefined` = not on this reader's list; `null` = no prices yet. */
export async function fetchWatchDetail(userId: string, ticker: string): Promise<WatchDetail | null | undefined> {
  const admin = createAdminClient();
  const { data, error } = await admin.rpc('get_watch_detail', { p_user: userId, p_ticker: ticker, p_calc: WATCH_CALC });
  if (error || !Array.isArray(data)) throw new WatchlistError('detail', error);
  const row = data[0] as { version: number; detail: WatchDetail | null } | undefined;
  if (!row) return undefined;
  if (row.detail) return row.detail;
  const m = await measureOnce(admin, ticker, row.version);
  if (!m) return null;
  after(() => m.kept);
  return m.detail;
}

export async function addToWatchlist(
  userId: string,
  ticker: string,
  before: string | null,
): Promise<{ result: AddResult; item: WatchItem | null }> {
  const { data, error } = await createAdminClient().rpc('watchlist_add', {
    p_user: userId,
    p_ticker: ticker,
    p_limit: WATCHLIST_LIMIT,
    p_before: before,
  });
  if (error) throw new WatchlistError('add', error);
  const result = data as AddResult;
  if (result !== 'added' && result !== 'already') return { result, item: null };
  return { result, item: (await fetchWatchlist(userId, ticker)).items[0] ?? null };
}

export async function removeFromWatchlist(userId: string, ticker: string): Promise<void> {
  const { error } = await createAdminClient().rpc('watchlist_remove', { p_user: userId, p_ticker: ticker });
  if (error) throw new WatchlistError('remove', error);
}

export async function orderWatchlist(userId: string, tickers: string[]): Promise<void> {
  const { error } = await createAdminClient().rpc('watchlist_order', { p_user: userId, p_tickers: tickers });
  if (error) throw new WatchlistError('order', error);
}
