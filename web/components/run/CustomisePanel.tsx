'use client';

import { CsvImport } from './CsvImport';
import { AdvancedFields, type HorizonValue } from './HorizonSettings';
import { MoreLists, SectorIndustryPickers } from './BasketPicker';
import { SelectedTickers } from './SelectedTickers';
import { TickerSearchAdd } from './TickerSearchAdd';
import type { UniverseStock } from '@/lib/universe.server';

/**
 * Everything the Screener folds behind "Customise" (simplify plan, Stage 2): more lists,
 * search, sectors and industries, the selected list, the three horizon numbers and the
 * CSV import. ONE set of contents, drawn three ways by `RunAnalysis` — a sheet from the
 * bottom on a phone, a centred pop-up on a tablet, a card in place on a desktop — so the
 * three cannot drift apart.
 *
 * Everything here ADDS to the selection; only the list cards on the page replace it.
 */
export function CustomisePanel({
  universe,
  selected,
  selectedSet,
  knownTickers,
  retiredTickers,
  horizon,
  onHorizonChange,
  onAdd,
  onRemove,
  onClear,
  wide,
}: {
  universe: UniverseStock[];
  selected: string[];
  selectedSet: Set<string>;
  knownTickers: Set<string>;
  retiredTickers: Set<string>;
  horizon: HorizonValue;
  onHorizonChange: (v: HorizonValue) => void;
  onAdd: (tickers: string[], source: string) => void;
  onRemove: (ticker: string) => void;
  onClear: () => void;
  /** Desktop: two columns, the CSV drop area. Otherwise one column and a file button. */
  wide: boolean;
}) {
  const building = (
    <>
      <Group label="More lists">
        <MoreLists universe={universe} onAdd={onAdd} />
      </Group>
      <Group label="Search & add">
        <TickerSearchAdd selected={selectedSet} onAdd={(t) => onAdd([t], 'search')} />
      </Group>
      <Group label="Sector or industry">
        <SectorIndustryPickers universe={universe} onAdd={onAdd} />
      </Group>
    </>
  );
  const csv = (
    <Group label="Import CSV">
      <CsvImport
        variant={wide ? 'zone' : 'button'}
        knownTickers={knownTickers}
        retiredTickers={retiredTickers}
        onAdd={(t) => onAdd(t, 'csv')}
      />
    </Group>
  );
  const list = <SelectedTickers tickers={selected} onRemove={onRemove} onClear={onClear} />;
  const advanced = (
    <Group label="Advanced parameters">
      <AdvancedFields value={horizon} onChange={onHorizonChange} />
    </Group>
  );

  if (wide) {
    return (
      <div className="grid grid-cols-2 gap-x-7">
        <div className="flex min-w-0 flex-col gap-4">
          {building}
          {csv}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {list}
          {advanced}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {building}
      {list}
      {advanced}
      {csv}
    </div>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="run-sublabel">{label}</h3>
      {children}
    </div>
  );
}
