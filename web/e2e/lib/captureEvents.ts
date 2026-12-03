import type { Page } from '@playwright/test';

/**
 * Record every Analytics event the page sends, by standing in for Google's `gtag`.
 *
 * `track()` (lib/analytics.ts) calls `window.gtag` whenever one exists, and off the live
 * host nothing else ever installs one, so this stub is the only listener. Returns a
 * reader for the events so far, as `[name, params]` pairs.
 */
export async function captureEvents(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __events: unknown[][]; gtag: (...a: unknown[]) => void };
    w.__events = [];
    w.gtag = (...a: unknown[]) => {
      if (a[0] === 'event') w.__events.push([a[1], a[2]]);
    };
  });
  return () =>
    page.evaluate(
      () => (window as unknown as { __events: Array<[string, Record<string, unknown>]> }).__events ?? [],
    );
}
