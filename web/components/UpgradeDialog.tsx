'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Lock, Loader2 } from 'lucide-react';

import { track } from '@/lib/analytics';

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { StartTrialModal } from '@/components/account/StartTrialModal';
import { SupportDialog } from '@/components/SupportDialog';
import { PREMIUM_UNLOCKS } from '@/lib/pricing';
import { DENIAL_COPY, DISPUTE_ENDED_COPY } from '@/lib/denialCopy';
import { RATING_SUMMARY } from '@/lib/ratingDefinition';
import { exampleFor } from '@/lib/upgradeExample';
import { UpgradeExample } from '@/components/UpgradeExample';
import { FeatureTick } from '@/components/FeatureTick';
import { useScreenableStock } from '@/components/stocks/ScreenableStock';
import { freeScreenOfferCopy, freeScreensToOffer, rememberOfferChoice } from '@/lib/freeScreenOffer';
import {
  billingContextGeneration,
  loadBillingContext,
  type BillingContext,
} from '@/lib/billingContextClient';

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

// The shared, per-page request for the reader's billing state, and why it is
// re-asked after a free screen starts, live in lib/billingContextClient.ts.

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
  // Which answer generation `ctx` came from (lib/billingContextClient.ts). A window
  // opened after a free screen was taken in this tab re-asks before offering one.
  const [ctxGen, setCtxGen] = useState<number | null>(null);
  const stale = open && ctxGen !== null && ctxGen !== billingContextGeneration();
  // The stock this page is about, when a free "All stocks" screen would include it.
  const symbol = useScreenableStock();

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
    const gen = billingContextGeneration();
    loadBillingContext().then((d) => {
      if (cancelled) return;
      if (d) {
        setCtx(d);
        setFailed(false);
      }
      // /account resolves the same facts server-side and stays inside the app, so it
      // is the safe destination. A failed fetch must never become a wrong offer.
      else setFailed(true);
      setCtxGen(gen);
    });
    return () => {
      cancelled = true;
    };
    // Re-run when the held answer goes stale (a free screen was taken in this tab).
  }, [stale]);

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
  // A stale answer counts as loading: it may offer a screen that is already used.
  const loading = (ctx === null && !failed) || stale;

  // "Try it free first" (owner, 2026-12-06; lib/freeScreenOffer.ts): how many free
  // screens to offer ahead of the card-required trial. 0 = the window as before.
  const offer = ctx && !loading && !blocked ? freeScreensToOffer(ctx) : 0;
  const offerCopy = offer > 0 ? freeScreenOfferCopy(offer, symbol) : null;

  // Counted once per opening, once the offer is actually on screen.
  const offerCounted = useRef(false);
  useEffect(() => {
    if (!open) {
      offerCounted.current = false;
      return;
    }
    if (offer > 0 && !offerCounted.current) {
      offerCounted.current = true;
      track('free_screen', { step: 'offered', place: 'lock', feature, free_left: offer });
    }
  }, [open, offer, feature]);

  // A real worked example of what this lock opens (owner-approved, 2026-12-04).
  const example = exampleFor(feature);

  function handleContinue() {
    onOpenChange(false);
    setTrialOpen(true);
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        {/* One shell for every window that sells or explains (2026-12-04, owner-approved
            consistency pass): the same width, phone margin, tinted header and footer as the
            trial window this one opens, and the Methodology window. The body scrolls; the
            header and the button row never do. */}
        <DialogContent className="w-[calc(100%-2rem)] max-w-[480px] p-0 gap-0 max-h-[85vh] overflow-hidden flex flex-col">
          <div className="flex flex-col gap-0.5 px-4 sm:px-6 py-[18px] border-b border-[var(--border)] bg-gradient-to-br from-[#FAFBFC] to-[#F4F7FB]">
            <DialogTitle className="flex items-center gap-2.5 text-[16px]">
              <Lock
                className="w-[18px] h-[18px] text-[var(--brand-mid)] flex-shrink-0"
                strokeWidth={2}
                aria-hidden="true"
              />
              {ended ? DISPUTE_ENDED_COPY.title : blocked ? 'Your account is on hold' : copy.title}
            </DialogTitle>
            <DialogDescription className="pl-[28px]">
              {loading
                ? 'Checking your plan…'
                : ended
                  ? 'A payment on this account was disputed with the bank, so the paid analysis is switched off on this account.'
                  : blocked
                    ? 'A payment on this account was disputed with the bank, so access is on hold while that’s resolved.'
                    : copy.what}
            </DialogDescription>
          </div>

          {loading ? (
            <div className="flex flex-1 items-center justify-center px-4 sm:px-6 py-5" aria-live="polite">
              <Loader2
                className="h-4 w-4 animate-spin text-[var(--text-muted)]"
                aria-hidden
              />
            </div>
          ) : blocked ? (
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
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
            <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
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
              {offerCopy && (
                <div
                  data-testid="free-screen-offer"
                  className="mb-4 rounded-[var(--radius-sm)] border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--brand-deep)]"
                >
                  <p>
                    <strong>{offerCopy.title}.</strong> {offerCopy.body}
                  </p>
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
                    className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[var(--text-secondary)]"
                  >
                    <FeatureTick />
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

          {/* Outside the scrolling body, so the one button that matters stays in reach
              on a phone however tall the example makes the window. */}
          <DialogFooter className="flex-col items-stretch gap-2 bg-[var(--bg-surface)] sm:flex-row sm:items-center sm:justify-end">
            {offer === 0 && (
              <Button variant="ghost" onClick={() => onOpenChange(false)}>
                Not now
              </Button>
            )}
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
            ) : offer > 0 ? (
              // The free screen first. On a phone it takes the full row and the other two
              // share the row beneath it (three stacked rows pushed the example's "not
              // financial advice" line below the fold at 320px); from `sm` the wrapper
              // dissolves and all three sit in one row with the main action on the right.
              <>
                <div className="order-2 flex gap-2 sm:order-none sm:contents">
                  <Button variant="ghost" className="flex-1 sm:flex-none" onClick={() => onOpenChange(false)}>
                    Not now
                  </Button>
                  <Button variant="outline" className="flex-1 sm:flex-none" onClick={handleContinue}>
                    {reason === 'canceled' ? 'Resubscribe' : ctx.trialUsed ? 'Subscribe' : 'Start free trial'}
                  </Button>
                </div>
                <Button asChild variant="primary" className="order-1 sm:order-none">
                  <Link
                    href="/run"
                    onClick={() => {
                      track('free_screen', { step: 'chosen', place: 'lock', feature, free_left: offer });
                      rememberOfferChoice('lock');
                      onOpenChange(false);
                    }}
                  >
                    Run a free screen
                  </Link>
                </Button>
              </>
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
          freeRunsLeft={freeScreensToOffer(ctx)}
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
