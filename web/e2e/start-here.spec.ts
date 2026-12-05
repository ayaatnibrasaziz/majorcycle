/**
 * The "New here? Try these three things" card on Browse (owner-approved, 2026-12-04).
 * Rules in lib/startHere.ts: free accounts only, gone once closed or once EIGHT
 * different stocks have been opened, kept in the browser per account.
 */
import { expect, test, type Page } from '@playwright/test';

import {
  START_HERE_PREFIX,
  START_HERE_STOCKS,
  parseStartHere,
  shouldShowStartHere,
  withOpened,
} from '@/lib/startHere';

import { captureEvents } from './lib/captureEvents';
import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';

test.describe('when the card shows', () => {
  test('it counts DIFFERENT stocks, and stops at eight', () => {
    expect(START_HERE_STOCKS).toBe(8);
    let s = parseStartHere(null);
    expect(shouldShowStartHere(s)).toBe(true);
    for (let i = 0; i < 3; i++) s = withOpened(s, 'AAPL');
    expect(s.opened).toEqual(['AAPL']);
    for (const t of ['MSFT', 'BHP.AX', 'SHOP.TO', 'NVDA', 'TSLA', 'CBA.AX']) s = withOpened(s, t);
    expect(s.opened).toHaveLength(7);
    expect(shouldShowStartHere(s), 'seven is not yet eight').toBe(true);
    s = withOpened(s, 'GOOGL');
    expect(shouldShowStartHere(s)).toBe(false);
    expect(withOpened(s, 'AMZN').opened, 'stops recording at eight').toHaveLength(8);
  });

  test('closing it is for good, and junk in storage is a fresh start', () => {
    expect(shouldShowStartHere({ dismissed: true, opened: [] })).toBe(false);
    for (const raw of ['not json', '{"opened":"AAPL"}', '[]', '{"dismissed":"yes"}']) {
      expect(shouldShowStartHere(parseStartHere(raw)), raw).toBe(true);
    }
  });
});

/** The stored value for the signed-in account, or null. */
async function stored(page: Page) {
  return page.evaluate((prefix) => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)!;
      if (k.startsWith(prefix)) return { key: k, value: localStorage.getItem(k) };
    }
    return null;
  }, START_HERE_PREFIX);
}

test.describe('the card on Browse', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account (free, no plan)');

  let events: Awaited<ReturnType<typeof captureEvents>>;
  const steps = async () =>
    (await events()).filter(([n]) => n === 'start_here').map(([, p]) => p['step']);

  test.beforeEach(async ({ page }) => {
    events = await captureEvents(page);
    await signIn(page);
    await page.goto('/stocks');
    await page.evaluate((p) => {
      for (const k of Object.keys(localStorage)) if (k.startsWith(p)) localStorage.removeItem(k);
    }, START_HERE_PREFIX);
    await page.reload();
  });

  test('Search puts the cursor in the search box; step 3 offers the free screener', async ({ page }) => {
    // The E2E account is free and has never used a free screen, so step 3 is the real
    // screener (lib/freeRuns.ts). The worked example it falls back to once the free
    // screens are used is driven by e2e/free-runs.spec.ts on a throwaway account.
    const card = page.getByTestId('start-here');
    await expect(card).toBeVisible({ timeout: 30_000 });
    await card.getByRole('button', { name: /^Search/ }).click();
    await expect(page.locator('#browse-search')).toBeFocused();

    const screener = card.getByRole('link', { name: /^Try it free/ });
    await expect(screener).toHaveAttribute('href', '/run');
    await expect(card).toContainText('You have 3 free screens.');
    await screener.click();
    await expect(page).toHaveURL(/\/run$/);

    // What the reader did is readable in Analytics, step by step.
    await expect.poll(steps).toEqual(['shown', 'search', 'screener']);
  });

  test('step 2 opens Apple first, then the stock the reader last opened', async ({ page }) => {
    const card = page.getByTestId('start-here');
    await expect(card).toBeVisible({ timeout: 30_000 });
    // Nothing opened yet: Apple, whose page shows both drawdown figures at the top.
    await card.getByRole('link', { name: /^Open AAPL/ }).click();
    await expect(page).toHaveURL(/\/stocks\/us\/AAPL$/);
    await expect.poll(steps).toEqual(['shown', 'compare']);
    // Having opened a stock (KO), the link follows the reader rather than staying on Apple.
    await page.goto('/stocks/us/KO');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
    await page.goto('/stocks');
    await expect(page.getByTestId('start-here').getByRole('link', { name: /^Open KO/ })).toBeVisible({ timeout: 30_000 });
  });

  test('closing it keeps it closed after a reload', async ({ page }) => {
    const card = page.getByTestId('start-here');
    await expect(card).toBeVisible({ timeout: 30_000 });
    await card.getByRole('button', { name: /close these tips/i }).click();
    await expect(card).toHaveCount(0);
    await expect.poll(steps).toEqual(['shown', 'close']);
    await page.reload();
    await expect(page.locator('#browse-search')).toBeVisible();
    await expect(page.getByTestId('start-here')).toHaveCount(0);
  });

  test('opening a stock counts toward eight, and eight hides it', async ({ page }) => {
    await expect(page.getByTestId('start-here')).toBeVisible({ timeout: 30_000 });
    await page.goto('/stocks/us/AAPL');
    await expect.poll(async () => (await stored(page))?.value ?? '', { timeout: 30_000 }).toContain('"AAPL"');

    // Seven more, written directly rather than spending seven of the shared account's
    // daily free views.
    const s = await stored(page);
    await page.evaluate(
      ({ key }) =>
        localStorage.setItem(key, JSON.stringify({ dismissed: false, opened: ['AAPL', 'A', 'B', 'C', 'D', 'E', 'F', 'G'] })),
      { key: s!.key },
    );
    await page.goto('/stocks');
    await expect(page.locator('#browse-search')).toBeVisible();
    await expect(page.getByTestId('start-here')).toHaveCount(0);
    // A hidden card is never reported as shown.
    expect(await steps()).toEqual([]);
  });

  test('the eighth stock reports the card as completed, once', async ({ page }) => {
    // A first stock creates this account's entry; then seven are on record.
    await page.goto('/stocks/us/AAPL');
    await expect.poll(async () => (await stored(page))?.key ?? '', { timeout: 30_000 }).not.toBe('');
    const { key } = (await stored(page))!;
    // Seven OTHER stocks on record (written, not visited: each distinct stock spends one
    // of the shared account's daily free views), so AAPL — already spent — is the eighth.
    await page.evaluate(
      (k) => localStorage.setItem(k, JSON.stringify({ dismissed: false, opened: ['B', 'C', 'D', 'E', 'F', 'G', 'H'] })),
      key,
    );
    await page.reload();
    await expect.poll(steps, { timeout: 30_000 }).toEqual(['completed']);
    await expect.poll(async () => ((await stored(page))?.value ?? '').includes('"AAPL"')).toBe(true);
    // Opening it again sends nothing: eight is already on record.
    await page.reload();
    await page.waitForTimeout(1500);
    expect(await steps()).toEqual([]);
  });
});
