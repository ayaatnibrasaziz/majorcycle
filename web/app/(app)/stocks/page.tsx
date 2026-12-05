import type { Metadata } from 'next';

import { StartHereCard } from '@/components/stocks/StartHere';
import { freeScreenerState } from '@/lib/freeRuns.server';
import { StockBrowser } from '@/components/stocks/StockBrowser';
import { getViewerEntitlement } from '@/lib/entitlement.server';
import { fetchUniverseIndex } from '@/lib/universe.server';

export const metadata: Metadata = {
  title: 'Browse Stocks',
  description:
    'Search and browse the MajorCycle universe of US, Australian, and Canadian equities.',
};

// The universe index is read from Supabase at request time (behind a daily
// cache), so this page must render on demand — never static-prerendered at
// build, where Supabase env vars are absent. (The [market]/[ticker] detail
// route is dynamic-by-default via its params; this static route is not.)
export const dynamic = 'force-dynamic';

export default async function StocksBrowsePage() {
  // The viewer read is memoised and already done by the (app) layout: no extra query.
  const [stocks, viewer] = await Promise.all([fetchUniverseIndex(), getViewerEntitlement()]);
  // Only for the reader who will see the card, so a subscriber pays for no extra read.
  const showStartHere = !viewer.entitled && !viewer.billingBlocked && !!viewer.userId;
  const free = showStartHere ? await freeScreenerState(viewer) : null;

  return (
    <div>
      <p className="text-[12px] text-[var(--text-muted)] mb-4 max-w-2xl leading-relaxed">
        Search by ticker or company name, or filter by market and sector. Select
        a stock to open its full Major Cycle breakdown.
      </p>
      {/* Every signed-in account without access (owner, 2026-12-05): most are new, and a former subscriber gets the free screens too. Not an account on hold for a disputed payment: "New here?" makes no sense to it, and it has no free screens. */}
      {showStartHere && viewer.userId && (
        <StartHereCard userId={viewer.userId} freeRunsLeft={free?.left ?? 0} />
      )}
      <StockBrowser stocks={stocks} />
    </div>
  );
}
