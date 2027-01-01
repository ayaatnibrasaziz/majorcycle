'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

import { CheckoutQuestionHost } from '@/components/account/CheckoutQuestionHost';
import { BottomTabBar } from '@/components/AppNav';
import { Header } from '@/components/Header';
import { PaymentBanner } from '@/components/PaymentBanner';
import { Sidebar } from '@/components/Sidebar';
import { TourHost, type TourSeed } from '@/components/tour/TourHost';
import { AnalysisProvider } from '@/lib/analysis';
import { planStateSlug, setAnalyticsUser } from '@/lib/analytics';
import { planStatus } from '@/lib/planStatus';
import type { PaymentBanner as PaymentBannerState } from '@/lib/entitlement';

/**
 * The signed-in chrome — rail, header, page — as ONE component.
 *
 * ── Simplify plan, Stage 1 (2026-12) ────────────────────────────────────────
 * Four destinations — Screener, Stocks, Watchlist, Account. From 768px they are the rail; below it
 * they are a tab bar at the bottom of the screen, as a phone app keeps them. Both read
 * ONE list (`components/AppNav.tsx`). The drawer the phone used to open is gone: three
 * tabs fit a phone's width, so there is nothing left to hide behind a menu button.
 *
 * It also removes a duplicate that was already here: `app/(app)/layout.tsx` wrote the
 * `<main>` element, its offsets and the disclaimer strip **twice**, once in the
 * dev-bypass branch and once in the real one. Adding a breakpoint to each would have
 * made that two places to get the same number right.
 *
 * ⚠️ **`<main>` lives here**, so the page's left offset sits beside the header's and
 * the rail's rather than a file away. All three move together or the layout tears.
 */
export function AppShell({
  userId = null,
  email,
  displayName = null,
  subscriptionStatus,
  entitled = false,
  billingBlocked = false,
  cancelAtPeriodEnd = false,
  freeLeft = null,
  payment = null,
  tour = null,
  children,
}: {
  /** The onboarding tour: where this reader is in it and which version they get. */
  tour?: TourSeed | null;
  /** Free screens left (lib/freeRuns.ts), or null with a plan: the count the rail and the
   *  phone header chip show, and an analytics dimension. */
  freeLeft?: number | null;
  /** Scopes the screener results this browser keeps (lib/analysis.tsx). */
  userId?: string | null;
  email?: string | null;
  /** Prefills the support form the dispute banner opens. */
  displayName?: string | null;
  subscriptionStatus?: string | null;
  entitled?: boolean;
  billingBlocked?: boolean;
  cancelAtPeriodEnd?: boolean;
  /** A failed payment to warn about — `paymentBanner()` in lib/entitlement.ts. */
  payment?: PaymentBannerState | null;
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  // Every event from a signed-in page can be split by plan state and free screens left
  // (lib/analytics.ts, `AnalyticsUser`). The SAME label the sidebar shows (planStatus).
  const planLabel = planStatus({ status: subscriptionStatus ?? null, billingBlocked, entitled, cancelAtPeriodEnd }).label;
  useEffect(() => {
    setAnalyticsUser({
      plan_state: planStateSlug(planLabel),
      free_screens_left: freeLeft == null ? 'n/a' : String(freeLeft),
    });
  }, [planLabel, freeLeft]);

  return (
    <div className="min-h-screen bg-[var(--bg-page)]">
      <Sidebar
        subscriptionStatus={subscriptionStatus}
        entitled={entitled}
        billingBlocked={billingBlocked}
        cancelAtPeriodEnd={cancelAtPeriodEnd}
        freeLeft={freeLeft}
      />
      <Header freeLeft={freeLeft} />

      <main
        /* The page's offset, the header's and the rail's are ONE decision written three
           times — Tailwind's scanner cannot read a constant, so they stay three
           literals and `app-responsive.spec.ts` sweeps every width to prove they still
           agree. `min-[768px]:` rather than `md:` — same number, see lib/shell.ts. */
        /* ⚠️ `p-6` at EVERY width, and the first draft of this line narrowed it to
           `p-4` on a phone to buy 14px of content. That produced a 7px sideways scroll
           on the ticker page at every width from 320 to 760 — a constant, which is the
           tell that it is not a wide table. The Stock Detail sub-nav is
           `sticky … -mx-6 px-6`: it bleeds 21px each side to reach the edges of THIS
           element's padding, so it holds a second copy of the page gutter (11c-v), and
           narrowing the gutter here left it hanging 21 − 14 = 7px over each edge.
           Recorded rather than quietly refactored — the sub-nav is on a paid surface,
           and `p-6` costs nothing measurable: every route except the screener at 320px
           is clean with it. */
        /* ⚠️ The bottom padding below 768px is the tab bar's height plus the usual gutter,
           or the end of every page would sit under the bar. */
        className="min-[768px]:ml-[var(--sidebar-w)] mt-[var(--header-h)] p-6 pb-[calc(var(--tabbar-h)+env(safe-area-inset-bottom)+24px)] min-[768px]:pb-6 min-h-[calc(100vh-var(--header-h))]"
        id="main-content"
      >
        {/* Not on /account: its Subscription card already says the same thing, with the
            same button, so the page said every sentence twice (visual audit, 2026-10-07). */}
        {payment && pathname !== '/account' && (
          <PaymentBanner state={payment} email={email ?? ''} displayName={displayName ?? ''} />
        )}
        {/* Disclaimer strip — required on all authenticated pages (#4, #12). ONE short
            line in one place (simplify plan): every signed-in page carries it without
            having to remember to, and the copies inside cards could go. */}
        <div data-app-disclaimer className="mb-4 px-3 py-2 bg-[var(--bg-stripe)] border border-[var(--border)] rounded-[var(--radius-sm)] text-[11px] text-[var(--text-muted)]">
          Information only — not financial advice.
        </div>
        <AnalysisProvider ownerId={userId}>
          {children}
          {tour && userId && <TourHost seed={tour} freeLeft={freeLeft} />}
        </AnalysisProvider>
        {userId && <CheckoutQuestionHost />}
      </main>

      <BottomTabBar />
    </div>
  );
}
