'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Sparkles, AlertCircle, Loader2, CreditCard } from 'lucide-react';
import { FeatureTick } from '@/components/FeatureTick';

import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { track } from '@/lib/analytics';
import type { BillingCurrency } from '@/lib/stripe';
import { PriceFigure } from '@/components/PriceFigure';
import { rememberOfferChoice, screensPhrase } from '@/lib/freeScreenOffer';
import {
  PRICE_TABLE,
  CURRENCY_SYMBOL,
  CURRENCY_CODE_LABEL,
  PREMIUM_UNLOCKS,
  PH_CARD_TIP_BODY,
  PH_CARD_TIP_LEAD,
  annualPerMonth,
  annualSavingPercent,
  type PlanPrices,
} from '@/lib/pricing';

type PlanKey = keyof PlanPrices; // 'monthly' | 'annual'

/** Money with the currency's symbol; whole numbers stay whole, otherwise 2dp. */
function money(amount: number, currency: BillingCurrency): string {
  const n = amount % 1 === 0 ? String(amount) : amount.toFixed(2);
  return `${CURRENCY_SYMBOL[currency]}${n}`;
}

interface StartTrialModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currency: BillingCurrency;
  // True when this email already used its free trial (Step 7). Switches the modal to
  // an honest "subscribe, billed today, no free week" flow so there's no surprise charge.
  trialUsed?: boolean;
  /** The plan chosen on /pricing before signing up, carried through (beta review A-4). */
  initialPlan?: PlanKey;
  /**
   * Free screens to offer instead, for a reader not ready to add a card (owner,
   * 2026-12-06). Already filtered by `freeScreensToOffer` — 0 or absent shows nothing.
   */
  freeRunsLeft?: number;
}

/**
 * In-app "Start your 7-day free trial" modal, opened from the Account
 * Subscription card. Deliberately shares the Methodology modal's shell (gradient
 * header + icon, scrollable body, disclaimer footer — see MethodologyModal /
 * reference/original-design.html) so the trial entry looks native to the app
 * rather than a separate page jump. The plan chooser + checkout mirror the public
 * /pricing card, but only the signed-in path exists here: the button is shown
 * only to a signed-in user with no live plan, so it always POSTs /api/checkout
 * and hands off to Stripe hosted Checkout.
 */
