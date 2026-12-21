import { headers } from 'next/headers';
import { NextResponse } from 'next/server';

import { isCheckoutReason } from '@/lib/checkoutFeedback';
import { reportIssue } from '@/lib/observability';
import { effectiveBillingCountry } from '@/lib/stripe';
import { createAdminClient, createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * Stores why a reader left the payment page (lib/checkoutFeedback.ts): one row per account,
 * the latest answer. The reason must be one of OUR ids and the country is read here, so
 * nothing a reader could type is ever stored.
 */
export const dynamic = 'force-dynamic';
const NO_STORE = { 'Cache-Control': 'private, no-store' } as const;

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { reason?: unknown } | null;
  const reason = body?.reason;
  if (!isCheckoutReason(reason)) {
    return NextResponse.json({ error: 'Bad request' }, { status: 400, headers: NO_STORE });
  }

  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return NextResponse.json({ error: 'Not signed in' }, { status: 401, headers: NO_STORE });

  // An unreadable profile only costs the saved country: where the request came from stands in.
  const [{ data: profile }, hdrs] = await Promise.all([
    supabase.from('profiles').select('country').eq('id', userId).maybeSingle(),
    headers(),
  ]);
  const country = effectiveBillingCountry(profile?.country, hdrs.get('x-vercel-ip-country'))?.toUpperCase() ?? null;

  const { error } = await createAdminClient()
    .from('checkout_feedback')
    .upsert({
      user_id: userId,
      reason,
      country: country && /^[A-Z]{2}$/.test(country) ? country : null,
      answered_at: new Date().toISOString(),
    });
  if (error) {
    reportIssue('checkout question: could not save the answer', {
      cause: error,
      level: 'warning',
      tags: { userId, reason, code: error.code },
    });
    return NextResponse.json({ error: 'Could not save' }, { status: 503, headers: { ...NO_STORE, 'Retry-After': '5' } });
  }
  return NextResponse.json({ ok: true }, { headers: NO_STORE });
}
