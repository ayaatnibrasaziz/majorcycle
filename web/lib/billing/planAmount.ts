import type Stripe from 'stripe';

import { PRICE_TABLE } from '@/lib/pricing';

/**
 * What a subscription costs per billing period, in the currency it is charged in, for the
 * tracking events (Meta and Google). Null when we cannot tell.
 *
 * ⚠️ Our two Prices are MULTI-CURRENCY and Australian by birth: `price.unit_amount` on a
 * subscription is always the A$ amount, whatever the customer pays in. Both tracking files
 * read it beside `sub.currency` and so called a ₱299 plan "PHP 19" (found 2026-12-21 by a
 * test-mode peso trial; every fixture had held an amount already in the sold currency).
 * The other currencies' amounts are not in the webhook, so they come from the price table,
 * which `pricing-parity.spec.ts` holds equal to Stripe's.
 */
export function planAmount(sub: Stripe.Subscription): number | null {
  const price = sub.items?.data?.[0]?.price;
  if (!price) return null;
  if (price.currency === sub.currency) return price.unit_amount == null ? null : price.unit_amount / 100;
  const row = Object.entries(PRICE_TABLE).find(([c]) => c === sub.currency)?.[1];
  const interval = price.recurring?.interval;
  return (interval === 'year' ? row?.annual : interval === 'month' ? row?.monthly : null) ?? null;
}
