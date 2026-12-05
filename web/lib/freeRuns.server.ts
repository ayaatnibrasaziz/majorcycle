import 'server-only';

import { cache } from 'react';

import { freeRunTicketValid, freeRunsLeft, mayUseFreeRuns } from '@/lib/freeRuns';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * How many free screens this reader has started. Read under the reader's own session,
 * so row-level security returns only their rows.
 *
 * ⚠️ Null when the count could not be read (CLAUDE.md 11e) — never 0, which would hand
 * out free screens, and never "all used", which /results would read as "has run one".
 */
export const freeRunsUsed = cache(_freeRunsUsed);

// Memoised per request with React's `cache`: the layout (sidebar padlocks) and the
// page both ask, and that must stay ONE database read. Returns the count AND when the
// newest screen started, in that one read.
async function _freeRunsUsed(
  userId: string,
): Promise<{ used: number; lastStartedAt: string | null } | null> {
  const supabase = await createServerSupabaseClient();
  const { data, count, error } = await supabase
    .from('free_screener_runs')
    .select('started_at', { count: 'exact' })
    .eq('user_id', userId)
    .order('started_at', { ascending: false })
    .limit(1);
  if (error || count == null) return null;
  return { used: count, lastStartedAt: data?.[0]?.started_at ?? null };
}

/** The free-run state for a viewer, or null when free runs do not apply to them. */
/**
 * The free-run state for a viewer, or null when free runs do not apply to them.
 *
 * `running`: the newest free screen is still inside its window. /run stays the
 * screener while it is, even with none left — otherwise the refresh after the LAST
 * free screen starts would swap the page for the lock mid-run, and the reader would
 * never see "View results" (found in the 2026-12-05 audit).
 */
export async function freeScreenerState(viewer: {
  userId: string | null;
  entitled: boolean;
  billingBlocked: boolean;
  profileUnreadable: boolean;
}): Promise<{ used: number; left: number; running: boolean } | null> {
  if (!viewer.userId || !mayUseFreeRuns(viewer)) return null;
  const read = await freeRunsUsed(viewer.userId);
  if (read == null) return null; // unreadable: the lock, as for an unentitled reader
  return {
    used: read.used,
    left: freeRunsLeft(read.used),
    running: freeRunTicketValid(read.lastStartedAt),
  };
}
