'use client';

import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';

import { track } from '@/lib/analytics';

import {
  industriesBySector,
  MORE_LISTS,
  sectorsFromUniverse,
  tickersInIndustry,
  tickersInSector,
  type Basket,
} from '@/lib/baskets';
import type { UniverseStock } from '@/lib/universe.server';

/** What each index IS, for a reader who has never met its name (owner, 14 Dec 2026). */
const LIST_SUB: Record<string, string> = {
  asx200: '200 Australian companies',
  sp500: '500 US companies',
  tsx60: '60 Canadian companies',
};

/**
 * The four list cards on the Screener (simplify plan, Stage 2). One tap REPLACES the
 * selection with that list, so a card is a choice rather than an addition, and the one
 * in use reads as pressed. Building a list of your own is Customise's job.
 */
export function ListCards({
  lists,
  active,
  allCount,
  onPick,
}: {
  lists: Basket[];
  /** How many companies "All stocks" holds — counted, never typed. */
  allCount: number;
  /** The list the selection currently IS, or null once anything has been added or removed. */
  active: string | null;
  onPick: (basket: Basket) => void;
}) {
  return (
    <div className="run-list-grid" role="group" aria-label="Choose a list">
      {lists.map((b) => (
        <button
          key={b.id}
          type="button"
          title={b.description}
          aria-pressed={active === b.id}
          onClick={() => {
            track('select_basket', { basket: b.id });
            onPick(b);
          }}
          data-list={b.id}
          className="preset-btn run-list-card"
        >
          <span className="preset-btn-name block">{b.label}</span>
          <span className="run-list-sub">{LIST_SUB[b.id] ?? `${allCount} in all`}</span>
        </button>
      ))}
    </div>
  );
}

/** Customise's "More lists": Top 50, Top 100 and the Magnificent Seven. They ADD. */
export function MoreLists({
  universe,
  onAdd,
}: {
  universe: UniverseStock[];
  /** `source` names where the stocks came from, for analytics only (never a ticker list). */
  onAdd: (tickers: string[], source: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {MORE_LISTS.map((b) => (
        <button
          key={b.id}
          type="button"
          title={b.description}
          aria-label={`${b.label} — ${b.description}`}
          onClick={() => {
            track('select_basket', { basket: b.id });
            onAdd(b.resolve(universe), `basket_${b.id}`);
          }}
          className="basket-chip"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {b.label}
        </button>
      ))}
    </div>
  );
}

// Sectors are an 11+-item list, so they live in a compact dropdown. Industries (~126)
// live in a second dropdown, grouped under their sector via <optgroup>.
export function SectorIndustryPickers({
  universe,
  onAdd,
}: {
  universe: UniverseStock[];
  onAdd: (tickers: string[], source: string) => void;
}) {
  const [sector, setSector] = useState('');
  const [industry, setIndustry] = useState('');
  const sectors = useMemo(() => sectorsFromUniverse(universe), [universe]);
  const industryGroups = useMemo(() => industriesBySector(universe), [universe]);

  // One-shot "add" menus: after adding, reset back to the placeholder so the
  // control reads as an action (not a sticky filter) and the same sector/industry
  // can be picked again. The `sector`/`industry` state exists only to keep the
  // <select> controlled at the placeholder.
  const addSector = (value: string) => {
    if (value) {
      // A sector name is OUR label (from the stored universe), never something typed.
      track('select_basket', { basket: 'sector', sector: value });
      onAdd(tickersInSector(universe, value), 'sector');
    }
    setSector('');
  };

  const addIndustry = (value: string) => {
    if (value) {
      track('select_basket', { basket: 'industry' });
      onAdd(tickersInIndustry(universe, value), 'industry');
    }
    setIndustry('');
  };

  /* ⚠️ `min-w-0 w-full` on each select — Layer H · H1 visual pass, 2026-09-15. A
     native <select> sizes itself to its LONGEST OPTION ("Diversified Telecommunication
     Services" measured 303px), which was once the screener's entire 23px of sideways
     scroll at 320px. In a two-column grid each takes its column and no more. */
  return (
    <div className="grid grid-cols-2 gap-2">
      <select
        aria-label="Add a sector"
        value={sector}
        onChange={(e) => addSector(e.target.value)}
        className="run-select"
      >
        <option value="">+ By sector…</option>
        {sectors.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <select
        aria-label="Add an industry"
        value={industry}
        onChange={(e) => addIndustry(e.target.value)}
        className="run-select"
      >
        <option value="">+ By industry…</option>
        {industryGroups.map((g) => (
          <optgroup key={g.sector} label={g.sector}>
            {g.industries.map((ind) => (
              <option key={ind} value={ind}>
                {ind}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
