/**
 * The Watchlist's words and numbers, in one place: the list row and the detail screen
 * describe the same stock, and must never say it two ways (CLAUDE.md 11c). Pure.
 */
import { median, START_SIZE, type Move, type WatchSummary } from '@/lib/watchlist/moves';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Nov 2021" */
export function monthYear(date: string): string {
  return `${MONTHS[Number(date.slice(5, 7)) - 1]} ${date.slice(0, 4)}`;
}
/** "30 Dec" */
export function dayMonth(date: string): string {
  return `${Number(date.slice(8))} ${MONTHS[Number(date.slice(5, 7)) - 1]}`;
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

const DAYS_PER_MONTH = 365.25 / 12;

/** A length of time the way a person would say it: "10 days", "12 weeks", "16 months", "8.5 years". */
export function term(days: number): string {
  const d = Math.max(1, Math.round(days));
  if (d < 14) return d === 1 ? '1 day' : `${d} days`;
  const months = d / DAYS_PER_MONTH;
  if (months < 3) return `${Math.round(d / 7)} weeks`;
  if (months < 24) return `${Math.round(months)} months`;
  const years = months / 12;
  return `${years >= 9.95 ? Math.round(years) : Number(years.toFixed(1))} years`;
}

/** "3 to 9 months", "3 months to 8.5 years", or one length when both read the same. */
export function termRange(min: number, max: number): string {
  const [a, b] = [term(min), term(max)];
  if (a === b) return a;
  const [n, unit] = a.split(' ');
  return unit === b.split(' ')[1] ? `${n} to ${b}` : `${a} to ${b}`;
}

/** "42.3%", "2,084%". Never "100.0%" for a fall: a price cannot lose all of itself. */
export function size(v: number): string {
  const pct = Math.abs(v) * 100;
  return pct >= 999.5 ? `${Math.round(pct).toLocaleString('en-US')}%` : `${pct.toFixed(1)}%`;
}
export const fallen = (v: number) => {
  const text = size(Math.min(Math.abs(v), 0.999));
  return text === '0.0%' ? text : `−${text}`;
};
export const risen = (v: number) => (size(v) === '0.0%' ? '0.0%' : `+${size(v)}`);
/** The setting: "20%" for a step, "42.3%" for today's own size. */
export const sizeStep = (v: number, falls: boolean) =>
  falls && v > 0.999
    ? '99.9%' // the same limit as `fallen`: a price cannot lose all of itself
    : Math.abs(v * 100 - Math.round(v * 100)) < 1e-6 ? `${Math.round(v * 100).toLocaleString('en-US')}%` : size(v);

/** The share of days. Never "0%" for something that has happened, or "100%" unless it is. */
export function share(v: number): string {
  if (v > 0 && v < 0.01) return '<1%';
  const pct = Math.round(v * 100);
  return pct === 100 && v < 1 ? '99%' : `${pct}%`;
}

/** Prices this many days behind are called out, not shown as today's. */
const STALE_DAYS = 6;
const SHORT_HISTORY_DAYS = 3 * 365.25;

export interface Part {
  text: string;
  strong?: boolean;
  alert?: boolean;
}

/** The sentence under a list row. `now` is the server's clock (ms). */
export function rowSentence(
  item: { active: boolean; stats: WatchSummary | null; waiting?: boolean },
  mode: 'falls' | 'rises',
  now: number,
): Part[] {
  const s = item.stats;
  if (!item.active) {
    return [
      { text: 'No longer trading', strong: true, alert: true },
      { text: s ? ` since ${monthYear(s.last)}.` : '.', alert: true },
    ];
  }
  if (!s && item.waiting) return [{ text: 'Getting its prices…' }];
  if (!s) return [{ text: 'No prices yet. They arrive with our next daily update.' }];

  const out = mode === 'falls' ? fallSentence(s) : riseSentence(s);
  if (now - Date.parse(s.last) > (STALE_DAYS + 1) * 86_400_000) {
    out.push({ text: ' ' }, { text: `Prices stop at ${dayMonth(s.last)} ${s.last.slice(0, 4)}.`, strong: true, alert: true });
  }
  const history = daysBetween(s.first, s.last);
  if (history < SHORT_HISTORY_DAYS) out.push({ text: ` Only ${term(history)} of prices.` });
  return out;
}

function fallSentence(s: WatchSummary): Part[] {
  if (s.newHigh) return [{ text: `Touched a new high on ${dayMonth(s.last)}.`, strong: true }];
  if (!s.everBack) return [{ text: 'Never back at its first high', strong: true }, { text: `, set ${monthYear(s.highDate)}.` }];
  const { n, min, max } = s.backs;
  if (-s.below < START_SIZE) {
    if (n === 0) return [{ text: 'Small fall so far.' }];
    return [{ text: `Small fall. ${n === 1 ? 'A bigger one' : 'Bigger ones'} took ${termRange(min, max)}.` }];
  }
  if (n === 0) return [{ text: 'Has never come back from a fall this deep.', strong: true }];
  return n === 1
    ? [{ text: 'Got back once before, in ' }, { text: term(min), strong: true }, { text: '.' }]
    : [{ text: 'Got back before in ' }, { text: termRange(min, max), strong: true }, { text: '.' }];
}

function riseSentence(s: WatchSummary): Part[] {
  const r = s.rise;
  if (!r) return [{ text: 'Has never fallen 10%, so there is no low to measure from.' }];
  if (r.up < START_SIZE) return [{ text: 'Small rise so far.' }];
  if (r.n === 0) return [{ text: 'Its biggest rise so far.', strong: true }];
  return r.n === 1
    ? [{ text: 'One past rise went further, to ' }, { text: risen(r.min), strong: true }, { text: '.' }]
    : [{ text: 'Past rises went on to ' }, { text: `${risen(r.min)} to ${risen(r.max)}`, strong: true }, { text: '.' }];
}

/** Steps offered by − and +, beside today's own size. */
const FALL_STEPS = [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
const RISE_STEPS = [0.1, 0.2, 0.3, 0.5, 0.75, 1, 1.5, 2, 3, 5, 7.5, 10, 15, 20, 30, 50, 75, 100, 200, 500];

/** The next size down and up from `current`; `null` when there is nothing further to ask. */
export function nextSizes(
  mode: 'falls' | 'rises',
  current: number,
  start: number,
  biggest: number,
): { down: number | null; up: number | null } {
  const near = (a: number, b: number) => Math.abs(a - b) < 0.0005;
  const steps = (mode === 'falls' ? FALL_STEPS : RISE_STEPS).filter((v) => !near(v, start));
  const all = [...steps, start].sort((a, b) => a - b);
  const down = all.filter((v) => v < current && !near(v, current)).at(-1) ?? null;
  const up = all.find((v) => v > current && !near(v, current)) ?? null;
  // Past the biggest one there is no answer left to change.
  return { down, up: current > biggest ? null : up };
}

export interface SizeAnswer {
  n: number;
  smallest: Move;
  middleSize: number;
  biggest: Move;
  minDays: number;
  maxDays: number;
  middleDays: number;
}

/** What the past says about moves of `least` or more; `null` when there were none. */
export function answerFor(moves: readonly Move[], least: number): SizeAnswer | null {
  const hit = moves.filter((m) => m[1] >= least - 1e-9).sort((a, b) => a[1] - b[1]);
  if (hit.length === 0) return null;
  const days = hit.map((m) => m[2]);
  return {
    n: hit.length,
    smallest: hit[0]!,
    middleSize: median(hit.map((m) => m[1])),
    biggest: hit.at(-1)!,
    minDays: Math.min(...days),
    maxDays: Math.max(...days),
    middleDays: median(days),
  };
}
