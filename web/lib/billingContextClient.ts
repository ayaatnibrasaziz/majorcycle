import type { BillingCurrency } from '@/lib/stripe';
import type { AccessDenialReason } from '@/lib/entitlement';

/** What /api/billing-context answers (see that route). */
export interface BillingContext {
  currency: BillingCurrency;
  /** The country billing uses for them, which decides the wallets lib/checkoutFeedback.ts names. */
  country?: string | null;
  trialUsed: boolean;
  hasSubscription: boolean;
  /** Dispute lock. Outranks everything else. */
  billingBlocked: boolean;
  /** The dispute has ended the plan (lost), so nothing is "on hold" any more. */
  disputeEnded?: boolean;
  /** Why this reader is locked (lib/entitlement.ts), so the window can say so. */
  reason: AccessDenialReason | null;
  /** Free screens left (0 when none, unknown, or not applicable) — lib/freeScreenOffer.ts. */
  freeRunsLeft?: number;
  /** The plan's own status, and the date it stops on its own (a trial, or a cancelled plan). */
  status?: string | null;
  endsAt?: string | null;
  /** Prefill the support dialog so a locked reader doesn't retype what we hold. */
  email: string | null;
  displayName: string | null;
}

/**
 * One in-flight request per page, shared by every lock on it.
 *
 * A Stock Detail page mounts several UpgradeDialogs (both KPI tiles, the Verdict, the
 * radar, the subnav). Fetching per instance would fire the same request five times;
 * fetching per OPEN meant the answer arrived after the dialog was already on screen,
 * so the reader saw the upsell for a beat before it became "your account is on hold" —
 * the wrong content, not just a slow one. Resolving at mount means the answer is
 * almost always ready before the first click.
 *
 * ⚠️ The answer is no longer fixed for a whole visit (2026-12-06): it carries the free
 * screens left, and starting a free screen changes that WITHOUT a page load. So the
 * screener calls `invalidateBillingContext()` when it takes a free run, which bumps the
 * GENERATION; a window opened after that re-asks before it offers anything, rather
 * than offer a screen the reader has already used.
 */
let sharedContext: Promise<BillingContext | null> | null = null;
let generation = 0;

export function loadBillingContext(): Promise<BillingContext | null> {
  sharedContext ??= fetch('/api/billing-context')
    .then((r) => (r.ok ? (r.json() as Promise<BillingContext>) : null))
    .catch(() => null)
    .then((v) => {
      // Don't cache a failure — the next lock should get a fresh attempt rather than
      // inheriting a dead promise and showing the fallback forever.
      if (v === null) sharedContext = null;
      return v;
    });
  return sharedContext;
}

export function billingContextGeneration(): number {
  return generation;
}

/** The free-screen count (or plan) changed in this tab: the next window must re-ask. */
export function invalidateBillingContext(): void {
  sharedContext = null;
  generation += 1;
}
