import type { BillingCurrency } from '@/lib/stripe';

/**
 * DISPLAY-ONLY pricing for the /pricing shop window and the /account card.
 *
 * These numbers mirror the locked pricing decision (CLAUDE.md decision #18) and
 * the multi-currency Stripe Prices (`majorcycle_monthly` / `majorcycle_annual`).
 * They are what we *show*; the amount actually charged always comes from Stripe
 * (source of truth). If Stripe's prices ever change, update these to match — the
 * charge is unaffected either way, only the sticker.
 *
 * This module is intentionally pure (no `stripe` SDK import — only a type import,
 * which is erased at build) so it is safe to bundle into client components.
 */

export interface PlanPrices {
  /** Monthly-plan price, per month, in the currency's major unit (e.g. 15 = US$15). */
  monthly: number;
  /** Annual-plan price, per year, in the currency's major unit (e.g. 126 = US$126). */
  annual: number;
}

/**
 * What a subscription actually buys — the ONE list, rendered by both the upgrade
 * dialog and the trial modal.
 *
 * Every line must name something in `PREMIUM_FIELDS` (lib/cycle.ts) or the screener.
 * Charts, the drawdown cycle, the fundamentals sections and all three markets are
 * FREE (CLAUDE.md, free-vs-premium), so they must never appear here.
 *
 * It lives here because the two surfaces used to keep private copies, and the trial
 * modal's — the last screen a reader sees before paying — had drifted into selling
 * three things a free account already had. Found on the live site during the Layer F
 * audit (F-A4-b). Separate lists is what let one go stale while the other stayed
 * right: sharing the constant is the part of this fix that stops it recurring.
 */
export const PREMIUM_UNLOCKS = [
  'The Overall Rating and Health Score on every stock',
  'The Verdict and the five-pillar scorecard',
  'The full screener — run and rank your whole universe',
  'Downloadable interactive reports',
] as const;

/**
 * The card tip, for countries whose cards often fail at a foreign merchant because the
 * bank's own switch for online or international payments is off. Only the reader can turn
 * it on. Philippines: owner, 2026-11-27 and 2026-12-03. South Africa: owner, 2026-12-24
 * (Capitec's and Absa's own pages describe the same switch in their apps).
 *
 * One table, read by `components/account/CardTip.tsx` (the trial window, the tour's last
 * step, the "What stopped you?" window) and by Stripe's note under its pay button
 * (`app/api/checkout/route.ts`).
 */
export const CARD_TIP: Partial<Record<BillingCurrency, { lead: string; body: string }>> = {
  php: {
    lead: 'Paying with GCash, Maya or a debit card?',
    body: 'Turn on online and international payments in your bank or wallet app first, and approve the one-time code if your bank sends one.',
  },
  zar: {
    lead: 'Paying with a South African card?',
    body: 'Turn on online and international payments in your banking app first, and approve the payment there if your bank asks.',
  },
};
/**
 * No Link on Stripe's page for these: its saved-details service puts a large green "Pay
 * with link" button above the card form and, already ticked, a box asking for a mobile
 * number. An unknown brand, and one more thing to give away, where readers already stop.
 */
export const NO_LINK_CURRENCIES: readonly BillingCurrency[] = ['php', 'zar'];

/** The free trial's length. Checkout grants this many (`TRIAL_PERIOD_DAYS`, lib/stripe.ts). */
export const TRIAL_DAYS = 7;

/** Money with the currency's symbol; whole numbers stay whole, otherwise two decimals. */
function sticker(amount: number, currency: BillingCurrency): string {
  return `${CURRENCY_SYMBOL[currency]}${amount % 1 === 0 ? amount : amount.toFixed(2)}`;
}

/**
 * What a trial costs TODAY, said beside the button that asks for a card. The price above
 * it is the first thing read, and it is not what the reader pays now.
 */
export function trialTodayNote(
  currency: BillingCurrency,
  plan: keyof PlanPrices,
  now: Date = new Date(),
): { lead: string; body: string } {
  const first = new Date(now);
  first.setDate(first.getDate() + TRIAL_DAYS);
  const date = first.toLocaleDateString('en-AU', { day: 'numeric', month: 'long' });
  return {
    lead: `You pay ${sticker(0, currency)} today,`,
    body: `then ${sticker(PRICE_TABLE[currency][plan], currency)} on ${date}. Cancel before then and pay nothing.`,
  };
}

/** The same promise on Stripe's page, whose own heading already gives the date. */
export function trialTodayOnStripe(currency: BillingCurrency): string {
  return `**You pay ${sticker(0, currency)} today.** Cancel from your Account page before the trial ends and you pay nothing.`;
}

/** Per-currency sticker prices. Keys match `BillingCurrency` from stripe.ts. */
export const PRICE_TABLE: Record<BillingCurrency, PlanPrices> = {
  usd: { monthly: 15, annual: 126 },
  aud: { monthly: 19, annual: 159 },
  cad: { monthly: 20, annual: 168 },
  // Philippines (owner decision 2026-11-27): about US$5 a month and US$15 a year, in
  // pesos. Deliberately NOT the ~30% annual discount the other three carry — the
  // annual plan is three months' price, chosen to make the yearly plan the easy yes.
  php: { monthly: 299, annual: 899 },
  // South Africa (owner decision 2026-12-23): US$5 a month and US$20 a year, as round
  // rand stickers. The second deliberate exception to the ~30% annual discount.
  zar: { monthly: 89, annual: 349 },
};

/** Symbol shown in front of the amount (kept distinct so US$/A$/C$ never blur together). */
export const CURRENCY_SYMBOL: Record<BillingCurrency, string> = {
  usd: 'US$',
  aud: 'A$',
  cad: 'C$',
  php: '₱',
  zar: 'R',
};

/**
 * A charge Stripe reported, in MINOR units (cents), as the reader sees prices
 * everywhere else: "A$19.00", "US$1,260.00". An unknown currency keeps its own code
 * ("NZD 19.00") rather than borrowing a symbol that would misstate it (13).
 */
export function formatCharge(amountMinor: number, currency: string): string {
  const code = currency.toLowerCase();
  const sym =
    code in CURRENCY_SYMBOL ? CURRENCY_SYMBOL[code as BillingCurrency] : `${code.toUpperCase()} `;
  const value = (amountMinor / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${amountMinor < 0 ? '−' : ''}${sym}${value.replace('-', '')}`;
}

/** Uppercase ISO code shown as a small suffix (e.g. "USD"). */
export const CURRENCY_CODE_LABEL: Record<BillingCurrency, string> = {
  usd: 'USD',
  aud: 'AUD',
  cad: 'CAD',
  php: 'PHP',
  zar: 'ZAR',
};

/**
 * Annual plan expressed as a per-month figure (annual ÷ 12), for the "works out to
 * $X/mo" line. Rounded to whole cents. Not a charge — the annual plan bills once.
 */
export function annualPerMonth(currency: BillingCurrency): number {
  return Math.round((PRICE_TABLE[currency].annual / 12) * 100) / 100;
}

/**
 * Whole-percent saving of the annual plan vs paying monthly for a year
 * (≈30% by design). Used for the "Save N%" badge on the annual option.
 */
export function annualSavingPercent(currency: BillingCurrency): number {
  const { monthly, annual } = PRICE_TABLE[currency];
  const monthlyYearly = monthly * 12;
  return Math.round(((monthlyYearly - annual) / monthlyYearly) * 100);
}
