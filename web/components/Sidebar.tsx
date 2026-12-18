'use client';

import { BrandLockup } from '@/components/BrandLockup';
import { RailNav } from '@/components/AppNav';
import { planStatus } from '@/lib/planStatus';

interface SidebarProps {
  subscriptionStatus?: string | null;
  entitled?: boolean;
  /** Dispute lock — outranks `subscriptionStatus` in the licence badge. */
  billingBlocked?: boolean;
  /** Set to stop at period end: the badge reads "Cancelling", as the Account page does. */
  cancelAtPeriodEnd?: boolean;
  /**
   * Free screens left, or null for a reader with a plan (lib/freeRuns.ts). On tablet and
   * desktop this badge is the ONE place the count shows; on a phone the header chip is
   * (simplify plan, Stage 1: "seen once, not twice").
   */
  freeLeft?: number | null;
}

/** "Free · 3 screens left" — the plan label, plus the count when there is one. */
export function licenceLine({
  subscriptionStatus,
  entitled = false,
  billingBlocked = false,
  cancelAtPeriodEnd = false,
  freeLeft = null,
}: SidebarProps): string {
  // The badge reads the SAME function as the Account page's pill (lib/planStatus.ts), so
  // the two cannot disagree about a state.
  const label = planStatus({ status: subscriptionStatus ?? null, billingBlocked, entitled, cancelAtPeriodEnd }).label;
  if (freeLeft == null) return label;
  return `${label} · ${freeLeft} screen${freeLeft === 1 ? '' : 's'} left`;
}

/**
 * The permanent rail — **768px and above only**. Below that the same three destinations
 * are the phone tab bar (`AppNav.tsx`), and the count moves into the header chip.
 *
 * ⚠️ `hidden min-[768px]:flex`. Same width as `md:`; `lib/shell.ts` says why this
 * codebase spells its breakpoints out.
 */
export function Sidebar(props: SidebarProps) {
  return (
    <aside
      className="hidden min-[768px]:flex fixed top-0 left-0 w-[var(--sidebar-w)] h-screen bg-[var(--bg-sidebar)] border-r border-[var(--border)] flex-col z-[100] shadow-[var(--shadow-sm)]"
      aria-label="Main navigation"
      data-shell-rail
    >
      {/* Logo — `BrandLockup`, the same component the public header renders. */}
      <div className="flex items-center gap-2 px-[18px] h-[var(--header-h)] border-b border-[var(--border)] flex-shrink-0">
        <BrandLockup />
      </div>

      <RailNav />

      <div className="px-2 py-3 border-t border-[var(--border)] flex-shrink-0">
        <div className="bg-gradient-to-br from-[var(--brand-light)] to-[#dbeafe] border border-[var(--brand-light-border)] rounded-[var(--radius-sm)] px-3 py-2 text-[10px]">
          <div className="text-[var(--text-muted)] font-medium tracking-[0.5px] uppercase">
            Licence Status
          </div>
          {/* Uppercased in CSS, so the source strings stay readable prose for screen
              readers. ⚠️ The label needs a role to exist at all — `aria-label` on a bare
              <div> is prohibited and silently ignored; `group` is the honest choice. */}
          <div
            className="font-[family-name:var(--font-mono)] text-[10px] text-[var(--brand-mid)] font-semibold mt-0.5 uppercase tracking-[0.5px]"
            role="group"
            aria-label="Subscription status"
          >
            {licenceLine(props)}
          </div>
        </div>
      </div>
    </aside>
  );
}
