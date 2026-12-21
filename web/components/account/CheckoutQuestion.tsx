'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { CreditCard, MessageCircleQuestion } from 'lucide-react';

import { useAboveTour } from '@/components/tour/useAboveTour';
import { Button } from '@/components/ui/button';
import { Dialog, DialogSheetContent, DialogSheetHeader } from '@/components/ui/dialog';
import { track } from '@/lib/analytics';
import { invalidateBillingContext, loadBillingContext, type BillingContext } from '@/lib/billingContextClient';
import { checkoutReasons, type CheckoutReason } from '@/lib/checkoutFeedback';
import { cameBackUnpaid, checkoutAsked, forgetCheckout } from '@/lib/checkoutMarker';
import { screensPhrase } from '@/lib/freeScreenOffer';
import { PH_CARD_TIP_BODY, PH_CARD_TIP_LEAD } from '@/lib/pricing';
import { useRestored } from '@/lib/useRestored';

/**
 * "What stopped you?", one tap, for a reader who left Stripe's payment page without paying
 * (lib/checkoutFeedback.ts). `CheckoutQuestionHost` stands in the signed-in shell, so it is asked wherever they
 * come back to. Never of someone who did pay: the plan is read afresh first.
 */
export function CheckoutQuestion() {
  const pathname = usePathname();
  const [ctx, setCtx] = useState<BillingContext | null>(null);
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState<CheckoutReason | null>(null);

  const check = useCallback(async () => {
    if (!cameBackUnpaid()) return;
    // Paid, and Stripe's news may still be on its way to us: never ask.
    if (new URLSearchParams(window.location.search).get('checkout') === 'success') {
      forgetCheckout();
      return;
    }
    invalidateBillingContext();
    const now = await loadBillingContext();
    if (!now || !cameBackUnpaid()) return; // Unreadable: the next page asks again.
    if (now.hasSubscription || now.billingBlocked) {
      forgetCheckout();
      return;
    }
    setCtx(now);
    setAnswer(null);
    setOpen(true);
  }, []);
  useEffect(() => {
    const id = window.setTimeout(() => void check(), 0);
    return () => window.clearTimeout(id);
  }, [check, pathname]);
  useRestored(check);
  useAboveTour(open);

  if (!ctx) return null;

  const choose = (reason: CheckoutReason) => {
    checkoutAsked();
    setAnswer(reason);
    track('checkout_feedback', { reason: reason.id });
    void fetch('/api/checkout-feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: reason.id }),
      keepalive: true,
    }).catch(() => undefined);
  };
  const close = (next: boolean) => {
    if (next) return;
    if (!answer) {
      checkoutAsked();
      track('checkout_feedback', { reason: 'closed' });
    }
    setOpen(false);
  };

  const free = ctx.freeRunsLeft ?? 0;
  const cardTip = ctx.currency === 'php' && (answer?.wallet || answer?.id === 'no_card');
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogSheetContent data-checkout-question data-over-tour>
        <DialogSheetHeader
          icon={
            <MessageCircleQuestion
              className="h-[18px] w-[18px] flex-shrink-0 text-[var(--brand-mid)]"
              strokeWidth={2}
              aria-hidden="true"
            />
          }
          title={answer ? 'Thanks, that helps' : 'What stopped you?'}
          description={
            answer
              ? answer.wallet
                ? `We can’t take ${answer.wallet} directly yet. Your answer counts towards adding it.`
                : 'We read every answer, and it decides what we fix next.'
              : 'You haven’t been charged. One tap tells us what to fix.'
          }
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">
          {answer ? (
            <>
              {cardTip && (
                <div className="mb-3 flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--brand-deep)]">
                  <CreditCard className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--brand-mid)]" strokeWidth={2} aria-hidden="true" />
                  <p>
                    <strong>{PH_CARD_TIP_LEAD}</strong> {PH_CARD_TIP_BODY}
                  </p>
                </div>
              )}
              {free > 0 ? (
                <>
                  <p className="mb-3 text-[13px] leading-relaxed text-[var(--text-secondary)]">
                    You still have {screensPhrase(free)}. No card needed.
                  </p>
                  <Button asChild size="lg" className="w-full">
                    <Link href="/run" onClick={() => close(false)}>
                      Go to the Screener
                    </Link>
                  </Button>
                </>
              ) : (
                <Button size="lg" className="w-full" onClick={() => close(false)}>
                  Done
                </Button>
              )}
            </>
          ) : (
            <ul className="flex flex-col gap-2">
              {checkoutReasons(ctx.country).map((r) => (
                <li key={r.id}>
                  <Button
                    variant="secondary"
                    className="w-full justify-start"
                    data-reason={r.id}
                    onClick={() => choose(r)}
                  >
                    {r.label}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </DialogSheetContent>
    </Dialog>
  );
}
