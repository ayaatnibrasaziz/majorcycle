// Canonical TypeScript types — mirrors Python dataclasses in analytics/.
// Any change here MUST be reflected in the corresponding Python dataclass in the same commit.

export type Market = 'us' | 'au' | 'ca';
export type Currency = 'USD' | 'AUD' | 'CAD';

// The three indices whose constituents back the Run Analysis index baskets.
// Membership is sourced nightly into the `index_membership` table (see
// analytics/cron/refresh_index_membership.py) and read by index-membership.server.ts.
export type IndexId = 'sp500' | 'asx200' | 'tsx60';
export type IndexMembership = Record<IndexId, string[]>;
export type ValuationZone = 'DEEP VALUE' | 'VALUE' | 'FAIR' | 'STRETCHED';
export type OverallLabel =
  | 'High Conviction'
  | 'Constructive'
  | 'Neutral'
  | 'Cautious'
  | 'Bearish';
export type AnalystRecommendation =
  | 'Strong Buy'
  | 'Buy'
  | 'Hold'
  | 'Sell'
  | 'Strong Sell';

export interface NewsItem {
  title: string;
  url: string;
  publishedAt: string;
  source: string;
}

export interface FundamentalsSnapshot {
  ticker: string;
  name: string | null;
  sector: string | null;
  industry: string | null;
  market: Market;
  /** Currency of the SHARE PRICE — always one of our three markets' currencies. */
  currency: Currency;
  /**
   * Currency of the FINANCIAL STATEMENTS, which is not always the price
   * currency: 79 of 858 stocks report in a different one (a third of the
   * Canadian universe, a fifth of the Australian). BHP.AX prices in AUD and
   * reports in USD; A2M.AX prices in AUD and reports in NZD. Every figure drawn
   * from the income statement, balance sheet or cash-flow statement — revenue,
   * EBITDA, debt, cash, EPS — is denominated in THIS, so labelling it with
   * `currency` puts an A$ in front of a US$ number.
   *
   * Not a `Currency`: a company may report in any currency at all (we hold NZD,
   * EUR, SGD and TWD reporters). `null` on rows written before the field
   * existed — treat that as "assume the price currency".
   */
  financialCurrency: string | null;
  exchange: string | null;
  marketCap: number | null;

  grossMargin: number | null;
  operatingMargin: number | null;
  netMargin: number | null;
  roe: number | null;
  roa: number | null;
  ebitdaMargin: number | null;

  pe: number | null;
  forwardPe: number | null;
  peg: number | null;
  priceToBook: number | null;
  priceToSales: number | null;
  evToEbitda: number | null;
  evToRevenue: number | null;

  revenueGrowthYoy: number | null;
  earningsGrowthYoy: number | null;
  totalRevenue: number | null;

  totalDebt: number | null;
  totalCash: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  quickRatio: number | null;
  interestCoverage: number | null;

  freeCashflow: number | null;
  operatingCashflow: number | null;
  fcfYieldPct: number | null;
  fcfMarginPct: number | null;
  ebitda: number | null;

  dividendYieldPct: number | null;
  payoutRatioPct: number | null;
  sharesChangeYoyPct: number | null;
  shortPctOfFloat: number | null;
  shortRatio: number | null;

  insiderOwnershipPct: number | null;
  institutionOwnershipPct: number | null;

  analystTargetPrice: number | null;
  analystLowPrice: number | null;
  analystHighPrice: number | null;
  analystRecommendation: AnalystRecommendation | null;
  numAnalystOpinions: number | null;

  week52High: number | null;
  week52Low: number | null;
  week52ChangePct: number | null;
  sp500_52wkChangePct: number | null;
  relStrengthVsSp500: number | null;
  beta: number | null;

  dividendHistory: Array<{ year: number; amount: number }>;
}

export interface CycleParams {
  pullbackThreshold: number;
  profitThreshold: number;
  lookbackBars: number;
  pivotBars?: number;
}

