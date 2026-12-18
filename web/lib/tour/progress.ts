import type { AccessDenialReason } from '@/lib/entitlement';

/**
 * The onboarding tour's place-marker (docs/onboarding-plan.md), kept on the reader's own
 * profile row (`profiles.tour_progress`) so the tour resumes after a reload and on another
 * device.
 *
 * ⚠️ `null` means "never prompted". Every account that existed before the tour keeps it and
 * is left alone; only the first acknowledgement of the disclaimer writes `due`.
 *
 * ⚠️ NOT an access control. The reader can write this value themselves, so nothing paid may
 * ever read it to decide what they see.
 */
export type TourStatus = 'due' | 'active' | 'later' | 'done';
export const TOUR_LAST_STEP = 17;

/** The Screener's four list cards (lib/baskets.ts, `buildListCards`). */
export const TOUR_MARKETS = ['asx200', 'sp500', 'tsx60', 'all'] as const;
export type TourMarket = (typeof TOUR_MARKETS)[number];

export interface TourProgress {
  status: TourStatus;
  step: number;
  /** The list the reader picked at step 3. */
  market?: TourMarket;
  /** What filled the results: their own screen, or the stored example. */
  run?: 'real' | 'example';
  /** The stock they opened at step 9, as its address ("us/AAPL"). */
  stock?: string;
  /** The finished screen, for the recap on the last page. */
  scored?: number;
  good?: number;
  /** How far the stock they read sits below its high, in %, for the recap on the last page. */
  fall?: number;
  /** Opened from Account → Take the tour: it ends back there, not on the Screener. */
  from?: 'account';
}

const STATUSES: readonly TourStatus[] = ['due', 'active', 'later', 'done'];
const STOCK = /^(us|au|ca)\/[A-Za-z0-9.\-]{1,16}$/;
const count = (v: unknown): number | undefined =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 10_000 ? v : undefined;

/** Anything stored or posted → a clean value, or null when it is not one. */
export function parseTourProgress(raw: unknown): TourProgress | null {
  if (raw == null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const status = STATUSES.find((s) => s === r.status);
  if (!status) return null;
  const step =
    typeof r.step === 'number' && Number.isInteger(r.step) ? Math.min(TOUR_LAST_STEP, Math.max(1, r.step)) : 1;
  const out: TourProgress = { status, step };
  const market = TOUR_MARKETS.find((m) => m === r.market);
  if (market) out.market = market;
  if (r.run === 'real' || r.run === 'example') out.run = r.run;
  if (typeof r.stock === 'string' && STOCK.test(r.stock)) out.stock = r.stock;
  const scored = count(r.scored);
  const good = count(r.good);
  if (scored !== undefined) out.scored = scored;
  if (good !== undefined) out.good = good;
  if (typeof r.fall === 'number' && Number.isFinite(r.fall) && r.fall > -100 && r.fall <= 0) {
    out.fall = Math.round(r.fall * 10) / 10;
  }
  if (r.from === 'account') out.from = 'account';
  return repair(out);
}

/** A step that needs something the marker does not hold falls back to where it is asked for. */
function repair(p: TourProgress): TourProgress {
  if (p.step >= 4 && !p.market) return { ...p, step: 3 };
  if (p.step >= 10 && !p.stock) return { ...p, step: 9 };
  return p;
}

/**
 * Which of the five approved versions a reader gets (docs/onboarding-plan.md, the table).
 *  - `paid`  has access now: scores shown, no offer
 *  - `hold`  a plan with something to fix: the example, then the one button that fixes it
 *  - `new` / `back`  free screens left: their own real screen, then the offer
 *  - `none`  no free screens left: the example, then the offer
 */
export type TourGroup = 'new' | 'back' | 'none' | 'paid' | 'hold';

export function tourGroup(viewer: {
  entitled: boolean;
  reason: AccessDenialReason | null;
  /** Free screens left; null when they do not apply or could not be counted. */
  freeLeft: number | null;
}): TourGroup {
  if (viewer.entitled) return 'paid';
  if (viewer.reason === 'no_subscription' || viewer.reason === 'canceled') {
    if (!viewer.freeLeft || viewer.freeLeft <= 0) return 'none';
    return viewer.reason === 'canceled' ? 'back' : 'new';
  }
  return 'hold';
}

/** Readers the tour shows the stored example to, unless they already ran a real one in it. */
export function usesExample(group: TourGroup, run: TourProgress['run']): boolean {
  // A plan on hold is refused its own results too, whatever an earlier visit ran.
  if (group === 'hold') return true;
  return run ? run === 'example' : group === 'none';
}

/** Should the tour open by itself for this reader? Never for an account it was not due to. */
export function tourOpensItself(p: TourProgress | null): boolean {
  return p?.status === 'due' || p?.status === 'active';
}

/** How much further a fall would go from today's price to its deepest point so far, in %. */
export function furtherToLow(currentPct: number, lowPct: number): number {
  return (1 - (1 + lowPct / 100) / (1 + currentPct / 100)) * 100;
}
