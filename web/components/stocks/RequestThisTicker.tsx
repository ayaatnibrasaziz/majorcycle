'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

/**
 * The "Request a Ticker" button on "Not in our coverage yet". Request a Ticker lives in
 * the Stocks search now (simplify plan, Stage 6), so this opens Stocks already searching
 * for the ticker in the address — where, finding nothing we cover, it offers the request.
 * A client component only to read that address: the not-found page is given no params.
 */
export function RequestThisTicker({ className }: { className: string }) {
  const pathname = usePathname() ?? '';
  const last = pathname.split('/').filter(Boolean).at(-1) ?? '';
  let symbol = '';
  try {
    symbol = decodeURIComponent(last).replace(/[^A-Za-z0-9.\-^=]/g, '').slice(0, 20);
  } catch {
    symbol = '';
  }
  // Only a ticker page carries a symbol; anywhere else the plain search is the place.
  const onTickerPage = /^\/stocks\/[^/]+\/[^/]+/.test(pathname);
  const href = onTickerPage && symbol ? `/stocks?q=${encodeURIComponent(symbol)}` : '/stocks';
  return (
    <Link href={href} className={className}>
      Request a Ticker
    </Link>
  );
}
