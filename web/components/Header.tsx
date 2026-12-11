'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

/**
 * Title only (simplify plan, Stage 1): the subtitles repeated their titles. Titles
 * follow the three tabs, so the page a reader is on and the tab lit beneath it say the
 * same word.
 */
const PAGE_TITLES: Record<string, { title: string }> = {
  '/results': { title: 'Results' },
  '/run': { title: 'Screener' },
  '/request': { title: 'Request a Ticker' },
  '/stocks': { title: 'Stocks' },
  '/account': { title: 'Account' },
};

/** A page that sits inside another tab, and the way back to it. */
const PARENTS: Record<string, { href: string; label: string }> = {
  '/results': { href: '/run', label: 'Screener' },
};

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
  const parent = PARENTS[pathname] ?? null;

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
      {parent ? (
        <Link
          href={parent.href}
          data-header-back
          className="header-back flex-shrink-0"
        >
          <ChevronLeft className="h-[18px] w-[18px]" aria-hidden="true" />
          <span className="max-[767.98px]:sr-only">{parent.label}</span>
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
        <Title className="text-[15px] font-bold text-[var(--text-primary)] tracking-[-0.3px] truncate">
          {title}
        </Title>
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
        {/* Account and Sign out lived in an email menu here. Account is a tab now and
            Sign out is on the Account page (simplify plan, Stage 1). */}
      </div>
    </header>
  );
}
