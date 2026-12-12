import type { Metadata } from 'next';

import { StockBrowser } from '@/components/stocks/StockBrowser';
import { fetchUniverseIndex } from '@/lib/universe.server';

import './stocks.css';

export const metadata: Metadata = {
  title: 'Stocks',
  description:
    'Search and browse the MajorCycle universe of US, Australian, and Canadian equities.',
};

// The universe index is read from Supabase at request time (behind a daily
// cache), so this page must render on demand — never static-prerendered at
// build, where Supabase env vars are absent. (The [market]/[ticker] detail
// route is dynamic-by-default via its params; this static route is not.)
export const dynamic = 'force-dynamic';

// Search first (simplify plan, Stage 6). The "New here?" card that sat above the list
// is gone, as approved: first-time help belongs to onboarding.
export default async function StocksBrowsePage() {
  const stocks = await fetchUniverseIndex();
  return <StockBrowser stocks={stocks} />;
}