/**
 * The FREE half of the cycle output (F3 Step 10) — descriptive facts about price
 * history: where the stock is now, and the bands its past cycles carved out.
 *
 * This mirrors a real seam in the engine: `analyze_ticker` computes
 * `calculate_cycle_metrics` (these fields) and only then runs the scoring pass that
 * produces `CycleAnalysis`'s extra fields. For an unentitled viewer `/api/cycle`
 * strips the scoring keys before serialising, so a free response is *literally* this
 * shape — the premium numbers never reach the browser to be un-hidden.
 */
export interface CycleAnalysisFree {
  ticker: string;
  params: CycleParams;
  asOf: string;

  currentClose: number;
  currentDrawdownPct: number;
  currentProfitPct: number;

  typicalDrawdown: number | null;
  lowerBound: number | null;
  typicalProfit: number | null;
  upperBound: number | null;
  totalPullbackEvents: number;
  totalProfitEvents: number;
}

/**
 * The full cycle output — the free fields PLUS every judgement we make.
 *
 * Kept as a superset (rather than making the premium fields optional) so that the
 * premium-only surfaces — /results, /run, the report, the screener columns/filters —
 * keep their non-nullable guarantees and need no narrowing at all. Only the Stock
 * Detail components that must render in BOTH modes accept the union and narrow with
 * `isFullCycle`.
 */
export interface CycleAnalysis extends CycleAnalysisFree {
  financialHealthScore: number | null;
  valuationScore: number; // quality-gated (feeds the overall rating)
  valuationScoreRaw: number; // un-gated cycle-position score
  qualityFactor: number | null; // gate multiplier applied (null if no FH to gate by)
  valuationZone: ValuationZone;
  cyclePayoffScore: number; // signal-reliability + reward/risk (was "momentumScore")
  overallRating: number;
  overallLabel: OverallLabel;

  fhSubscores: {
    profitability?: number;
    balanceSheet?: number;
    growth?: number;
    cashflow?: number;
    shareholder?: number;
  };
}

/**
 * Narrows a cycle payload to the scored form. Tests `overallLabel` because it is the
 * one premium key that is always a non-empty string when present — `overallRating`
 * could legitimately be 0, and `financialHealthScore` is nullable even for
 * subscribers (it's withheld when fewer than 3 of 5 pillars are available), so
 * neither is a safe discriminator.
 */
export function isFullCycle(
  cycle: CycleAnalysis | CycleAnalysisFree | null | undefined,
): cycle is CycleAnalysis {
  return !!cycle && typeof (cycle as CycleAnalysis).overallLabel === 'string';
}

// A slim, display-only fundamentals subset returned alongside each scored result
// (see web/api/analyze.py `_screener_fundamentals`). Powers the Results screener's
// Analyst / Full views without a second fetch. NOT used by the cycle math.
// `analystRecommendation` is third-party Wall-Street data, shown verbatim (#17).
export interface ScreenerFundamentals {
  pe: number | null;
  peg: number | null;
  roe: number | null;
  grossMargin: number | null;
  netMargin: number | null;
  fcfYieldPct: number | null;
  debtToEquity: number | null;
  currentRatio: number | null;
  interestCoverage: number | null;
  revenueGrowthYoy: number | null;
  shortPctOfFloat: number | null;
  shortRatio: number | null;
  /**
   * H6a's newly surfaced Key Metrics, shipped for the CSV/.xlsx exports only.
   * ⚠️ Optional, unlike the rest: a run saved to sessionStorage before this landed
   * has none of them, and a required field would be a type that lies about those
   * rows. Every reader uses `?? null`.
   */
  forwardPe?: number | null;
  priceToBook?: number | null;
  priceToSales?: number | null;
  evToRevenue?: number | null;
  ebitdaMargin?: number | null;
  fcfMarginPct?: number | null;
  quickRatio?: number | null;
  payoutRatioPct?: number | null;
  sharesChangeYoyPct?: number | null;
  beta?: number | null;
  analystTargetPrice: number | null;
  analystRecommendation: string | null;
  numAnalystOpinions: number | null;
  /**
   * The provider's QUOTED 52-week high, and OUR highest high over the same window.
   *
   * ⚠️ Both, and only so the screener can ask `quoteBasisAgrees()` — audit 5A-126.
   * `analystTargetPrice` is a quote and `currentClose` comes from the price history,
   * so the Upside% column divides one basis by another; after a split those can be
   * 2x apart and the column prints something like "+196%". A screener row carries no
   * price bars, so the backend ships these two numbers and the shared TypeScript rule
   * decides — rather than the threshold being written a second time in Python.
   */
  week52High: number | null;
  historyHigh: number | null;
}

