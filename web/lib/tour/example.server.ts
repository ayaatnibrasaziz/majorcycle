import 'server-only';

import data from '@/lib/tour/example-screen.json';
import type { TourMarket } from '@/lib/tour/progress';

/**
 * The tour's example screen: one REAL Long-Term screen of every company, captured on one
 * day by `scripts/build-tour-example.py`, cut to the list the reader picked.
 *
 * ⚠️ Server only. These are our scores, so they are served to a signed-in reader by
 * `/api/tour-example` and never compiled into a page's JavaScript (CLAUDE.md 11b).
 */
export function exampleScreen(market: TourMarket): { asOf: string; cols: string[]; rows: unknown[][] } {
  const { asOf, cols, rows, lists } = data as unknown as {
    asOf: string;
    cols: string[];
    rows: unknown[][];
    lists: Record<string, string[]>;
  };
  if (market === 'all') return { asOf, cols, rows };
  const keep = new Set(lists[market]);
  const t = cols.indexOf('ticker');
  return { asOf, cols, rows: rows.filter((r) => keep.has(r[t] as string)) };
}
