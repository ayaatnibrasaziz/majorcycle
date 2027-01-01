'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLayoutEffect, useRef, useState } from 'react';
import { ChevronLeft } from 'lucide-react';

/**
 * Title only (simplify plan, Stage 1): the subtitles repeated their titles. Titles
 * follow the tabs, so the page a reader is on and the tab lit beneath it say the
 * same word.
 */
const PAGE_TITLES: Record<string, { title: string }> = {
  '/results': { title: 'Results' },
  '/run': { title: 'Screener' },
  '/stocks': { title: 'Stocks' },
  '/watchlist': { title: 'Watchlist' },
  '/account': { title: 'Account' },
};

/** A page that sits inside another tab, and the way back to it. */
const PARENTS: Record<string, { href: string; label: string }> = {
  '/results': { href: '/run', label: 'Screener' },
};

/** Pages a stock can be opened from, and what its back link calls them. */
const BACK_LABELS: Record<string, string> = {
  '/stocks': 'Stocks',
  '/results': 'Results',
  '/watchlist': 'Watchlist',
  '/run': 'Screener',
  '/account': 'Account',
};
const FROM_KEY = 'mcFrom';

function getPageMeta(pathname: string) {
  // A deeper /stocks/[market]/[ticker] path is a single-stock detail view, not
  // the Stocks list — keep its own title rather than inheriting "Stocks".
  //
  // `ownsHeading` says the PAGE supplies the h1, so this strip must not. See the
  // note beside the title element below.
  if (pathname.startsWith('/stocks/')) {
    return { title: 'Stock Detail', ownsHeading: true };
  }
  for (const [prefix, meta] of Object.entries(PAGE_TITLES)) {
    if (pathname === prefix || pathname.startsWith(prefix + '/')) {
      return { ...meta, ownsHeading: false };
    }
  }
  return { title: 'MajorCycle', ownsHeading: false };
}

interface HeaderProps {
  /**
   * Free screens left, or null with a plan. Shown as a chip on a PHONE only: from 768px the
   * rail's Licence status carries the same count, and the plan is to show it once.
   */
  freeLeft?: number | null;
}