// One scored stock from a run: the CycleAnalysis plus the slim fundamentals
// subset. `fundamentals` is optional so older sessionStorage snapshots (written
// before this field existed) still hydrate — those rows just show "—" in the
// Analyst / Full columns.
export type RunResult = CycleAnalysis & { fundamentals?: ScreenerFundamentals };

export interface PriceBar {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface FinancialStatement {
  labels: string[];
  [key: string]: unknown;
}

export interface EarningsHistoryItem {
  date: string;
  [key: string]: number | string | null | undefined;
}

export interface TopHolder {
  holder: string;
  shares: number | null;
  pct_out: number | null;
  value: number | null;
  date_reported: string;
}

export interface InsiderTransaction {
  date: string;
  insider: string;
  position: string;
  type: 'Sale' | 'Purchase' | 'Award' | 'Gift' | 'Other';
  text: string;
  shares: number | null;
  value: number | null;
}

export interface AnalystUpgrade {
  date: string;
  firm: string;
  to_grade: string;
  from_grade: string;
  action: string;
}

export interface PeHistoryItem {
  date: string;
  pe: number;
}

export interface EnrichedData {
  company_overview: string | null;
  income_statement_annual: FinancialStatement;
  income_statement_quarterly: FinancialStatement;
  balance_sheet_annual: FinancialStatement;
  balance_sheet_quarterly: FinancialStatement;
  cashflow_annual: FinancialStatement;
  cashflow_quarterly: FinancialStatement;
  earnings_history: EarningsHistoryItem[];
  top_holders: TopHolder[];
  insider_transactions: InsiderTransaction[];
  analyst_upgrades_downgrades: AnalystUpgrade[];
  pe_history: PeHistoryItem[];
  next_earnings_date: string | null;
}

export interface StockRecord {
  ticker: string;
  market: Market;
  name: string | null;
  sector: string | null;
  industry: string | null;
  currency: Currency;
  exchange: string | null;
  marketCap: number | null;
  fundamentals: FundamentalsSnapshot;
  news: NewsItem[];
  updatedAt: string;
  /**
   * False when three independent sources agree the ticker no longer trades — no
   * provider quote, absent from the exchange directory, absent from every index
   * we track (`analytics/cron/check_stale_tickers.py`).
   *
   * ⚠️ These three fields were already arriving on the row and typed nowhere.
   * `readStockRow` does `select('*')` and `shallowCamel` renames every key, so
   * `isActive` has been present in memory since the column was added on
   * 2026-08-30 — and nothing read it. Browse, the peer medians, the ticker-request
   * route and the listings-status route all filter on it; the detail page did not,
   * so `/stocks/us/BK` rendered a price frozen at delisting exactly as if it were
   * live (audit F-035). Declaring them is what let the notice be written.
   *
   * Optional because a row written before the column existed has no value, and the
   * safe reading of "unknown" is ACTIVE — the same default `daily_refresh` and
   * `check_field_units` take, so a schema slip cannot silently mark the universe
   * dead.
   */
  isActive?: boolean | null;
  /** The date the sweep retired it. Null while it is trading. */
  inactiveSince?: string | null;
  /** Why the sweep retired it — shown to the reader verbatim is NOT intended. */
  inactiveReason?: string | null;
  companyOverview?: string | null;
  incomeStatementAnnual?: FinancialStatement;
  incomeStatementQuarterly?: FinancialStatement;
  balanceSheetAnnual?: FinancialStatement;
  balanceSheetQuarterly?: FinancialStatement;
  cashflowAnnual?: FinancialStatement;
  cashflowQuarterly?: FinancialStatement;
  earningsHistory?: EarningsHistoryItem[];
  topHolders?: TopHolder[];
  insiderTransactions?: InsiderTransaction[];
  analystUpgradesDowngrades?: AnalystUpgrade[];
  peHistory?: PeHistoryItem[];
  nextEarningsDate?: string | null;
  enrichedUpdatedAt?: string | null;
}

export interface AnalyzeRequest {
  tickers: string[];
  preset: 'short' | 'medium' | 'long' | 'custom';
  pullbackThreshold?: number;
  profitThreshold?: number;
  lookbackBars?: number;
}

// One chunk's worth of results from POST /api/analyze. The Run tab chunks the
// user's selection client-side and POSTs each chunk; the function is stateless
// (no DB write, no runId). The client accumulates these and writes a single
// analysis_runs history row itself — see AnalysisRunRecord.
export interface AnalyzeResponse {
  results: RunResult[];
  unavailable: string[];
  /** The part of `unavailable` that failed for a transient reason: the only ones worth
   *  asking again. The rest had a definite answer (too little history, retired, unknown). */
  errored: string[];
  startedAt: string;
  finishedAt: string;
}

// A Run Analysis history entry. Persisted in analysis_runs as INPUTS ONLY —
// never the computed CycleAnalysis results (CLAUDE.md #15: scores are always
// derived). Powers the "Last Analysis" / Re-run card.
export interface AnalysisRunRecord {
  id: string;
  preset: 'short' | 'medium' | 'long' | 'custom';
  pullbackThreshold: number;
  profitThreshold: number;
  lookbackBars: number;
  tickers: string[];
  tickerCount: number;
  startedAt: string;
  finishedAt: string | null;
  status: 'running' | 'complete' | 'partial' | 'error';
}

export interface UserProfile {
  id: string;
  email: string;
  country: string | null;
  subscriptionStatus:
    | 'trialing'
    | 'active'
    | 'past_due'
    | 'canceled'
    | 'incomplete'
    | null;
  trialEndsAt: string | null;
  acknowledgedDisclaimerAt: string | null;
  createdAt: string;
}

// --- Request a Ticker (universe expansion via the cron-drained queue) -------
// See docs/data-contracts.md §5 + docs/architecture.md §8 (Tier 4).

export type RequestStatus = 'queued' | 'fetched' | 'unsupported' | 'failed';

/**
 * One hit on the Request-a-Ticker search. `covered` = already in `stocks`
 * (analysable now → link to detail). `requestStatus` = its row in
 * `ticker_requests`, if any — GLOBAL, so every user sees "already requested"
 * and nobody double-queues the same symbol.
 */
export interface ListingHit {
  symbol: string; // yfinance format
  name: string | null;
  exchange: string | null;
  market: Market;
  covered: boolean;
  requestStatus: RequestStatus | null;
}

export interface TickerRequest {
  symbol: string;
  market: Market;
  status: RequestStatus;
  requestedAt: string; // ISO 8601
  fetchedAt: string | null;
  lastError: string | null;
}

/**
 * Live status for a symbol the Run couldn't score (the Results "couldn't be
 * scored" strip). Lets the UI show the right state up front instead of only
 * finding out on click: `covered` = in our analysed universe (history still
 * building); `inListings` = a recognised US/AU/CA stock that can be requested;
 * `requestStatus` = its row in the GLOBAL queue, if any. Not in listings + not
 * covered = an unrecognised symbol ("Not covered" — nothing to request).
 */
export interface SkippedStatus {
  inListings: boolean;
  /** In our universe AND still trading — history still building. */
  covered: boolean;
  /** In our universe but marked as no longer trading (beta review C-4) — never rated. */
  retired: boolean;
  requestStatus: RequestStatus | null;
}