export function StartTrialModal({
  open,
  onOpenChange,
  currency,
  trialUsed = false,
  initialPlan = 'monthly',
  freeRunsLeft = 0,
}: StartTrialModalProps) {
  const [plan, setPlan] = useState<PlanKey>(initialPlan);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const prices = PRICE_TABLE[currency];
  const isAnnual = plan === 'annual';
  const saving = annualSavingPercent(currency);

  // The last feature line depends on whether a free week applies.
  const features = [
    ...PREMIUM_UNLOCKS,
    trialUsed
      ? 'Cancel anytime — your plan runs to the end of the paid period'
      : 'Cancel anytime — no charge until day 7',
  ];

  async function startCheckout() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan }),
      });
      const data = (await res.json().catch(() => null)) as
        | { url?: string; error?: string }
        | null;
      if (!res.ok || !data?.url) {
        setError(data?.error ?? 'Something went wrong. Please try again.');
        setLoading(false);
        return;
      }
      // Google's recommended begin_checkout shape: currency, value, items.
      const value = isAnnual ? prices.annual : prices.monthly;
      track('begin_checkout', {
        plan,
        currency: currency.toUpperCase(),
        value,
        items: [{ item_id: `majorcycle_${plan}`, item_name: `MajorCycle ${plan}`, price: value, quantity: 1 }],
      });
      // Hand off to Stripe's hosted Checkout page.
      window.location.href = data.url;
    } catch {
      setError('Network error. Please check your connection and try again.');
      setLoading(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-[480px] p-0 gap-0 max-h-[85vh] overflow-hidden flex flex-col">
        {/* Header — mirrors the Methodology modal's gradient header. */}
        <div className="flex flex-col gap-0.5 px-4 sm:px-6 py-[18px] border-b border-[var(--border)] bg-gradient-to-br from-[#FAFBFC] to-[#F4F7FB]">
          <DialogTitle className="flex items-center gap-2.5 text-[16px]">
            <Sparkles
              className="w-[18px] h-[18px] text-[var(--brand-mid)] flex-shrink-0"
              strokeWidth={2}
              aria-hidden="true"
            />
            {trialUsed ? 'Subscribe to MajorCycle' : 'Start your 7-day free trial'}
          </DialogTitle>
          <DialogDescription className="pl-[28px]">
            {trialUsed
              ? 'Full access to MajorCycle. Your subscription starts today and is billed immediately — your free trial has already been used.'
              : 'Full access to MajorCycle for 7 days — your card is required upfront and isn’t charged until the trial ends.'}
          </DialogDescription>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          {/* Monthly / annual toggle — segmented control */}
          <div
            role="group"
            aria-label="Billing period"
            className="grid grid-cols-2 gap-1 rounded-[var(--radius-sm)] bg-[var(--bg-hover)] p-1"
          >
            <button
              type="button"
              aria-pressed={!isAnnual}
              onClick={() => setPlan('monthly')}
              className={`h-9 rounded-[calc(var(--radius-sm)-2px)] text-[12.5px] font-semibold transition-colors ${
                !isAnnual
                  ? 'bg-[var(--bg-surface)] text-[var(--brand-mid)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              aria-pressed={isAnnual}
              onClick={() => setPlan('annual')}
              className={`inline-flex h-9 items-center justify-center gap-1.5 rounded-[calc(var(--radius-sm)-2px)] text-[12.5px] font-semibold transition-colors ${
                isAnnual
                  ? 'bg-[var(--bg-surface)] text-[var(--brand-mid)] shadow-[var(--shadow-sm)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Annual
              <span className="inline-flex items-center rounded-full bg-[var(--brand-light)] px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.3px] text-[var(--brand-mid)]">
                Save {saving}%
              </span>
            </button>
          </div>

          {/* Price */}
          <div className="mt-6 flex items-baseline gap-1.5">
            <PriceFigure amount={isAnnual ? prices.annual : prices.monthly} currency={currency} />
            <span className="text-[13px] font-medium text-[var(--text-muted)]">
              {isAnnual ? '/year' : '/month'}
            </span>
            <span className="ml-1 text-[11px] font-semibold uppercase tracking-[0.4px] text-[var(--text-muted)]">
              {CURRENCY_CODE_LABEL[currency]}
            </span>
          </div>
          <p className="mt-1.5 h-4 text-[12px] text-[var(--text-muted)]">
            {isAnnual
              ? `Works out to ${money(annualPerMonth(currency), currency)}/month, billed once a year.`
              : 'Billed monthly.'}
          </p>

          {/* Know-before-you-pay: a repeat customer sees, BEFORE checkout, that this
              starts billing today with no free week (Step 7 — no surprise charge). */}
          {trialUsed && (
            <div className="mt-4 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--status-warning-tint-strong)] bg-[var(--status-warning-tint)] px-3 py-2.5 text-[12.5px] leading-relaxed text-[var(--status-warning-ink)]">
              <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={2} aria-hidden />
              <p>
                You&apos;ve already used your free trial, so subscribing starts your paid
                plan today — you&apos;ll be charged{' '}
                {money(isAnnual ? prices.annual : prices.monthly, currency)}{' '}
                {isAnnual ? 'for the year' : 'for the first month'} right away, with no free
                week.
              </p>
            </div>
          )}

          {/* Features */}
          <ul className="mt-6 flex flex-col gap-2.5">
            {features.map((f) => (
              <li
                key={f}
                className="flex items-start gap-2.5 text-[13px] text-[var(--text-secondary)] leading-relaxed"
              >
                <FeatureTick />
                {f}
              </li>
            ))}
          </ul>

          {/* CTA */}
          <div className="mt-7">
            <Button
              type="button"
              variant="primary"
              size="lg"
              className="w-full"
              onClick={startCheckout}
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
                  Redirecting to checkout…
                </>
              ) : trialUsed ? (
                'Subscribe now'
              ) : (
                'Start 7-day free trial'
              )}
            </Button>

            {/* Philippines: how to make a local card work, read BEFORE the reader leaves
                for Stripe's card form (lib/pricing.ts, PH_CARD_TIP — the same words Stripe
                shows under its pay button). Under OUR button too, so on a phone the button
                stays on screen (above it, the note pushed the button below the fold at
                390x844). Peso readers only. */}
            {currency === 'php' && (
              <div
                data-testid="ph-card-tip"
                // The site's blue "helpful tip" style (owner-approved, 2026-12-04): seen,
                // without reading as a warning just before the card form.
                className="mt-3 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--brand-deep)]"
              >
                <CreditCard className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--brand-mid)]" strokeWidth={2} aria-hidden />
                <p>
                  <strong>{PH_CARD_TIP_LEAD}</strong> {PH_CARD_TIP_BODY}
                </p>
              </div>
            )}

            {/* The last step before Stripe's card form: one line for a reader who is not
                ready to add a card, while they still have free screens. */}
            {freeRunsLeft > 0 && (
              <p data-testid="trial-free-screen-note" className="mt-3 text-center text-[12.5px] leading-relaxed text-[var(--text-secondary)]">
                Not ready to add a card? You still have {screensPhrase(freeRunsLeft)}.{' '}
                <Link
                  href="/run"
                  className="font-semibold text-[var(--brand-mid)] underline underline-offset-2 hover:text-[var(--brand-deep)]"
                  onClick={() => {
                    track('free_screen', { step: 'chosen', place: 'trial', free_left: freeRunsLeft });
                    rememberOfferChoice('trial');
                    onOpenChange(false);
                  }}
                >
                  Run one
                </Link>
              </p>
            )}

            {error && (
              <div className="mt-3 flex items-start gap-2 text-[12.5px] text-[var(--status-danger-ink)]">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" strokeWidth={2} aria-hidden />
                <p>{error}</p>
              </div>
            )}
          </div>
        </div>

        {/* Footer — mirrors the Methodology modal's disclaimer footer. */}
        <div className="border-t border-[var(--border)] bg-[var(--bg-stripe)] px-4 sm:px-6 py-3 text-center text-[11px] tracking-[0.1px] text-[var(--text-muted)] leading-relaxed">
          Prices in {CURRENCY_CODE_LABEL[currency]}. No refunds — cancel any time and your
          plan runs to the end of the paid period. Information only — not financial advice.
        </div>
      </DialogContent>
    </Dialog>
  );
}
