'use client';

import { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';

import { Button } from '@/components/ui/button';
import type { BillingCurrency } from '@/lib/stripe';
import { StartTrialModal } from './StartTrialModal';

interface StartTrialButtonProps {
  currency: BillingCurrency;
  // True when this email already used its free trial — the button becomes "Subscribe"
  // and the modal explains billing starts today (no free week). See Step 7.
  trialUsed?: boolean;
  /** The plan chosen on /pricing before signing up (beta review A-4). */
  initialPlan?: 'monthly' | 'annual';
  /** Free screens to offer in the trial window (lib/freeScreenOffer.ts); 0 = none. */
  freeRunsLeft?: number;
}

/**
 * The Subscription card's trial/subscribe action. Opens the in-app trial modal
 * (methodology-styled) instead of navigating to the public /pricing page — the
 * signed-in entry into checkout. Kept as a thin client wrapper so the
 * SubscriptionCard can stay a Server Component. When the email has already used its
 * free trial, the label and modal switch to an honest "subscribe, billed today" flow.
 */
export function StartTrialButton({ currency, trialUsed = false, initialPlan, freeRunsLeft = 0 }: StartTrialButtonProps) {
  // A reader who pressed "Start 7-day free trial" on /pricing and then made an account has
  // already asked for this window, so it is open when they arrive (2026-12-21: they landed
  // on a page saying "Free plan" and had to find and press the same button again).
  const [open, setOpen] = useState(initialPlan !== undefined);
  // Once only: the plan leaves the address, so a reload or coming Back from Stripe does not
  // reopen it over the page (or over the "What stopped you?" question).
  useEffect(() => {
    if (initialPlan === undefined) return;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('plan')) return;
    url.searchParams.delete('plan');
    window.history.replaceState(window.history.state, '', url);
  }, [initialPlan]);

  return (
    <>
      <Button
        type="button"
        variant="primary"
        className="flex-shrink-0"
        onClick={() => setOpen(true)}
      >
        <Sparkles className="w-4 h-4" strokeWidth={1.8} aria-hidden />
        {trialUsed ? 'Subscribe' : 'Start free trial'}
      </Button>
      <StartTrialModal
        open={open}
        onOpenChange={setOpen}
        currency={currency}
        trialUsed={trialUsed}
        initialPlan={initialPlan}
        freeRunsLeft={freeRunsLeft}
      />
    </>
  );
}
