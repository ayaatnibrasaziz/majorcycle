import Link from 'next/link';

import { RequestThisTicker } from '@/components/stocks/RequestThisTicker';

/**
 * "Not in our coverage yet" — the friendly refusal for a ticker we don't hold.
 *
 * ⚠️ **Lives here, not in a `not-found.tsx`, because TWO route segments need it.**
 * The existence check runs in `stocks/[market]/[ticker]/layout.tsx` so it can set a
 * real 404 before anything streams (audit F-011) — and a `notFound()` thrown by a
 * *layout* is caught by the boundary ABOVE that segment, not by its own. So
 * `[market]/not-found.tsx` is the one that fires in practice, while
 * `[ticker]/not-found.tsx` remains as the backstop for the page's own calls.
 *
 * Both are one-line re-exports of this file. Copying the markup into the second
 * one is the CLAUDE.md 11c trap — two copies of a claim, and the one nobody is
 * looking at drifts. The first version of this fix did exactly that and the e2e
 * suite caught it: the statuses went green while the reader silently started
 * getting the generic 404 instead of the Request button.
 */

export default function NotInCoverage() {
  return (
    // The tour reads this to tell "not one of ours" from "still loading" (components/tour/useStage).
    <div className="flex items-center justify-center py-16" data-stock-missing>
      <div className="text-center max-w-sm">
        <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-[var(--bg-stripe)] border border-[var(--border)] flex items-center justify-center">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="var(--text-muted)"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35M11 8v3M11 14h.01" />
          </svg>
        </div>
        <h1 className="text-[15px] font-bold text-[var(--text-primary)] mb-1.5">
          Not in our coverage yet
        </h1>
        <p className="text-[12px] text-[var(--text-muted)] mb-5 leading-relaxed">
          We don&apos;t cover this ticker yet. Request it and we&apos;ll fetch it in
          our next daily update (within ~24&nbsp;hours) — then it appears across
          MajorCycle.
        </p>
        <div className="flex items-center gap-2 justify-center">
          <RequestThisTicker className="inline-flex items-center gap-1.5 bg-gradient-to-br from-[var(--brand-mid)] to-[var(--brand-deep)] text-white text-[12px] font-semibold px-4 py-2 rounded-[var(--radius-sm)] shadow-[0_2px_8px_rgba(30,92,179,.25)] hover:-translate-y-px hover:shadow-[0_4px_14px_rgba(30,92,179,.35)] transition-all" />
          <Link
            href="/stocks"
            className="inline-flex items-center gap-1.5 bg-white border border-[var(--border-strong)] text-[var(--text-secondary)] text-[12px] font-semibold px-4 py-2 rounded-[var(--radius-sm)] hover:bg-[var(--bg-hover)] hover:text-[var(--brand-mid)] hover:border-[var(--brand-bright)] transition-all"
          >
            Browse stocks
          </Link>
        </div>
      </div>
    </div>
  );
}
