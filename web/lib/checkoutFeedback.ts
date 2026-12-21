/**
 * "What stopped you?", asked once when a reader comes back from Stripe's payment page
 * without paying (owner, 2026-12-21). One tap, for readers in every country.
 *
 * The local ways to pay are offered BY COUNTRY: a Filipino reader is asked about GCash and
 * Maya, an Indian one about UPI, and a country not in the table about PayPal. Naming a
 * wallet here promises nothing. It counts who wants it, so the owner can decide.
 */
const WALLETS: Record<string, string[]> = {
  PH: ['GCash', 'Maya'],
  ID: ['GoPay', 'DANA'],
  MY: ['Touch ’n Go', 'GrabPay'],
  SG: ['PayNow', 'GrabPay'],
  TH: ['PromptPay'],
  VN: ['MoMo'],
  IN: ['UPI'],
  BD: ['bKash'],
  PK: ['Easypaisa', 'JazzCash'],
  CN: ['Alipay', 'WeChat Pay'],
  HK: ['Alipay', 'FPS'],
  JP: ['PayPay'],
  KR: ['KakaoPay'],
  BR: ['Pix'],
  KE: ['M-Pesa'],
  NL: ['iDEAL'],
  PL: ['BLIK'],
};
const ANYWHERE = ['PayPal'];

export interface CheckoutReason {
  /** What is stored and sent to Analytics: ours, never a reader's words. */
  id: string;
  label: string;
  /** The way to pay this answer asks for, when it asks for one. */
  wallet?: string;
}

const walletReason = (name: string): CheckoutReason => ({
  id: `wallet_${name.toLowerCase().replace(/[^a-z]+/g, '_')}`,
  label: `I want to pay with ${name}`,
  wallet: name,
});

export function checkoutReasons(country: string | null | undefined): CheckoutReason[] {
  return [
    { id: 'no_card', label: 'I don’t have a card' },
    ...(WALLETS[country?.trim().toUpperCase() ?? ''] ?? ANYWHERE).map(walletReason),
    { id: 'card_upfront', label: 'I don’t want to give my card yet' },
    { id: 'too_expensive', label: 'It costs too much' },
    { id: 'just_looking', label: 'I was just looking' },
  ];
}

const KNOWN = new Set(
  [...Object.keys(WALLETS), ''].flatMap((c) => checkoutReasons(c).map((r) => r.id)),
);
export const isCheckoutReason = (id: unknown): id is string => typeof id === 'string' && KNOWN.has(id);

/*
 * The marker a reader leaves behind on their way to Stripe. It covers all three ways back:
 * Stripe's own link, the phone's Back button, and opening the site again later. The first
 * was the only one the site could see before, and Back is what a phone reader presses.
 */
export const CHECKOUT_LEFT_KEY = 'mc:checkout-left-v1';
const ASKED_KEY = 'mc:checkout-asked-v1';
const WEEK = 7 * 86_400_000;

const recent = (key: string): boolean => {
  try {
    const at = Number(localStorage.getItem(key));
    return at > 0 && Date.now() - at < WEEK;
  } catch {
    return false; // Storage unavailable (private mode): there is nothing to ask about.
  }
};
const stamp = (key: string) => {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    // As above.
  }
};

/** Called just before the browser leaves for Stripe. */
export const leavingForCheckout = () => stamp(CHECKOUT_LEFT_KEY);
/** Left within the last week, and not already asked this week. */
export const cameBackUnpaid = () => recent(CHECKOUT_LEFT_KEY) && !recent(ASKED_KEY);
export function forgetCheckout(): void {
  try {
    localStorage.removeItem(CHECKOUT_LEFT_KEY);
  } catch {
    // As above.
  }
}
/** Answered or closed: not asked again for a week. */
export function checkoutAsked(): void {
  forgetCheckout();
  stamp(ASKED_KEY);
}
