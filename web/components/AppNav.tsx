'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Filter, Search, Star, UserRound } from 'lucide-react';

import { cn } from '@/lib/utils';

/**
 * The signed-in product's destinations (simplify plan, Stage 1 — owner-approved
 * 2026-12-10; Watchlist added 2026-12-31): **Screener, Stocks, Watchlist, Account**, in
 * that order, everywhere.
 *
 * ⚠️ ONE list, read by the side rail (768px and up) and by the phone tab bar below it.
 * Two lists would be two places to rename a tab, and the rail and the bar would drift
 * the first time one of them was edited (CLAUDE.md 11c-iv).
 *
 * Each destination owns more than one path: Results is the end of a screen, so it lives
 * under Screener; Request a Ticker is what Stocks offers when a search finds nothing, so
 * it lives under Stocks.
 *
 * ⚠️ No padlocks. A reader whose screener is locked still opens /run, and the page itself
 * says why and what to do — a tab that answers with a pop-up instead of a page would be
 * the only tab in the app that does not go anywhere.
 */
export interface AppNavItem {
  label: string;
  href: string;
  /** Every path prefix that counts as "this tab". */
  owns: readonly string[];
  icon: React.ComponentType<{ className?: string; strokeWidth?: number; 'aria-hidden'?: boolean }>;
}

export const APP_NAV: readonly AppNavItem[] = [
  { label: 'Screener', href: '/run', owns: ['/run', '/results'], icon: Filter },
  { label: 'Stocks', href: '/stocks', owns: ['/stocks', '/request'], icon: Search },
  { label: 'Watchlist', href: '/watchlist', owns: ['/watchlist'], icon: Star },
  { label: 'Account', href: '/account', owns: ['/account'], icon: UserRound },
];

export function navItemIsActive(item: AppNavItem, pathname: string): boolean {
  return item.owns.some((p) => pathname === p || pathname.startsWith(p + '/'));
}

/**
 * The rail's rows, 768px and up.
 */
export function RailNav() {
  const pathname = usePathname();
  return (
    <nav className="flex-1 overflow-y-auto pt-[14px]" aria-label="Main">
      <ul className="list-none m-0 p-0 flex flex-col gap-[2px]">
        {APP_NAV.map((item) => {
          const active = navItemIsActive(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.href} className="px-2">
              <Link
                href={item.href}
                // ⚡ The WHOLE page, fetched in the background once this link is on screen
                // (2026-12-19). These are dynamic pages, so by default nothing was prefetched
                // and every tap waited a round trip to Virginia plus the server's work: 0.6-1 s
                // measured from Australia on the live site. Kept 5 minutes; a screen starting
                // (router.refresh) and every server action clear it, and billing changes
                // arrive through Stripe's full-page return.
                prefetch
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'w-full flex items-center gap-[10px] px-[18px] py-[9px] rounded-[var(--radius-sm)] text-[13px] font-medium transition-all duration-150 select-none',
                  active
                    ? 'bg-[var(--brand-light)] text-[var(--brand-mid)] font-semibold'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--brand-mid)]',
                )}
              >
                <span className="w-[18px] flex-shrink-0 flex justify-center">
                  <Icon className="w-[15px] h-[15px]" strokeWidth={1.8} aria-hidden />
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * The phone tab bar, below 768px — where a phone app keeps its tabs, within thumb reach.
 *
 * ⚠️ Fixed to the bottom, so `<main>` in AppShell carries matching bottom padding
 * (`--tabbar-h`) or the last thing on every page would sit under it. The safe-area inset
 * keeps the labels clear of an iPhone's home indicator.
 *
 * Each tab is a 64px-tall link — far above the 44px touch target.
 */
export function BottomTabBar() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      data-tab-bar
      className="min-[768px]:hidden fixed bottom-0 left-0 right-0 z-[100] border-t border-[var(--border)] bg-[var(--bg-header)] pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_3px_rgba(0,0,0,0.04)]"
    >
      <ul className="list-none m-0 p-0 grid grid-cols-4 h-[var(--tabbar-h)]">
        {APP_NAV.map((item) => {
          const active = navItemIsActive(item, pathname);
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                // ⚡ The WHOLE page, fetched in the background once this link is on screen
                // (2026-12-19). These are dynamic pages, so by default nothing was prefetched
                // and every tap waited a round trip to Virginia plus the server's work: 0.6-1 s
                // measured from Australia on the live site. Kept 5 minutes; a screen starting
                // (router.refresh) and every server action clear it, and billing changes
                // arrive through Stripe's full-page return.
                prefetch
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex-1 flex flex-col items-center justify-center gap-[3px] text-[11px] transition-colors',
                  active
                    ? 'text-[var(--brand-mid)] font-semibold'
                    : 'text-[var(--text-secondary)] font-medium hover:text-[var(--brand-mid)]',
                )}
              >
                <Icon className="w-[20px] h-[20px]" strokeWidth={1.8} aria-hidden />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
