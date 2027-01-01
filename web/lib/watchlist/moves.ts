/**
 * The Watchlist's measurements: a stock's past falls and rises, read off its whole daily
 * history. Pure (no database, no clock), so `e2e/watchlist-moves.spec.ts` can drive it.
 *
 * What the words mean, everywhere on the page:
 *   - its HIGH is the best price of any day so far (the intraday high);
 *   - where it STANDS is a day's closing price;
 *   - a FALL runs from a high to the first later day that touches that high again. Its size
 *     is measured to the lowest close in between;
 *   - a RISE starts at the lowest close of a fall of 10% or more and ends at the highest
 *     price before the next such fall;
 *   - HOW OFTEN is the share of all trading days that stood this far from the high (or
 *     low), or further. A deeper fall can never be the more common one.
 *
 * Facts about past prices. Nothing here is a score, a rating or a label (rule 15).
 */

/** ⚠️ Bump whenever a result below would change: stored results are kept per version. */
export const WATCH_CALC = 1;

/** A fall this big ends one rise and starts the next. */
export const RISE_RESET = 0.1;
/** The setting never starts below this: "falls like today's" is no question at −2%. */
export const START_SIZE = 0.1;
/** The smallest fall kept, and the smallest size the setting offers. */
export const MIN_FALL = 0.05;
/** Bars drawn per stock, the biggest ones, plus the one still running. */
export const MAX_BARS = 20;
const POINTS = 120;
const SPARK_DAYS = 252;
const SPARK_POINTS = 60;

export interface DayBar {
  /** Days since 1970-01-01. */
  day: number;
  high: number;
  close: number;
}

/** What one list row needs. Sizes are fractions; `below` is 0 or negative. */
export interface WatchSummary {
  first: string;
  last: string;
  price: number;
  below: number;
  highDate: string;
  newHigh: boolean;
  /** Share of all days this far below the high, or further. */
  belowShare: number;
  /** Has it ever finished a fall, of any size? */
  everBack: boolean;
  /** Finished falls at least as big as the starting size, and their days to get back. */
  backs: { n: number; min: number; max: number };
  /** `null` = it has never fallen 10%, so there is no low to rise from. */
  rise: {
    up: number;
    lowDate: string;
    /** The first low it could be measured from: `share` counts days since then. */
    since: string;
    share: number;
    /** Past rises at least as big as the starting size, and how far they went. */
    n: number;
    min: number;
    max: number;
  } | null;
  /** The last 12 months of closes, thinned. */
  spark: number[];
}

/** [start date, size, days it took]. */
export type Move = readonly [from: string, size: number, days: number];

/** One fall or rise with the prices to draw it. */
export interface DrawnMove {
  from: string;
  size: number;
  days: number;
  /** Still running: not back at the high yet, or not yet ended by a 10% fall. */
  open: boolean;
  /** The old high (a fall) or the top price (a rise). */
  level: number;
  /** First date drawn; `d` counts days from it. */
  start: string;
  d: number[];
  c: number[];
  /** Positions in `d`/`c`: where it starts, its low (a fall) or top (a rise), its end. */
  a: number;
  m: number;
  b: number;
}

export interface WatchDetail {
  /** Every finished fall of 5% or more, and every finished rise. Oldest first. */
  falls: Move[];
  rises: Move[];
  /** The biggest finished ones, oldest first, then the one still running. */
  drawnFalls: DrawnMove[];
  drawnRises: DrawnMove[];
}

export function dayToDate(day: number): string {
  return new Date(day * 86_400_000).toISOString().slice(0, 10);
}

/** Middle value; an even count takes the average of the two in the middle. */
export function median(values: readonly number[]): number {
  const s = [...values].sort((x, y) => x - y);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid]! : (s[mid - 1]! + s[mid]!) / 2;
}

/** Floating-point slack, so a stock counts as being as far down as it is. */
const EPS = 1e-9;

interface Fall {
  peak: number;
  low: number;
  /** `null` = not back yet. */
  back: number | null;
  size: number;
}

/** Every fall, including the one still running. */
function findFalls(bars: readonly DayBar[]): Fall[] {
  const out: Fall[] = [];
  let high = 0;
  let peak = 0;
  let low = -1;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    if (b.high >= high) {
      if (low >= 0) out.push({ peak, low, back: i, size: 1 - bars[low]!.close / high });
      high = b.high;
      peak = i;
      low = -1;
    }
    if (b.close < high && (low < 0 || b.close < bars[low]!.close)) low = i;
  }
  if (low >= 0) out.push({ peak, low, back: null, size: 1 - bars[low]!.close / high });
  return out;
}

interface Rise {
  low: number;
  top: number;
  size: number;
}

/** Finished rises, the low the current one is measured from, and each day's rise. */
function findRises(bars: readonly DayBar[]): { done: Rise[]; low: number; up: number[] } {
  const done: Rise[] = [];
  const up: number[] = [];
  let high = 0;
  let peak = 0;
  let low = -1; // lowest close since the high
  let base = -1; // the low the running rise is measured from
  let falling = false;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    if (b.high >= high) {
      high = b.high;
      peak = i;
      falling = false;
      low = -1;
    }
    if (b.close < high && (low < 0 || b.close < bars[low]!.close)) low = i;
    if (!falling && low >= 0 && b.close / high - 1 <= -RISE_RESET + EPS) {
      if (base >= 0) done.push({ low: base, top: peak, size: high / bars[base]!.close - 1 });
      falling = true;
    }
    if (falling) base = low;
    if (base >= 0) up.push(b.close / bars[base]!.close - 1);
  }
  return { done, low: base, up };
}

