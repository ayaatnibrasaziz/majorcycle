import type { Metadata } from 'next';
import { cookies } from 'next/headers';

import { Watchlist } from '@/components/watchlist/Watchlist';
import { WatchlistUnavailable } from '@/components/watchlist/WatchlistUnavailable';
import { getViewerEntitlement } from '@/lib/entitlement.server';
import { reportIssue } from '@/lib/observability';
import { PREFS_COOKIE, readPrefs, type WatchlistData } from '@/lib/watchlist/types';
import { fetchWatchlist } from '@/lib/watchlist/watchlist.server';

import '../stocks/stocks.css'; // the search box, shared with Stocks
import './watchlist.css';

export const metadata: Metadata = { title: 'Watchlist' };
// One reader's list: never prerendered, never shared.
export const dynamic = 'force-dynamic';

export default async function WatchlistPage() {
  const [viewer, jar] = await Promise.all([getViewerEntitlement(), cookies()]);
  let data: WatchlistData | null = null;
  try {
    data = viewer.userId ? await fetchWatchlist(viewer.userId) : { items: [], at: 0 };
  } catch (cause) {
    reportIssue('watchlist: could not read the list', { cause, level: 'warning' });
  }
  if (!data) return <WatchlistUnavailable />;
  return <Watchlist data={data} prefs={readPrefs(jar.get(PREFS_COOKIE)?.value)} />;
}
