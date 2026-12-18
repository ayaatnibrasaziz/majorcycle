import { NextResponse } from 'next/server';

import { reportIssue } from '@/lib/observability';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { parseTourProgress } from '@/lib/tour/progress';

/**
 * Saves the reader's place in the onboarding tour on their own profile row.
 *
 * Written with the READER's session, so row-level security and the per-column grant decide
 * whose row it can touch; the value is rebuilt field by field (`parseTourProgress`), so
 * nothing but a tour marker can be stored. A failed save never stops the tour: the reader
 * carries on and the next step saves again.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

export async function POST(request: Request) {
  const progress = parseTourProgress(await request.json().catch(() => null));
  if (!progress) return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: NO_STORE });

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401, headers: NO_STORE });

  const { error } = await supabase.from('profiles').update({ tour_progress: progress }).eq('id', userId);
  if (error) {
    reportIssue('tour: could not save progress', { cause: error, level: 'warning', tags: { userId, code: error.code } });
    return NextResponse.json({ error: 'Could not save' }, { status: 503, headers: { ...NO_STORE, 'Retry-After': '5' } });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
