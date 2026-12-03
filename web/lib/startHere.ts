/**
 * The "New here? Try these three things" card on Browse (owner-approved, 2026-12-04 —
 * reference/qa-philippines/design-2026-12-04.html, section 3).
 *
 * Why: the first readers from the Philippines ads each opened one or two stocks and
 * never came back. The card gives a new free reader three things to do, in order.
 *
 * It shows on Browse until the reader closes it, or has opened EIGHT different stocks
 * (owner: "so that they have enough time to do the 3 things"), and never again after.
 *
 * ⚠️ Kept in THIS BROWSER, per account, and never sent to us: the key carries the
 * account id so a second person on the same device starts fresh. It is deliberately
 * NOT cleared on sign-out (unlike a finished screen, `clearStoredRuns`): it holds no
 * analysis, only which stocks were opened, capped at eight, and clearing it would
 * bring the card back after every sign-in. Pure, so `e2e/start-here.spec.ts` drives it.
 */

export const START_HERE_STOCKS = 8;
export const START_HERE_PREFIX = 'mc:start-here-v1:';

export interface StartHereState {
  dismissed: boolean;
  /** Distinct stocks opened, in our stored ticker form. Never more than START_HERE_STOCKS. */
  opened: string[];
}

const EMPTY: StartHereState = { dismissed: false, opened: [] };

/** Read a stored value. Anything unreadable is a fresh start, never a crash. */
export function parseStartHere(raw: string | null): StartHereState {
  if (!raw) return EMPTY;
  try {
    const v = JSON.parse(raw) as Partial<StartHereState>;
    const opened = Array.isArray(v.opened) ? v.opened.filter((t): t is string => typeof t === 'string') : [];
    return { dismissed: v.dismissed === true, opened: opened.slice(0, START_HERE_STOCKS) };
  } catch {
    return EMPTY;
  }
}

/** The state after a stock page was opened. Re-opening the same stock counts once. */
export function withOpened(s: StartHereState, ticker: string): StartHereState {
  if (s.opened.includes(ticker) || s.opened.length >= START_HERE_STOCKS) return s;
  return { ...s, opened: [...s.opened, ticker] };
}

export function shouldShowStartHere(s: StartHereState): boolean {
  return !s.dismissed && s.opened.length < START_HERE_STOCKS;
}

function key(userId: string): string {
  return START_HERE_PREFIX + userId;
}

/** Raw stored string, or null — a stable snapshot for `useSyncExternalStore`. */
export function readStartHereRaw(userId: string): string | null {
  try {
    return localStorage.getItem(key(userId));
  } catch {
    return null;
  }
}

const listeners = new Set<() => void>();

/** Re-render readers when this tab writes, or another tab does. */
export function subscribeStartHere(fn: () => void): () => void {
  listeners.add(fn);
  window.addEventListener('storage', fn);
  return () => {
    listeners.delete(fn);
    window.removeEventListener('storage', fn);
  };
}

export function readStartHere(userId: string): StartHereState {
  try {
    return parseStartHere(localStorage.getItem(key(userId)));
  } catch {
    // Storage unavailable (private mode): behave as a fresh start, store nothing.
    return EMPTY;
  }
}

export function writeStartHere(userId: string, s: StartHereState): void {
  try {
    localStorage.setItem(key(userId), JSON.stringify(s));
  } catch {
    // Storage unavailable: the card simply shows again next time.
  }
  for (const fn of listeners) fn();
}
