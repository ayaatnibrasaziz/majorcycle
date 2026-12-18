/**
 * The worked example shown inside every locked window (owner-approved design,
 * 2026-12-04 — reference/qa-philippines/design-2026-12-04.html, section 2).
 *
 * Why: a free reader was asked to pay for "the Overall Rating" without ever having
 * seen one. Each locked window now shows what it unlocks, on a real company.
 *
 * ⚠️ FROZEN, and ONE date for every figure. These are Alphabet and four other large
 * companies exactly as our product rated them on 2 December 2026 (Medium horizon), read
 * off the live analysis with a throwaway paid account. Never the stock the reader is
 * looking at, and never refreshed by a cron: an example that moves would make the
 * window disagree with itself across visits, and a figure taken on two dates is
 * indistinguishable from a mistake (CLAUDE.md 11ai). If it is ever regenerated, every
 * number changes together and `e2e/upgrade-example.spec.ts` re-checks that they still
 * agree with each other.
 *
 * ⚠️ Field names are deliberately NOT the analysis's own (`overallRating`, …). The
 * paywall sweeps look for those names in what a free viewer is sent, and this
 * published example must never be mistaken for — or hide — a real leak (11b, 11v).
 */

export const EXAMPLE_AS_OF = '2 Dec 2026';

export interface ExampleRow {
  ticker: string;
  name: string;
  /** Overall rating, 0–100, as the product printed it. */
  overall: number;
  label: 'High Conviction' | 'Constructive' | 'Neutral' | 'Cautious' | 'Bearish';
  health: number;
  valuation: number;
  payoff: number;
}

/** The one stock every single-stock example is about. */
export const EXAMPLE_STOCK = {
  ticker: 'GOOGL',
  name: 'Alphabet',
  overall: 75,
  label: 'Constructive',
  health: 74.9,
  valuation: 58.6,
  payoff: 99.4,
  /** Health Score pillars, in the Scorecard's own order (SnowflakeRadar AXES). */
  pillars: [
    { label: 'Profitability', score: 100 },
    { label: 'Balance Sheet', score: 100 },
    { label: 'Growth', score: 55 },
    { label: 'Cash Flow', score: 3 },
    { label: 'Shareholder', score: 85 },
  ],
  verdict: {
    confidence: 'High confidence · 293 low points',
    // The card's own three sentences, verbatim.
    points: [
      'Trading 28.5% below its 252-day peak — beyond its 16.0% typical pullback, the average of 293 past low points, a historically rich entry zone.',
      'Financial health is solid at 75/100, with an exceptional 44% return on equity.',
      'Primary risk: the historical cycle pattern not repeating as it has before.',
    ],
    entryLow: '$174.65',
    entryHigh: '$342.95',
    reload: '$144.95',
    invalidation: '$137.71',
  },
} as const satisfies ExampleRow & Record<string, unknown>;

/** A five-stock screen, ranked as the Results table ranks it (Overall, high first). */
export const EXAMPLE_SCREEN: readonly ExampleRow[] = [
  { ticker: 'NVDA', name: 'NVIDIA', overall: 88, label: 'High Conviction', health: 95.5, valuation: 71.6, payoff: 100 },
  { ticker: 'GOOGL', name: 'Alphabet', overall: 75, label: 'Constructive', health: 74.9, valuation: 58.6, payoff: 99.4 },
  { ticker: 'MSFT', name: 'Microsoft', overall: 75, label: 'Constructive', health: 83.2, valuation: 50.9, payoff: 97.6 },
  { ticker: 'AAPL', name: 'Apple', overall: 54, label: 'Neutral', health: 76, valuation: 3.4, payoff: 91 },
  { ticker: 'TSLA', name: 'Tesla', overall: 50, label: 'Neutral', health: 42.7, valuation: 21.2, payoff: 100 },
];

/** The tickers the Run Analysis example says went in, in the order typed. */
export const EXAMPLE_SCREEN_INPUT = ['AAPL', 'TSLA', 'MSFT', 'NVDA', 'GOOGL'] as const;

/**
 * The report's first page — a real download for GOOGL, cropped to the company line,
 * price and the four score tiles (the masthead above them says nothing about the analysis).
 */
export const EXAMPLE_REPORT_IMAGE = { src: '/examples/report-googl-2026-12-02.webp', width: 840, height: 690 } as const;

/** Which example each locked window shows. Keys are UpgradeDialog's FEATURES keys. */
export const EXAMPLE_FOR = {
  'Overall Rating': 'overall',
  'Health Score': 'health',
  // The Stock page's single lock (simplify plan, Stage 5) — it replaced a lock each for
  // the Verdict and the Scorecard, whose examples it now shows together.
  'The Verdict and Scorecard': 'verdict-scorecard',
  'The downloadable report': 'report',
  'Run Analysis': 'run',
  // No 'Results' (simplify plan, Stage 3): /results has no lock of its own any more —
  // a reader without access is sent to the Screener, whose window shows 'run'.
} as const;

export type ExampleKind = (typeof EXAMPLE_FOR)[keyof typeof EXAMPLE_FOR];

export function exampleFor(feature: string): ExampleKind | null {
  return (EXAMPLE_FOR as Record<string, ExampleKind>)[feature] ?? null;
}