export function Header({ freeLeft = null }: HeaderProps) {
  const pathname = usePathname();
  const { title, ownsHeading } = getPageMeta(pathname);
  const router = useRouter();
  const stockDetail = pathname.startsWith('/stocks/');

  // The Stock page's back link returns to the page the reader OPENED IT FROM, the way an
  // app's back button does (simplify plan, Stage 5; the Watchlist and the Screener were
  // missing until 2027-01-02, so both sent the reader to Stocks).
  //
  // The origin is written on the history ENTRY itself, once, when the reader arrives. A
  // note kept in memory was wrong after a reload, and wrong when the browser's own Back
  // or Forward brought them here from somewhere else: `router.back()` would then go to a
  // different page than the label said. Next keeps custom state on an entry, and a new
  // visit starts a new entry, so "no note yet" means "just arrived".
  const here = useRef<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  // Before the paint, or the link would say "Stocks" for a moment first.
  useLayoutEffect(() => {
    if (stockDetail) {
      const state = window.history.state as Record<string, unknown> | null;
      let origin = state?.[FROM_KEY] as string | null | undefined;
      if (origin === undefined) {
        origin = here.current && here.current in BACK_LABELS ? here.current : null;
        window.history.replaceState({ ...state, [FROM_KEY]: origin }, '');
      }
      setFrom(origin);
    }
    here.current = pathname;
  }, [pathname, stockDetail]);

  const parent = stockDetail
    ? { href: from ?? '/stocks', label: BACK_LABELS[from ?? '/stocks'] ?? 'Stocks' }
    : (PARENTS[pathname] ?? null);

  // On a page that names itself, this strip is a label, not the page's heading.
  const Title = ownsHeading ? 'div' : 'h1';

  return (
    <header
      /* ⚠️ `left-0` below 768px, where there is no rail and the page has the screen
         to itself; the 220px offset returns at 768 and above, unchanged.
         `min-[768px]:` rather than `md:` — same number; see lib/shell.ts.
         ⚠️ `px-4` on a phone rather than `px-6`: the 21px `p-6` gutters are 42px of
         a 375px screen, and the title is the thing that has to fit. */
      className="fixed top-0 left-0 min-[768px]:left-[var(--sidebar-w)] right-0 h-[var(--header-h)] bg-[var(--bg-header)] border-b border-[var(--border)] flex items-center justify-between gap-3 px-4 min-[768px]:px-6 z-[99] shadow-[var(--shadow-sm)]"
      role="banner"
    >
      {/* Phone: the mark stands where the rail's lockup stands on a wider screen, and
          takes the reader to the Screener — the product's home since Stage 1. */}
      {/* Results lives INSIDE the Screener tab (simplify plan, Stage 3), so its strip
          leads back there: a back arrow on a phone in place of the mark, and a
          "Screener / Results" trail from 768px. One link, two looks. */}
      {/* An open watchlist stock puts its "back to the list" here (phone and tablet). */}
      {pathname === '/watchlist' && <div id="header-back-slot" className="contents" />}
      {parent ? (
        <Link
          href={parent.href}
          data-header-back
          className="header-back flex-shrink-0"
          onClick={(e) => {
            // Back, not forward: the reader returns to the page they left, scroll and
            // all, and the history does not grow a loop.
            if (stockDetail && from && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
              e.preventDefault();
              router.back();
            }
          }}
        >
          <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          {/* On a phone the Stock page shows its label (there is room, and nothing
              else in the bar until the ticker arrives); Results shows the arrow alone. */}
          <span className={stockDetail ? 'stock-back-label' : 'max-[767.98px]:sr-only'}>{parent.label}</span>
          <span className="max-[767.98px]:hidden text-[var(--text-muted)]" aria-hidden="true">
            /
          </span>
        </Link>
      ) : (
        <Link href="/run" aria-label="MajorCycle — Screener" className="min-[768px]:hidden flex-shrink-0">
          <Image src="/logo.png" alt="" width={28} height={28} className="w-[28px] h-[28px] rounded-[7px]" />
        </Link>
      )}
      {/* `min-w-0` is load-bearing: a flex child defaults to `min-width: auto`, so
          without it the title refuses to shrink below its own text and pushes the
          free-screens chip off a 375px screen instead of truncating. The same
          min-content trap that made the ticker page scroll (5A-116), one level up. */}
      <div className="min-w-0 flex-1">
        {/* ⚠️ An <h1>, not a <div> — audit 5A-114. Browse, Run, Results and Stock Detail
            had NO heading of any level: every visible "heading" on them was a styled div,
            so a screen-reader user got one flat run of text with no way to navigate the
            page by structure. This element is already the page title, visibly and
            semantically; it just was not marked as one.

            Fixed HERE rather than on four pages because this header renders the title for
            every signed-in route, so the pages cannot drift apart again (11c). `/account`
            and `/request` had their own `sr-only` h1 and have had it removed — the page
            title now comes from one place, and no page ends up with two h1s.

            ⚠️ Invisible to the a11y guard by construction: `app-a11y.spec.ts` runs axe
            with `wcag2a/2aa/21a/21aa`, and axe tags its heading rules `best-practice`, so
            the scan was green and had never had an opinion. The tag list is a claim about
            what the guard can see (14g).

            ⚠️ EXCEPT where the page names itself (`ownsHeading`), which today is Stock
            Detail and its not-found. Those pages already display something more specific
            than a route label — the company's name, or "Not in our coverage yet" — and a
            page's h1 should say WHICH page it is, not which kind. "Stock Detail" was the
            same six words on all 863 of them (owner, 2026-09-04). There the strip renders
            as a plain <div> so the page's own h1 is the only one; the classes are
            unchanged and Tailwind's preflight already gives an h1 `font-size: inherit`,
            `font-weight: inherit` and no margin, so the two tags paint identically.
            ⚠️ It also removes a duplicate nobody had measured: `NotInCoverage` carries
            its own h1, so an unknown ticker was serving TWO — a state the "exactly one"
            test above could not see, because no unknown ticker is in APP_PATHS. */}
        {/* Truncate rather than wrap: the strip is a fixed 58px tall. */}
        <Title
          className={`text-[15px] font-bold text-[var(--text-primary)] tracking-[-0.3px] truncate${stockDetail ? ' max-[767.98px]:hidden' : ''}`}
        >
          {title}
        </Title>
        {/* Phone, Stock page: once the reader scrolls past the price, the page puts the
            ticker and price here (components/stocks/StockTabs.tsx) — the app pattern for
            a page with a large title. Empty until then. */}
        {stockDetail && <div id="header-stock-slot" className="min-[768px]:hidden min-w-0" />}
      </div>

      <div className="flex items-center gap-[10px] flex-shrink-0">
        {/* A "Last run" pill sat here, and nothing ever passed it a value (simplify plan:
            removed). */}
        {freeLeft != null && (
          <span
            data-free-chip
            className="min-[768px]:hidden whitespace-nowrap rounded-full border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-[10px] py-[4px] font-[family-name:var(--font-mono)] text-[10px] font-semibold uppercase tracking-[0.5px] text-[var(--brand-mid)]"
          >
            {freeLeft} free screen{freeLeft === 1 ? '' : 's'}
          </span>
        )}
        {/* A page's own actions on a phone (the Stock page's ⋯), placed by that page. */}
        <div id="header-page-actions" className="contents" />
        {/* Account and Sign out lived in an email menu here. Account is a tab now and
            Sign out is on the Account page (simplify plan, Stage 1). */}
      </div>
    </header>
  );
}
