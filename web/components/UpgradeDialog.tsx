'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Lock, Check, Loader2 } from 'lucide-react';

import { track } from '@/lib/analytics';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StartTrialModal } from '@/components/account/StartTrialModal';
import { SupportDialog } from '@/components/SupportDialog';
import type { BillingCurrency } from '@/lib/stripe';
import { PREMIUM_UNLOCKS } from '@/lib/pricing';
import { DENIAL_COPY, DISPUTE_ENDED_COPY } from '@/lib/denialCopy';
import type { AccessDenialReason } from '@/lib/entitlement';
import { RATING_SUMMARY } from '@/lib/ratingDefinition';
import { exampleFor } from '@/lib/upgradeExample';
import { UpgradeExample } from '@/components/UpgradeExample';

/**
 * The one place a locked feature explains itself (F3 Step 10, owner-requested).
 *
 * Every lock used to navigate straight to /pricing, which threw away whatever the
 * reader was looking at — they had to find their stock again to see what they'd
 * bought. This is the same dialog treatment as the Methodology modal (the shared
 * overlay already supplies the blurred backdrop), so the page stays put behind it
 * and Escape returns them exactly where they were.
 *
 * Continuing hands off to StartTrialModal — the same in-app checkout entry the
 * Account page uses — rather than bouncing to /pricing. That modal and
 * /api/checkout between them already carry every subscription edge case (no second
 * free trial for a tombstoned email, 409 for someone who already has a plan), so
 * reusing them is what keeps those rules in ONE place.
 */

/** What each locked surface actually IS, in the reader's terms. */
const FEATURES: Record<string, { title: string; what: string }> = {
  'Overall Rating': {
    title: 'Overall Rating',
    what:
      // The ONE definition (lib/ratingDefinition.ts). This used to call the third part
      // "the historical payoff from buying at this point" — buy-framed, and worded
      // unlike every other surface (beta review F-6).
      `${RATING_SUMMARY} It maps to one of five labels, from High Conviction to Bearish.`,
  },
  'Health Score': {
    title: 'Health Score',
    what:
      'A 0–100 read on how strong the underlying business is — profitability, balance-sheet safety, growth, cash generation and shareholder returns, scored together. 80+ is very healthy; below 60 signals elevated risk.',
  },
  'The Verdict': {
    title: 'The Verdict',
    what:
      'The whole picture in one card: where this stock sits in its Major Cycle right now, its rating and valuation zone, the reasoning behind them, and the price levels that would change the conclusion.',
  },
  Scorecard: {
    title: 'Scorecard',
    what:
      'The five pillars behind the Health Score broken out individually — profitability, balance sheet, growth, cash flow and shareholder returns — so you can see which part of the business is carrying the score and which is dragging it.',
  },
  'The downloadable report': {
    title: 'The downloadable report',
    what:
      'A single self-contained file with this stock’s full analysis — charts, scores, verdict and history — that opens in any browser with no internet connection. Yours to keep, annotate or share.',
  },
  'Run Analysis': {
    title: 'Run Analysis',
    what:
      'The screener. Point it at a ready-made basket, your own list or the whole universe, and it runs the Major Cycle analysis across every ticker at once instead of one stock at a time.',
  },
  Results: {
    title: 'Results',
    what:
      'The ranked output of a screener run — every stock you analysed sorted by rating, with filters, the opportunity map and CSV export, so you can narrow hundreds of names down to a short list.',
  },
};

// Shared with StartTrialModal via lib/pricing — see PREMIUM_UNLOCKS for why the
// two must not keep private copies.
const UNLOCKS = PREMIUM_UNLOCKS;

/**
 * One in-flight request per page, shared by every lock on it.
 *
 * A Stock Detail page mounts several UpgradeDialogs (both KPI tiles, the Verdict, the
 * radar, the subnav). Fetching per instance would fire the same request five times;
 * fetching per OPEN meant the answer arrived after the dialog was already on screen,
 * so the reader saw the upsell for a beat before it became "your account is on hold" —
 * the wrong content, not just a slow one. Resolving at mount means the answer is
 * almost always ready before the first click. The dialog only mounts where a lock is
 * rendered, i.e. for a viewer we already know is unentitled, so this adds one small
 * private request to pages that were going to ask anyway.
 */
let sharedContext: Promise<BillingContext | null> | null = null;

