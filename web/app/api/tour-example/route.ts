import { NextResponse } from 'next/server';

import { exampleScreen } from '@/lib/tour/example.server';
import { TOUR_MARKETS } from '@/lib/tour/progress';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * The onboarding tour's stored example screen, for a reader with no free screens left or a
 * plan on hold (docs/onboarding-plan.md). One day's scores, always shown with its date.
 *
 * Signed-in readers only, checked HERE as well as by proxy.ts, and never share-cached: a
 * shared cache keys on the address alone and would answer a signed-out visitor (11a).
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

export async function GET(request: Request) {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401, headers: NO_STORE });
  }
  const list = new URL(request.url).searchParams.get('list');
  const market = TOUR_MARKETS.find((m) => m === list);
  if (!market) return NextResponse.json({ error: 'Unknown list' }, { status: 400, headers: NO_STORE });
  return NextResponse.json(exampleScreen(market), { headers: NO_STORE });
}
