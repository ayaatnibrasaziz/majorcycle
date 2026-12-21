// Ready-made ticker baskets for the Run Analysis tab.
//
// Baskets solve the "blank canvas" problem for a beginner who lands on Run
// Analysis without a ticker list of their own — one click fills the selection.
// Every basket here resolves from the light, day-cached universe index
// (UniverseStock[]) the page already loads — no new data or tables.
//
// REGISTRY by design: a future "My Watchlist" basket (Phase 2, once watchlists
// exist) drops in as one more entry, resolved against the user's saved tickers
// instead of the universe.

import type { IndexMembership } from '@/lib/types';
import type { UniverseStock } from '@/lib/universe.server';

// "Magnificent Seven" — the one lightly-curated themed basket. Stored in
// yfinance/native format; intersected with the universe so a name we don't
// cover is silently dropped rather than failing the run.
export const MAG7 = ['AAPL', 'MSFT', 'GOOGL', 'AMZN', 'NVDA', 'META', 'TSLA'] as const;

/** A selectable basket. `resolve` returns storage-format tickers, deduped. */
export interface Basket {
  id: string;
  label: string;
  description: string;
  resolve: (universe: UniverseStock[]) => string[];
}

// Index baskets resolve to the ACTUAL index constituents we cover — the
// intersection of the membership list (from the `index_membership` table, refreshed
// nightly from official ETF holdings; see index-membership.server.ts) with the
// universe. This is deliberately NOT "every <market> equity we cover": that would
// silently absorb Request-a-Ticker additions into "S&P 500" etc. A constituent we
// don't cover just doesn't appear.
function byIndex(members: string[]): (u: UniverseStock[]) => string[] {
  const set = new Set(members);
  return (universe) => universe.filter((s) => set.has(s.ticker)).map((s) => s.ticker);
}

/** The three index baskets, built from membership loaded at request time. */
export function buildIndexBaskets(membership: IndexMembership): Basket[] {
  return [
    {
      id: 'sp500',
      label: 'S&P 500',
      description: 'S&P 500 constituents we cover',
      resolve: byIndex(membership.sp500),
    },
    {
      id: 'asx200',
      label: 'ASX 200',
      description: 'ASX 200 constituents we cover',
      resolve: byIndex(membership.asx200),
    },
    {
      id: 'tsx60',
      label: 'S&P/TSX 60',
      description: 'S&P/TSX 60 constituents we cover',
      resolve: byIndex(membership.tsx60),
    },
  ];
}

// Every company we cover, in one click (owner, 2026-12-04), and the FIRST basket on
// the list (owner, 2026-12-05). `universe` is already the ACTIVE list (retired
// companies are left out by fetchUniverseIndex), so this is "everything a run can
// score", not every row in the table.
export const ALL_BASKET: Basket = {
  id: 'all',
  label: 'All stocks',
  description: 'Every company we cover, in all three markets',
  resolve: (universe) => universe.map((s) => s.ticker),
};

// Top-by-market-cap — a friendly, low-risk default. The universe index is
// already market-cap-descending, so this is just a slice.
export const TOP_BASKETS: Basket[] = [
  {
    id: 'top50',
    label: 'Top 50 largest',
    description: 'The 50 biggest companies by market cap',
    resolve: (universe) => universe.slice(0, 50).map((s) => s.ticker),
  },
  {
    id: 'top100',
    label: 'Top 100 largest',
    description: 'The 100 biggest companies by market cap',
    resolve: (universe) => universe.slice(0, 100).map((s) => s.ticker),
  },
];

export const THEME_BASKETS: Basket[] = [
  {
    id: 'mag7',
    label: 'Magnificent Seven',
    description: 'The seven mega-cap US tech leaders',
    resolve: (universe) => {
      const known = new Set(universe.map((s) => s.ticker));
      return MAG7.filter((t) => known.has(t));
    },
  },
];

/**
 * All non-sector quick baskets, in display order. A factory (not a constant)
 * because the index baskets depend on membership loaded at request time.
 */
export function buildQuickBaskets(membership: IndexMembership): Basket[] {
  return [ALL_BASKET, ...buildIndexBaskets(membership), ...TOP_BASKETS, ...THEME_BASKETS];
}

/**
 * The Screener's four list cards (simplify plan, Stage 2): the three markets and every
 * company we cover. A card REPLACES the selection; everything in Customise ADDS to it.
 * The reader's own market first (`defaultListFor`), then the other two, then All stocks
 * (owner, 2026-12-21): with ASX 200 always first, readers in the Philippines tapped it and
 * met companies they had never heard of.
 */
export function buildListCards(membership: IndexMembership, first: ListCardId): Basket[] {
  const byId = new Map(buildIndexBaskets(membership).map((b) => [b.id, b]));
  const order = [first, ...(['sp500', 'asx200', 'tsx60'] as const).filter((id) => id !== first)];
  return [...order.map((id) => byId.get(id)!), ALL_BASKET];
}

/** Customise's "More lists": they ADD to the selection, as the quick baskets always did. */
export const MORE_LISTS: Basket[] = [...TOP_BASKETS, ...THEME_BASKETS];

export type ListCardId = 'asx200' | 'sp500' | 'tsx60';

/**
 * The list a reader starts on: their own market (simplify plan, Stage 2). The country is
 * the one billing uses (`effectiveBillingCountry` — saved, else where they are), so the
 * screener and the price agree about where the reader is. Anywhere but Australia and
 * Canada starts on the S&P 500.
 */
export function defaultListFor(country: string | null): ListCardId {
  const c = (country ?? '').trim().toUpperCase();
  if (c === 'AU') return 'asx200';
  if (c === 'CA') return 'tsx60';
  return 'sp500';
}

/** Distinct sectors present in the universe, alphabetical. Powers "By sector ▾". */
export function sectorsFromUniverse(universe: UniverseStock[]): string[] {
  const set = new Set<string>();
  for (const s of universe) if (s.sector) set.add(s.sector);
  return [...set].sort((a, b) => a.localeCompare(b));
}

/** Tickers in a given sector (all markets). */
export function tickersInSector(universe: UniverseStock[], sector: string): string[] {
  return universe.filter((s) => s.sector === sector).map((s) => s.ticker);
}

/** Tickers in a given industry (all markets). */
export function tickersInIndustry(universe: UniverseStock[], industry: string): string[] {
  return universe.filter((s) => s.industry === industry).map((s) => s.ticker);
}

/**
 * Industries grouped under their sector, for the Run "By industry ▾" dropdown's
 * native <optgroup>s. There are ~126 industries across 11 sectors, so a flat
 * list is unwieldy — grouping keeps it navigable in one control. A stock with an
 * industry but no sector is filed under "Other". Sectors and the industries
 * within each are alphabetical.
 */
export interface IndustryGroup {
  sector: string;
  industries: string[];
}

export function industriesBySector(universe: UniverseStock[]): IndustryGroup[] {
  const map = new Map<string, Set<string>>();
  for (const s of universe) {
    if (!s.industry) continue;
    const sector = s.sector ?? 'Other';
    (map.get(sector) ?? map.set(sector, new Set()).get(sector)!).add(s.industry);
  }
  return [...map.entries()]
    .map(([sector, set]) => ({
      sector,
      industries: [...set].sort((a, b) => a.localeCompare(b)),
    }))
    .sort((a, b) => a.sector.localeCompare(b.sector));
}