function loadBillingContext(): Promise<BillingContext | null> {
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

interface BillingContext {
  currency: BillingCurrency;
  trialUsed: boolean;
  hasSubscription: boolean;
  /** Dispute lock. Outranks everything else — see the `blocked` branch below. */
  billingBlocked: boolean;
  /** The dispute has ended the plan (lost), so nothing is "on hold" any more. */
  disputeEnded?: boolean;
  /** Why this reader is locked (lib/entitlement.ts), so the window can say so. */
  reason: AccessDenialReason | null;
  /** Prefill the support dialog so a locked reader doesn't retype what we hold. */
  email: string | null;
  displayName: string | null;
}

export function UpgradeDialog({
  open,
  onOpenChange,
  feature,
  source = 'lock',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Key into FEATURES — what the reader just clicked. */
  feature: string;
  /** What opened it, for Analytics: a lock ('lock') or the Browse card ('start_here'). */
  source?: 'lock' | 'start_here';
}) {
  const [ctx, setCtx] = useState<BillingContext | null>(null);
  const [failed, setFailed] = useState(false);
  const [trialOpen, setTrialOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);

  // Which locked feature a reader reached for — the paywall's own funnel step.
  // `example` says which worked example the window showed (2026-12-04), `source` whether
  // a lock or the Browse "start here" card opened it.
  //
  // ONCE per opening: a dialog that MOUNTS already open (the Browse card mounts it on
  // demand) runs this effect twice in development (React's strict mode), and that would
  // count one look as two. The ref survives that re-run and resets when it closes.
  const counted = useRef(false);
  useEffect(() => {
    if (!open) {
      counted.current = false;
      return;
    }
    if (!counted.current) {
      counted.current = true;
      track('view_paywall', {
        feature,
        location: 'dialog',
        source,
        example: exampleFor(feature) ?? 'none',
      });
    }
  }, [open, feature, source]);

  // Loaded when the dialog opens, so the CTA is already correct by the time they
  // reach for it. Fetched once per mount; billing state can't change underneath a
  // reader mid-dialog.
  //
  // `failed` is tracked SEPARATELY from `ctx === null` on purpose. Both used to mean
  // "no context", so the in-flight moment rendered the same live /pricing link as a
  // hard failure — a reader quick enough to click during that flash was thrown out to
  // the public pricing page, losing the stock they were reading and the whole point of
  // an in-place dialog. Loading is now inert; only a real failure offers a way out.
  useEffect(() => {
    let cancelled = false;
    loadBillingContext().then((d) => {
      if (cancelled) return;
      if (d) setCtx(d);
      // /account resolves the same facts server-side and stays inside the app, so it
      // is the safe destination. A failed fetch must never become a wrong offer.
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const copy = FEATURES[feature] ?? {
    title: feature,
    what: 'This is part of the MajorCycle analysis, included with a subscription.',
  };

  // A disputed account is locked for a reason that has nothing to do with buying
  // anything, so the whole dialog changes: no feature pitch, no plan list, no CTA to
  // subscribe. /api/checkout 403s this account, so an upsell here would be an offer we
  // refuse at the till — and the reader would be left guessing why a paid-up plan
  // stopped working. Say it plainly and point at the one action that helps.
  const blocked = ctx?.billingBlocked === true;
  const ended = blocked && ctx?.disputeEnded === true;

  // ⚠️ Why THIS reader is locked (beta review D-4, owner-approved design 2026-10-03).
  // Until then a former subscriber, or a customer whose card had failed, got the
  // stranger's pitch — "Start free trial" — with no word about what had happened. The
  // sentences are the Run / Results lock pages' own (lib/denialCopy.ts).
  const reason = !blocked ? (ctx?.reason ?? null) : null;
  const denial = reason ? DENIAL_COPY[reason] : null;
  const listTitle =
    reason === 'canceled'
      ? 'Resubscribing brings back'
      : reason === 'payment_failed'
        ? 'Updating your card brings back'
        : 'A subscription also includes';

  // Belt and braces alongside the mount-time fetch: if the answer somehow hasn't
  // arrived by the time the dialog opens, show nothing that presumes an answer. The
  // upsell body is a claim about this reader ("you could subscribe") and it is the
  // wrong claim for a disputed account, so it must not be the placeholder.
  const loading = ctx === null && !failed;

  // A real worked example of what this lock opens (owner-approved, 2026-12-04).
  const example = exampleFor(feature);

  function handleContinue() {
    onOpenChange(false);
    setTrialOpen(true);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <div className="mb-1 flex items-center gap-2.5">
              <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-[var(--brand-light)]">
                <Lock
                  className="h-[13px] w-[13px] text-[var(--brand-mid)]"
                  strokeWidth={2.2}
                />
              </span>
              <DialogTitle>
                {ended ? DISPUTE_ENDED_COPY.title : blocked ? 'Your account is on hold' : copy.title}
              </DialogTitle>
            </div>
            <DialogDescription>
              {loading
                ? 'Checking your plan…'
                : ended
                  ? 'A payment on this account was disputed with the bank, so the paid analysis is switched off on this account.'
                  : blocked
                    ? 'A payment on this account was disputed with the bank, so access is on hold while that’s resolved.'
                    : copy.what}
            </DialogDescription>
          </DialogHeader>

          {loading ? (
            <div className="flex items-center justify-center p-5" aria-live="polite">
              <Loader2
                className="h-4 w-4 animate-spin text-[var(--text-muted)]"
                aria-hidden
              />
            </div>
          ) : blocked ? (
            <div className="p-5">
              <p className="text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                {ended
                  ? `${copy.title} is part of the paid analysis. If you’d like to talk about it, contact us and we’ll sort it out with you.`
                  : `${copy.title} is part of the paid analysis, and it comes back as soon as the dispute is settled. If you think this is a mistake, contact us and we’ll sort it out with you.`}
              </p>
              <p className="mt-4 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                Browsing, price charts and company financials stay free in the meantime.
                Information only — not financial advice.
              </p>
            </div>
          ) : (
            <div className="p-5">
              {denial && (
                <div
                  className={`mb-4 rounded-[var(--radius-sm)] border px-3 py-2.5 text-[12.5px] leading-relaxed ${
                    reason === 'payment_failed'
                      ? 'border-[var(--status-danger-tint-strong)] bg-[var(--status-danger-tint)] text-[var(--status-danger-ink)]'
                      : 'border-[var(--brand-light-border)] bg-[var(--brand-light)] text-[var(--brand-deep)]'
                  }`}
                >
                  <strong>{denial.title}.</strong> {denial.body}
                </div>
              )}
              {example && <UpgradeExample kind={example} />}
              <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.6px] text-[var(--text-muted)]">
                {listTitle}
              </p>
              <ul className="flex flex-col gap-2.5">
                {UNLOCKS.map((line) => (
                  <li
                    key={line}
                    className="flex items-start gap-2.5 text-[12.5px] leading-snug text-[var(--text-secondary)]"
                  >
                    {/* ⚠️ Was `--c-tier-2`, our CONSTRUCTIVE rating green, on a tick in a list of
                        what a subscription unlocks. A tick is a confirmation, not a verdict on a
                        stock. `--status-success` holds the identical value today, so nothing moves
                        on screen — the point is that a rating retuned for a rating reason no longer
                        repaints the paywall. */}
                    <span className="mt-[2px] flex h-[15px] w-[15px] flex-shrink-0 items-center justify-center rounded-full bg-[var(--status-success)]">
                      <Check className="h-[10px] w-[10px] text-white" strokeWidth={3.5} />
                    </span>
                    {line}
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-[11.5px] leading-relaxed text-[var(--text-muted)]">
                The market data on this page stays free. Information only — not financial
                advice.
              </p>
            </div>
          )}

          {/* Sticky: the example makes this window taller than a small phone, and the
              one button that matters must stay in reach without scrolling for it. */}
          <DialogFooter className="sticky bottom-0 z-10 flex-col items-stretch gap-2 bg-[var(--bg-surface)] sm:flex-row sm:items-center sm:justify-end">
            <Button variant="ghost" onClick={() => onOpenChange(false)}>
              Not now
            </Button>
            {blocked ? (
              // No plan CTA: checkout refuses this account, so support is the only
              // action that can actually change anything. Handed to a dialog rather
              // than /contact so a reader who is already confused about losing access
              // doesn't also lose the page they were on.
              <Button
                variant="primary"
                onClick={() => {
                  onOpenChange(false);
                  setSupportOpen(true);
                }}
              >
                Contact support
              </Button>
            ) : ctx === null ? (
              failed ? (
                // Only a genuine failure routes away from the dialog — and it routes
                // to /account, not the public shop window, so a signed-in reader is
                // never dropped onto a page that reads as signed-out.
                <Button asChild variant="primary">
                  <Link href="/account">Go to your account</Link>
                </Button>
              ) : (
                // In flight: inert, so the offer can never be the wrong one and can
                // never be clicked before we know which offer is right.
                <Button variant="primary" disabled aria-live="polite">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  Checking your plan…
                </Button>
              )
            ) : reason === 'payment_failed' ? (
              // Stripe's billing page, where the card is changed — the same plain form
              // POST as the Account page and the payment banner. Checkout would refuse
              // this account: it already has a plan.
              <form action="/api/portal" method="post">
                <Button type="submit" variant="primary" className="w-full">
                  Update card
                </Button>
              </form>
            ) : reason === 'setup_incomplete' || reason === 'subscription_paused' ? (
              // Both sentences send the reader to the Account page, so the button does.
              <Button asChild variant="primary">
                <Link href="/account">Go to your account</Link>
              </Button>
            ) : ctx.hasSubscription ? (
              <Button asChild variant="primary">
                <Link href="/account">Manage your plan</Link>
              </Button>
            ) : (
              <Button variant="primary" onClick={handleContinue}>
                {reason === 'canceled' ? 'Resubscribe' : ctx.trialUsed ? 'Subscribe' : 'Start free trial'}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Same in-app checkout entry as the Account page — one implementation of the
          trial rules, including "this email already used its free week". */}
      {ctx && !ctx.hasSubscription && !blocked && (
        <StartTrialModal
          open={trialOpen}
          onOpenChange={setTrialOpen}
          currency={ctx.currency}
          trialUsed={ctx.trialUsed}
        />
      )}

      {/* Support, in place — the only route out of a dispute hold. */}
      <SupportDialog
        open={supportOpen}
        onOpenChange={setSupportOpen}
        defaultName={ctx?.displayName ?? ''}
        defaultEmail={ctx?.email ?? ''}
        description={ended ? DISPUTE_ENDED_COPY.support : 'Your account is on hold because a payment was disputed. Tell us what happened and we’ll sort it out with you by email.'}
      />
    </>
  );
}
