import { setExampleScreen } from '@/lib/analysis';
import type { RunResult } from '@/lib/types';
import type { TourMarket, TourProgress } from '@/lib/tour/progress';

/*
 * The tour's two conversations with our server. Saves go out one at a time and in order,
 * so a slow one can never land after a newer one and send the reader back a step.
 */
let queue: Promise<unknown> = Promise.resolve();
let newest: TourProgress | null = null;

export function saveTourProgress(progress: TourProgress): void {
  newest = progress;
  queue = queue.then(async () => {
    if (newest !== progress) return; // a later step is already waiting: skip to it
    const send = () =>
      fetch('/api/tour', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(progress),
        keepalive: true,
      }).then(
        (r) => r.ok || r.status === 400 || r.status === 401,
        () => false,
      );
    if (!(await send())) {
      await new Promise((r) => setTimeout(r, 1500));
      if (newest === progress) await send();
    }
  });
}

export const MARKET_NAME: Record<TourMarket, string> = {
  asx200: 'ASX 200',
  sp500: 'S&P 500',
  tsx60: 'S&P/TSX 60',
  all: 'all-stocks',
};

/** The day the stored example was scored, as the page and the card both say it. */
export function exampleDate(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const loaded = new Map<TourMarket, { results: RunResult[]; asOf: string }>();

/** Fetch the stored example for a list and show it. False when it could not be fetched. */
export async function showExample(market: TourMarket): Promise<RunResult[] | null> {
  let got = loaded.get(market);
  if (!got) {
    try {
      const res = await fetch(`/api/tour-example?list=${market}`);
      if (!res.ok) return null;
      const { asOf, cols, rows } = (await res.json()) as { asOf: string; cols: string[]; rows: unknown[][] };
      got = {
        asOf,
        results: rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])) as unknown as RunResult),
      };
      if (got.results.length === 0) return null;
      loaded.set(market, got);
    } catch {
      return null;
    }
  }
  setExampleScreen({ ...got, label: MARKET_NAME[market] });
  return got.results;
}

export function hideExample(): void {
  setExampleScreen(null);
}
