import type { Currency, Market } from '@/lib/types';
import type { WatchDetail, WatchSummary } from '@/lib/watchlist/moves';

/**
 * The most stocks one list holds; `null` = no limit (owner, 2027-01-02: "let's not limit
 * the watchlist for now, but we might"). Put a number here to bring a limit back: the
 * database enforces it (`watchlist_add`) and the page already knows how to say so.
 */
export const WATCHLIST_LIMIT: number | null = null;
/** A new order naming more stocks than this is not a real list. */
export const ORDER_MAX = 5_000;

export interface WatchItem {
  ticker: string;
  name: string;
  market: Market;
  currency: Currency;
  /** False once a company has stopped trading (its history is kept). */
  active: boolean;
  /** `null` = no prices yet, or `waiting`. */
  stats: WatchSummary | null;
  /** Its figures are still being worked out: the page asks again in a moment. */
  waiting?: boolean;
}

/** The list as one server read saw it. `at` is the server's clock, so a page kept from
 *  before a change can be told from one read after it. */
export interface WatchlistData {
  items: WatchItem[];
  at: number;
}

export type WatchDetailReply = { ticker: string; detail: WatchDetail | null };

/** A stock the search box can add. Short keys: ~880 of these are sent at once. */
export interface PickStock {
  t: string;
  n: string | null;
}

export type WatchlistChange =
  | { op: 'add'; ticker: string; before?: string | null }
  | { op: 'remove'; ticker: string }
  | { op: 'order'; tickers: string[] };

export type AddResult = 'added' | 'already' | 'full' | 'unknown';

/** What a change answers: when it was saved, and for an add, the new row. */
export interface ChangeReply {
  at: number;
  result?: AddResult;
  item?: WatchItem | null;
}

/** How the reader left the page: kept in a cookie so the first paint is already right. */
export interface WatchPrefs {
  mode: 'falls' | 'rises';
  sort: 'rare' | 'mine';
}
export const PREFS_COOKIE = 'mc_watchlist';

export function readPrefs(value: string | undefined): WatchPrefs {
  const parts = (value ?? '').split('.');
  return {
    mode: parts.includes('rises') ? 'rises' : 'falls',
    sort: parts.includes('mine') ? 'mine' : 'rare',
  };
}

export const TICKER_PATTERN = /^[A-Z0-9][A-Z0-9.\-]{0,19}$/;
