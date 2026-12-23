import { CreditCard } from 'lucide-react';

import { CARD_TIP } from '@/lib/pricing';
import type { BillingCurrency } from '@/lib/stripe';
import { cn } from '@/lib/utils';

/**
 * How to make a local card work, for the currencies that need saying it (lib/pricing.ts,
 * CARD_TIP). The site's blue "helpful tip" style (owner-approved, 2026-12-04): seen, without
 * reading as a warning just before the card form. Nothing for every other currency.
 */
export function CardTip({ currency, className }: { currency: BillingCurrency; className?: string }) {
  const tip = CARD_TIP[currency];
  if (!tip) return null;
  return (
    <div
      data-testid="card-tip"
      className={cn(
        'flex items-start gap-2 rounded-[var(--radius-sm)] border border-[var(--brand-light-border)] bg-[var(--brand-light)] px-3 py-2.5 text-[12px] leading-relaxed text-[var(--brand-deep)]',
        className,
      )}
    >
      <CreditCard className="mt-0.5 h-4 w-4 flex-shrink-0 text-[var(--brand-mid)]" strokeWidth={2} aria-hidden="true" />
      <p>
        <strong>{tip.lead}</strong> {tip.body}
      </p>
    </div>
  );
}
