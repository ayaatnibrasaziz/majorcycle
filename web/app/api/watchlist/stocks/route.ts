import { NextResponse } from 'next/server';

import { createServerSupabaseClient } from '@/lib/supabase/server';
import { fetchUniverseIndex } from '@/lib/universe.server';
import type { PickStock } from '@/lib/watchlist/types';

/**
 * Every stock the "Add a stock" box can add: ticker and name only, biggest company first.
 * Sent once, when the reader first touches the box, so each letter typed answers at once.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return NextResponse.json({ error: 'Not signed in' }, { status: 401, headers: NO_STORE });
  const stocks = (await fetchUniverseIndex()).map((s): PickStock => ({ t: s.ticker, n: s.name }));
  if (stocks.length === 0) {
    // The index answers an unreadable table with an empty list; "no stock found" would be a lie.
    return NextResponse.json({ error: 'Could not read' }, { status: 503, headers: { ...NO_STORE, 'Retry-After': '5' } });
  }
  return NextResponse.json({ stocks }, { headers: NO_STORE });
}
