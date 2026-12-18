import { expect, test } from '@playwright/test';

import { HAVE_SERVICE_ROLE, createThrowawayUser, type ThrowawayUser } from './lib/throwawayUser';
import { signInAs } from './lib/session';
import { pickByCsv } from './lib/screener';

/**
 * The end-of-screen re-check asks again ONLY about tickers that failed for a transient
 * reason (owner, 2026-12-19: "make the run analysis faster").
 *
 * The server says which tickers had no result (`unavailable`) and which of those FAILED
 * (`errored`). A company with too little history for the horizon is a definite answer;
 * re-asking it one at a time gave the same answer, and every Long screen ended with ~15 of
 * those round trips from the reader's phone. A failure is still asked again, alone, which is
 * what turns a read timeout into a result (lib/analysis.tsx, the reconciliation pass).
 *
 * The server is answered by the test, so no screen runs on the database.
 */

const TICKERS = ['AAPL', 'MSFT', 'KO', 'JNJ', 'XOM'];
const SHORT_HISTORY = 'KO'; // a definite "no result"
const FLAKY = 'JNJ'; // failed once, fine when asked alone

function row(ticker: string) {
  return { ticker, name: ticker, market: 'US', overall_rating: 60, rating_tier: 'Constructive' };
}

test.describe('the end-of-screen re-check', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL to run');
  test.setTimeout(180_000);

  let user: ThrowawayUser;
  test.beforeAll(async () => {
    user = await createThrowawayUser('recheck', { subscription_status: 'active', grace_until: null, billing_blocked: false });
  });
  test.afterAll(async () => user?.remove());

  test('asks again only about a ticker that failed, never one with a definite answer', async ({ page }) => {
    const asked: string[][] = [];
    await page.route('**/api/analyze**', async (route) => {
      const { tickers } = route.request().postDataJSON() as { tickers: string[] };
      asked.push(tickers);
      // FLAKY fails the first time it is asked, and works after.
      const retried = asked.flat().filter((t) => t === FLAKY).length > 1;
      const results = tickers
        .filter((t) => t !== SHORT_HISTORY && (retried || t !== FLAKY))
        .map(row);
      const unavailable = tickers.filter((t) => t === SHORT_HISTORY || (!retried && t === FLAKY));
      const errored = retried ? [] : tickers.filter((t) => t === FLAKY);
      await route.fulfill({ json: { results, unavailable, errored } });
    });

    await signInAs(page, user.email, user.password);
    await page.goto('/run');
    await pickByCsv(page, TICKERS);
    await expect(page.getByRole('button', { name: new RegExp(`^Run Analysis · ${TICKERS.length}`) })).toBeEnabled();
    await page.getByRole('button', { name: /^Run Analysis/ }).click();
    // A finished screen stays here and offers its results.
    await expect(page.getByRole('button', { name: /View Full Results/ })).toBeVisible({ timeout: 90_000 });
    // 4 scored: the flaky one recovered when asked alone, the short-history one did not.
    await expect(page.getByText('Constructive or Better')).toBeVisible();
    await expect(page.locator('.rc-stat-row')).toContainText(/Stocks Scored\s*4(?!\d)/);

    const times = (t: string) => asked.flat().filter((x) => x === t).length;
    // The failure was asked again…
    expect(times(FLAKY), 'a ticker that FAILED is asked again').toBeGreaterThan(1);
    // …and the definite answer was not. This is the half that saves the reader time; a
    // client that re-asks everything (the old behaviour) fails here.
    expect(times(SHORT_HISTORY), 'a ticker with too little history is asked once').toBe(1);
  });
});
