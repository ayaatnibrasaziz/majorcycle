import { ALL_BASKET } from '@/lib/baskets';
import type { AccessDenialReason } from '@/lib/entitlement';

/**
 * "Try it free first" (owner, 2026-12-06): a locked feature offers the reader's free
 * screens BEFORE the card-required trial.
 *
 * Why: in the first Philippines week every one of the seven peso Checkouts was opened
 * one to five minutes after sign-up — stock page → locked Overall Rating → "Start free
 * trial" → Stripe — and every one was abandoned at the card form. Nobody found the free
 * screens, which sat on a page of their own. The offer goes where the reader already is.
 *
 * The ONE rule for who sees it, shared by the lock window and the trial window:
 * - only a reader with NO plan to fix — never a stranded subscriber (failed card,
 *   unfinished setup, paused plan: their next step is their account, not a freebie),
 *   never a live subscriber, never a disputed account (lib/freeRuns.ts refuses those
 *   free runs at the database anyway);
 * - only while the database says screens are left. An unknown count is 0: offering a
 *   screen the reader may not have is a promise /run would then break.
 */
export const OFFER_REASONS: ReadonlySet<AccessDenialReason> = new Set<AccessDenialReason>([
  'no_subscription',
  'canceled',
]);

export function freeScreensToOffer(ctx: {
  hasSubscription: boolean;
  billingBlocked: boolean;
  reason: AccessDenialReason | null;
  freeRunsLeft?: number | null;
}): number {
  if (ctx.billingBlocked || ctx.hasSubscription) return 0;
  if (ctx.reason == null || !OFFER_REASONS.has(ctx.reason)) return 0;
  const left = ctx.freeRunsLeft;
  if (typeof left !== 'number' || !Number.isFinite(left) || left <= 0) return 0;
  return Math.floor(left);
}

export function screensPhrase(n: number): string {
  return `${n} free ${n === 1 ? 'screen' : 'screens'}`;
}

/**
 * The offer's words. `symbol` is the stock the reader is looking at, ONLY when that
 * stock is in the "All stocks" basket (a retired company is not, so its page passes
 * null and the sentence names no stock rather than promise one a screen leaves out).
 */
export function freeScreenOfferCopy(left: number, symbol: string | null): { title: string; body: string } {
  // Short on purpose: on a 320px phone this box sits above the example whose "not
  // financial advice" line must stay in view unscrolled (CLAUDE.md #4).
  const base = `You have ${screensPhrase(left)}. Each one rates a whole group of stocks and ranks them.`;
  return {
    title: 'Try it free first, no card needed',
    body: symbol ? `${base} Pick “${ALL_BASKET.label}” and ${symbol} is in it.` : base,
  };
}

/**
 * Which offer sent the reader to the screener, so the free screen they then run can say
 * so (`run_screen` → `source`: lock | trial | direct). Without it, "chose the offer" and
 * "ran a screen" are two unconnected events, and a reader who chose the offer but never
 * ran one is indistinguishable from one who reached /run another way.
 *
 * Per TAB (sessionStorage) and for 30 minutes: a choice made yesterday says nothing
 * about a screen run today. Read once, then cleared, so it credits ONE screen.
 */
const OFFER_KEY = 'mc:free-offer-from';
export const OFFER_CREDIT_MS = 30 * 60_000;
export type OfferPlace = 'lock' | 'trial';

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
function session(): Store | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null; // storage blocked: the screen is simply credited as 'direct'
  }
}

export function rememberOfferChoice(place: OfferPlace, store: Store | null = session(), now = Date.now()): void {
  try {
    store?.setItem(OFFER_KEY, `${place}|${now}`);
  } catch {
    /* storage full or blocked: nothing to credit, nothing breaks */
  }
}

export function takeOfferChoice(store: Store | null = session(), now = Date.now()): OfferPlace | 'direct' {
  try {
    const raw = store?.getItem(OFFER_KEY);
    store?.removeItem(OFFER_KEY);
    const m = raw?.match(/^(lock|trial)\|(\d+)$/);
    if (!m) return 'direct';
    const age = now - Number(m[2]);
    return age >= 0 && age <= OFFER_CREDIT_MS ? (m[1] as OfferPlace) : 'direct';
  } catch {
    return 'direct';
  }
}
