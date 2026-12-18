import { expect, type Locator } from '@playwright/test';

/**
 * Wait until React has taken over this element, so a press reaches its handler.
 *
 * A server-rendered button is visible before its script runs, and a press in that
 * window is simply lost: on a cold dev server that window is several seconds, so a
 * test that clicks the moment the page shows can see nothing happen (13 Dec: both
 * "Show more" tests failed this way, the page itself was fine). React marks each
 * element it owns with a `__reactProps…` key — the only signal that the handler is
 * attached rather than merely that the page has painted.
 */
export async function untilHydrated(target: Locator): Promise<Locator> {
  await expect
    .poll(() => target.evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps'))), {
      timeout: 30_000,
    })
    .toBe(true);
  return target;
}
