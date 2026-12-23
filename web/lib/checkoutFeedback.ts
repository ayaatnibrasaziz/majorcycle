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
  // Cards lead online in South Africa and paying from the bank comes second (owner asked
  // for South African answers, 2026-12-24). Capitec is the bank with the most customers.
  ZA: ['Capitec Pay', 'Instant EFT'],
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
    { id: 'card_failed', label: 'My card didn’t work' },
    { id: 'card_upfront', label: 'I don’t want to give my card yet' },
    { id: 'too_expensive', label: 'It costs too much' },
    { id: 'just_looking', label: 'I was just looking' },
  ];
}

const KNOWN = new Set(
  [...Object.keys(WALLETS), ''].flatMap((c) => checkoutReasons(c).map((r) => r.id)),
);
export const isCheckoutReason = (id: unknown): id is string => typeof id === 'string' && KNOWN.has(id);
