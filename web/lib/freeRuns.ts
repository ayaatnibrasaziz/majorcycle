/**
 * Free screener runs (owner, 2026-12-04): a free account gets THREE full screens before
 * the lock returns, so a new reader sees what the subscription is for before paying.
 *
 * ⚠️ The DATABASE enforces the count (`start_free_screener_run`, migration
 * 20261204000000_free_screener_runs.sql); this number only says it on screen. The two
 * are compared by e2e/free-runs.spec.ts, so they cannot drift (CLAUDE.md 11c-v).
 */
export const FREE_SCREENER_RUNS = 3;

/**
 * How long one free run's ticket lets /api/analyze answer. A screen is many requests
 * (chunks, then a retry pass), and a whole-universe screen on a slow phone connection
 * can take several minutes. A ticket is for ONE screen's window, not for ever.
 */
export const FREE_RUN_WINDOW_MINUTES = 20;

/** The request header that carries the ticket (proxy.ts reads it). */
export const FREE_RUN_HEADER = 'x-mc-free-run';

export function freeRunsLeft(used: number): number {
  return Math.max(0, FREE_SCREENER_RUNS - used);
}

/** Is this ticket still inside its window? Unknown or future dates are refused. */
export function freeRunTicketValid(startedAt: string | null | undefined, now = Date.now()): boolean {
  if (!startedAt) return false;
  const t = Date.parse(startedAt);
  if (!Number.isFinite(t) || t > now + 60_000) return false;
  return now - t <= FREE_RUN_WINDOW_MINUTES * 60_000;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function looksLikeTicket(value: string | null): value is string {
  return value != null && UUID.test(value);
}

/**
 * May this reader use free runs at all? EVERY account without access — new, a finished
 * trial or a cancelled plan alike (owner, 2026-12-05: "the free screen should be for
 * everyone"). Three per ACCOUNT for its whole life, counted by the database, so a
 * former subscriber gets three once, not three per lapse. Never a disputed account (a
 * dispute lock overrides everything, lib/entitlement.ts) and never one whose profile we
 * could not read (fail closed, 11e).
 * ⚠️ proxy.ts applies the same conditions to the profile row it reads.
 */
export function mayUseFreeRuns(viewer: {
  entitled: boolean;
  billingBlocked: boolean;
  profileUnreadable: boolean;
}): boolean {
  return !viewer.entitled && !viewer.billingBlocked && !viewer.profileUnreadable;
}
