import { NextResponse } from 'next/server';

import { reportIssue } from '@/lib/observability';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { TICKER_PATTERN, type WatchDetailReply } from '@/lib/watchlist/types';
import { fetchWatchDetail } from '@/lib/watchlist/watchlist.server';

/**
 * The past falls and rises of ONE stock on the reader's own list. A stock that is not on
 * it is refused, so this cannot be walked to copy every stock's history.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

export async function GET(request: Request) {
  const ticker = new URL(request.url).searchParams.get('ticker') ?? '';
  if (!TICKER_PATTERN.test(ticker)) return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: NO_STORE });

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401, headers: NO_STORE });

  try {
    const detail = await fetchWatchDetail(userId, ticker);
    if (detail === undefined) {
      return NextResponse.json({ error: 'Not on your watchlist' }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json({ ticker, detail } satisfies WatchDetailReply, { headers: NO_STORE });
  } catch (cause) {
    reportIssue('watchlist: could not read a stock', { cause, level: 'warning', tags: { ticker } });
    return NextResponse.json({ error: 'Could not read' }, { status: 503, headers: { ...NO_STORE, 'Retry-After': '5' } });
  }
}
