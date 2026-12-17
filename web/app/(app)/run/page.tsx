import type { Metadata } from 'next';
import { headers } from 'next/headers';

import { PremiumLockPage } from '@/components/PremiumLockPage';
import { RunAnalysis } from '@/components/run/RunAnalysis';
import { defaultListFor } from '@/lib/baskets';
import { requirePremiumPage } from '@/lib/entitlement.server';
import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';
import { freeScreenerState } from '@/lib/freeRuns.server';
import { fetchIndexMembership } from '@/lib/index-membership.server';
import { effectiveBillingCountry } from '@/lib/stripe';
import { createAdminClient, createServerSupabaseClient } from '@/lib/supabase/server';
import { hasUsedTrial } from '@/lib/trialGuard';
import { fetchRetiredTickers, fetchUniverseIndex } from '@/lib/universe.server';

export const metadata: Metadata = {
  title: 'Screener',
  description:
    'Screen a basket or your own list of US, Australian, and Canadian equities through the Major Cycle.',
};

// Loads the light universe index (for baskets + autocomplete + CSV validation)
// from Supabase at request time, behind a daily cache — so the page must render
// on demand, never static-prerendered at build (where Supabase env vars absent).
export const dynamic = 'force-dynamic';

export default async function RunPage({
  searchParams,
}: {
  searchParams: Promise<{ tour?: string | string[] }>;
}) {
  // Premium, with THREE free screens for a free account (owner, 2026-12-04;
  // lib/freeRuns.ts). The database counts them and proxy.ts enforces them at
  // /api/analyze; this page only decides whether to show the screener or the lock.
  const viewer = await requirePremiumPage();
  const free = await freeScreenerState(viewer);
  // A reader who never had a plan and has used their free screens sees the SCREENER,
  // set up as usual, with its Run button turned into the way to subscribe (simplify
  // plan, Stage 2: "Run with no free screens left"). Nothing premium is on this page —
  // the setup is lists of tickers — and running stays refused where it always was:
  // the proxy at /api/analyze, on the database's own count.
  //
  // ⚠️ Only `no_subscription`. A lapsed, unpaid or disputed reader keeps the lock page,
  // which says WHY they are locked and what to do about it; the screener's note cannot.
  const setupOnly =
    !viewer.entitled && free != null && free.left === 0 && !free.running && viewer.reason === 'no_subscription';
  // The onboarding tour (`?tour=1`) shows this same setup to a reader whose plan is on hold
  // or has ended, with its Run button opening the stored example. The setup holds lists of
  // tickers and nothing premium, and running stays refused at the proxy for them.
  const touring = (await searchParams).tour === '1';
  if (!viewer.entitled && !(free && (free.left > 0 || free.running)) && !setupOnly && !touring) {
    // Returned before the universe is fetched: nothing premium is loaded, and the
    // reader keeps the menu, the header and this route.
    return (
      <PremiumLockPage
        feature="Run Analysis"
        blurb={
          free
            ? `You have used your ${FREE_SCREENER_RUNS} free screens. The screener runs the Major Cycle across a whole basket, your own list or the entire universe at once, instead of one stock at a time.`
            : 'The screener runs the Major Cycle across a whole basket, your own list or the entire universe at once, instead of one stock at a time.'
        }
        reason={viewer.reason ?? 'no_subscription'}
        freeUsed={free?.used}
        subscriptionStatus={viewer.subscriptionStatus}
        displayName={viewer.displayName ?? ''}
        email={viewer.email ?? ''}
      />
    );
  }

  const supabase = await createServerSupabaseClient();
  const hdrs = await headers();
  const [universe, membership, retired, profile, trialUsed] = await Promise.all([
    fetchUniverseIndex(),
    fetchIndexMembership(),
    fetchRetiredTickers(),
    // The reader's market decides which list the screener starts on. An unreadable row
    // is not an error worth a page: it falls back to where the request came from.
    supabase.from('profiles').select('country').eq('id', viewer.userId!).maybeSingle(),
    // Only a free reader ever sees the subscribe button, so only they pay for the read.
    viewer.entitled ? Promise.resolve(false) : hasUsedTrial(createAdminClient(), viewer.email),
  ]);
  const country = effectiveBillingCountry(
    profile.data?.country ?? null,
    hdrs.get('x-vercel-ip-country'),
  );

  return (
    <RunAnalysis
      universe={universe}
      membership={membership}
      retired={retired}
      defaultList={defaultListFor(country)}
      freeRunsLeft={viewer.entitled ? null : (free?.left ?? 0)}
      // The same button the lock pop-up shows for this reader (UpgradeDialog): a lapsed
      // card is updated, an unfinished or paused plan is fixed on Account — never "Subscribe".
      upgradeLabel={
        viewer.reason === 'payment_failed'
          ? 'Update card'
          : viewer.reason === 'setup_incomplete' || viewer.reason === 'subscription_paused'
            ? 'Go to your account'
            : viewer.reason === 'canceled'
              ? 'Resubscribe'
              : trialUsed
                ? 'Subscribe'
                : 'Start your free trial'
      }
      denialReason={viewer.entitled ? null : viewer.reason}
    />
  );
}
