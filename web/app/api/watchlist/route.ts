import { NextResponse } from 'next/server';

import { reportIssue } from '@/lib/observability';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { TICKER_PATTERN, WATCHLIST_LIMIT, type ChangeReply, type WatchlistChange } from '@/lib/watchlist/types';
import { addToWatchlist, orderWatchlist, removeFromWatchlist } from '@/lib/watchlist/watchlist.server';

/**
 * One change to the signed-in reader's own watchlist: add, remove, or a new order.
 * The reader is taken from the session, never from the request.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

const isTicker = (v: unknown): v is string => typeof v === 'string' && TICKER_PATTERN.test(v);

function parseChange(body: unknown): WatchlistChange | null {
  const b = body as Record<string, unknown> | null;
  if (!b || typeof b !== 'object') return null;
  if (b['op'] === 'add' && isTicker(b['ticker'])) {
    return { op: 'add', ticker: b['ticker'], before: isTicker(b['before']) ? b['before'] : null };
  }
  if (b['op'] === 'remove' && isTicker(b['ticker'])) return { op: 'remove', ticker: b['ticker'] };
  const list = b['tickers'];
  if (b['op'] === 'order' && Array.isArray(list) && list.length <= WATCHLIST_LIMIT && list.every(isTicker)) {
    return { op: 'order', tickers: list };
  }
  return null;
}

export async function POST(request: Request) {
  const change = parseChange(await request.json().catch(() => null));
  if (!change) return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: NO_STORE });

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401, headers: NO_STORE });

  try {
    let reply: Omit<ChangeReply, 'at'> = {};
    if (change.op === 'add') reply = await addToWatchlist(userId, change.ticker, change.before ?? null);
    else if (change.op === 'remove') await removeFromWatchlist(userId, change.ticker);
    else await orderWatchlist(userId, change.tickers);
    return NextResponse.json({ ...reply, at: Date.now() } satisfies ChangeReply, { headers: NO_STORE });
  } catch (cause) {
    reportIssue('watchlist: could not save a change', { cause, level: 'warning', tags: { op: change.op } });
    return NextResponse.json({ error: 'Could not save' }, { status: 503, headers: { ...NO_STORE, 'Retry-After': '5' } });
  }
}
