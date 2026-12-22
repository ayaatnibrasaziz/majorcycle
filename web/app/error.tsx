'use client';

import { reportBrowserError } from '@/lib/sentryLater';
import { useEffect } from 'react';

import { Button } from '@/components/ui/button';

interface ErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({ error, reset }: ErrorProps) {
  useEffect(() => {
    // ⚠️ Both, always. An error boundary RENDERS correctly while telling us nothing:
    // the reader gets a tidy apology, and the only trace is a `console.error` in a
    // browser nobody is watching. The console line stays because it is the one
    // instrument that works with the SDK off, behind an ad blocker, and locally.
    console.error(error);
    reportBrowserError(error);
  }, [error]);

  // The same card as Page not found (simplify plan, Stage 7 — owner-approved
  // 10 Dec): the two error pages match. Standalone chrome for the same reason —
  // this root boundary also catches errors inside the signed-in app, where a public
  // header would be nonsense.
  return (
    <div className="min-h-screen bg-[var(--bg-page)] flex items-center justify-center p-6">
      <div className="w-full max-w-[var(--measure-narrow)] bg-[var(--bg-surface)] border border-[var(--border)] rounded-[var(--radius)] shadow-[var(--shadow-lift)] px-7 py-10 sm:px-9 text-center">
        <div className="w-12 h-12 mx-auto mb-5 rounded-full bg-[var(--status-danger-tint)] border border-[var(--status-danger-tint-strong)] flex items-center justify-center">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--status-danger)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </div>
        <h1 className="text-[22px] font-bold text-[var(--text-primary)] tracking-[-0.4px] leading-[1.2]">
          Something went wrong
        </h1>
        {/* --text-secondary, not --text-muted (2.9:1 here): this is the only
            sentence saying what happened. */}
        <p className="mt-2 mb-7 text-[13px] text-[var(--text-secondary)] leading-relaxed">
          An unexpected error occurred. Please try again — if it persists,{' '}
          <a href="/contact" className="font-semibold text-[var(--brand-mid)] underline underline-offset-2 hover:text-[var(--brand-deep)]">
            contact support
          </a>
          .
        </p>
        <Button type="button" variant="primary" size="lg" className="w-full" onClick={reset}>
          Try again
        </Button>
      </div>
    </div>
  );
}