/** Four significant digits: finer than a 200px chart can show, and a third of the bytes. */
const short = (v: number) => Number(v.toPrecision(4));

function draw(
  bars: readonly DayBar[],
  start: number,
  mark: number,
  end: number,
  size: number,
  level: number,
  open: boolean,
): DrawnMove {
  const pad = Math.max(8, (end - start) >> 3);
  const from = Math.max(0, start - pad);
  const to = Math.min(bars.length - 1, end + pad);
  const step = Math.max(1, Math.ceil((to - from) / POINTS));
  const keep = new Set([start, mark, end, to]);
  for (let i = from; i <= to; i += step) keep.add(i);
  const at = [...keep].sort((x, y) => x - y);
  const zero = bars[at[0]!]!.day;
  return {
    from: dayToDate(bars[start]!.day),
    size,
    days: bars[end]!.day - bars[start]!.day,
    open,
    level: short(level),
    start: dayToDate(zero),
    d: at.map((i) => bars[i]!.day - zero),
    c: at.map((i) => short(bars[i]!.close)),
    a: at.indexOf(start),
    m: at.indexOf(mark),
    b: at.indexOf(end),
  };
}

function biggest<T extends { size: number }>(list: readonly T[], when: (x: T) => number): T[] {
  return [...list]
    .sort((x, y) => y.size - x.size)
    .slice(0, MAX_BARS)
    .sort((x, y) => when(x) - when(y));
}

/** `null` when there is no usable price at all. Bars must be oldest first. */
export function measureMoves(input: readonly DayBar[]): { summary: WatchSummary; detail: WatchDetail } | null {
  // A missing price is skipped, never read as 0 (14b).
  const bars = input.filter((b) => b.high > 0 && b.close > 0);
  if (bars.length === 0) return null;
  const end = bars.length - 1;
  const date = (i: number) => dayToDate(bars[i]!.day);
  const daysBetween = (i: number, j: number) => bars[j]!.day - bars[i]!.day;
  const price = bars[end]!.close;

  // How far below its high it stood, on every day.
  let high = 0;
  const depth = bars.map((b) => {
    high = Math.max(high, b.high);
    return b.close / high - 1;
  });
  const below = depth[end]!;

  const falls = findFalls(bars);
  const running = falls.at(-1)?.back === null ? falls.at(-1)! : null;
  const finished = falls.filter((f): f is Fall & { back: number } => f.back !== null);
  const peak = running ? running.peak : end;
  const startFall = Math.max(-below, START_SIZE);
  const backs = finished.filter((f) => f.size >= startFall - EPS).map((f) => daysBetween(f.peak, f.back));

  const { done, low, up } = findRises(bars);
  const upNow = up.at(-1);
  const startRise = Math.max(upNow ?? 0, START_SIZE);
  const further = done.filter((r) => r.size >= startRise - EPS).map((r) => r.size);

  const year = bars.slice(-SPARK_DAYS);
  const sparkStep = Math.max(1, Math.ceil(year.length / SPARK_POINTS));

  const summary: WatchSummary = {
    first: date(0),
    last: date(end),
    price,
    below: Math.min(0, below),
    highDate: date(peak),
    newHigh: peak === end,
    belowShare: depth.filter((x) => x <= below + EPS).length / depth.length,
    everBack: finished.length > 0,
    backs: {
      n: backs.length,
      min: backs.length ? Math.min(...backs) : 0,
      max: backs.length ? Math.max(...backs) : 0,
    },
    rise:
      upNow === undefined
        ? null
        : {
            up: Math.max(0, upNow),
            lowDate: date(low),
            since: date(bars.length - up.length),
            share: up.filter((x) => x >= upNow - EPS).length / up.length,
            n: further.length,
            min: further.length ? Math.min(...further) : 0,
            max: further.length ? Math.max(...further) : 0,
          },
    spark: year.filter((_, i) => (year.length - 1 - i) % sparkStep === 0).map((b) => short(b.close)),
  };

  const drawnFalls = biggest(finished, (f) => f.peak).map((f) =>
    draw(bars, f.peak, f.low, f.back, f.size, bars[f.peak]!.high, false),
  );
  if (running) drawnFalls.push(draw(bars, running.peak, running.low, end, running.size, bars[running.peak]!.high, true));

  const drawnRises = biggest(done, (r) => r.low).map((r) =>
    draw(bars, r.low, r.top, r.top, r.size, bars[r.top]!.high, false),
  );
  if (upNow !== undefined) drawnRises.push(draw(bars, low, end, end, Math.max(0, upNow), price, true));

  return {
    summary,
    detail: {
      falls: finished.filter((f) => f.size >= MIN_FALL - EPS).map((f) => [date(f.peak), f.size, daysBetween(f.peak, f.back)]),
      rises: done.map((r) => [date(r.low), r.size, daysBetween(r.low, r.top)]),
      drawnFalls,
      drawnRises,
    },
  };
}
