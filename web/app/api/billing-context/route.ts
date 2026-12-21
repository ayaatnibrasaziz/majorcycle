import { NextResponse } from 'next/server';
import { headers } from 'next/headers';

import { createServerSupabaseClient, createAdminClient } from '@/lib/supabase/server';
import { currencyForCountry, effectiveBillingCountry } from '@/lib/stripe';
import { hasUsedTrial } from '@/lib/trialGuard';
import { accessDenialReason } from '@/lib/entitlement';
import { disputeEnded } from '@/lib/planStatus';
import { freeScreenerState } from '@/lib/freeRuns.server';

/**
 * What the upgrade dialog needs to offer the RIGHT thing to THIS reader (F3 Step 10).
 *
 * Fetched when a lock is opened rather than plumbed through every page: the tombstone
 * lookup is a DB round-trip, and a lock is clicked far less often than a page is
 * rendered. Paying for it on click keeps it off the critical path of every free
 * Stock Detail view.
 *
 * Deliberately NOT a source of truth for anything. /api/checkout re-derives all three
 * facts server-side and is the authority — it 409s an existing subscriber and omits
 * `trial_period_days` for a tombstoned email regardless of what this said. This exists
 * so the UI can be honest BEFORE the click, not so it can be trusted after it.
 */
export const dynamic = 'force-dynamic';

const ACTIVE_STATES = new Set(['active', 'trialing', 'past_due']);

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }

  const { data: profile, error: readError } = await supabase
    .from('profiles')
    .select(
      'country, subscription_status, grace_until, billing_blocked, display_name, trial_ends_at, current_period_end, cancel_at_period_end',
    )
    .eq('id', user.id)
    .single();
  // ⚠️ An unreadable profile is not a profile with no plan (CLAUDE.md 11e). Treated as
  // one, a disputed account or a lapsed customer was offered the stranger's free trial.
  // A failure here makes the dialog offer "Go to your account", which reads it afresh.
  if (readError) {
    return NextResponse.json(
      { error: 'Could not read your plan just now.' },
      { status: 503, headers: { 'Cache-Control': 'private, no-store', 'Retry-After': '5' } },
    );
  }

  const hasSubscription = ACTIVE_STATES.has(profile?.subscription_status ?? '');
  // Why this reader is locked, so the Stock Detail lock window can say so (beta review
  // D-4) — the same rule the Run / Results lock pages use. NULL for an entitled reader.
  const reason = accessDenialReason(profile ?? null);
  // Surfaced so a locked feature can say WHY it's locked. A disputed account must
  // never be shown an upsell: /api/checkout 403s it anyway, so offering a plan would
  // be an offer we refuse at the till.
  const billingBlocked = !!profile?.billing_blocked;
  // Only relevant when there's no live plan — and skipping it there also skips a
  // pointless admin-client read for the majority case.
  const trialUsed = hasSubscription
    ? false
    : await hasUsedTrial(createAdminClient(), user.email);

  // Free screens left, for the lock window's "try it free first" offer
  // (lib/freeScreenOffer.ts). Same rule and same read as /run (lib/freeRuns.server.ts):
  // only a reader without access and not disputed, and an UNREADABLE count is 0 — the
  // window must never offer a screen /run would then refuse.
  const free = await freeScreenerState({
    userId: user.id,
    entitled: reason === null,
    billingBlocked,
    profileUnreadable: false,
  });
  const freeRunsLeft = free?.left ?? 0;

  const hdrs = await headers();
  const country = effectiveBillingCountry(profile?.country ?? null, hdrs.get('x-vercel-ip-country'));
  const currency = currencyForCountry(country);

  return NextResponse.json(
    {
      currency,
      country,
      trialUsed,
      hasSubscription,
      billingBlocked,
      // A lost dispute has ended the plan: the window must not promise it comes back.
      disputeEnded: disputeEnded(billingBlocked, profile?.subscription_status ?? null),
      reason,
      freeRunsLeft,
      // For the last page of the tour ("Your trial is on and ends on …").
      status: profile?.subscription_status ?? null,
      endsAt:
        profile?.subscription_status === 'trialing'
          ? (profile?.trial_ends_at ?? null)
          : profile?.cancel_at_period_end
            ? (profile?.current_period_end ?? null)
            : null,
      // Prefill the in-place support dialog, so the lock path matches the account
      // page rather than asking a signed-in reader who they are.
      email: user.email ?? null,
      displayName: profile?.display_name ?? null,
    },
    // Per-viewer billing state — must never touch a shared cache (CLAUDE.md 11a).
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
