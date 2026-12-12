import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';

/**
 * Stocks (simplify plan, Stage 6 — owner-approved designs, built 12 Dec 2026).
 *
 *  - Search first; market chips; Sort, Sector, Industry and the cycle horizon beside the
 *    search from 1024px and in one "Sort & filter" pop-up below it.
 *  - Request a Ticker lives inside the search: a search that finds nothing we cover
 *    offers the request, with everyone's recent requests. `/request` redirects here.
 *  - The "New here?" card is gone.
 *
 * ⚠️ Every request POST in this file is ANSWERED HERE, never sent: a real one would queue
 * a ticker for the nightly refresh to fetch, on the real database (CLAUDE.md rule 20).
 * The listings search is stubbed too, so the rows asserted on cannot change under the
 * test when somebody really requests them.
 */

const FAKE_HITS = [
  { symbol: 'QQZZ.AX', name: 'Test Listing Limited', exchange: 'ASX', market: 'au', covered: false, requestStatus: null },
  { symbol: 'QQZY', name: 'Queued Example Inc.', exchange: 'NASDAQ', market: 'us', covered: false, requestStatus: 'queued' },
];

async function stubListings(page: Page, results: unknown[] = FAKE_HITS) {
  await page.route('**/api/listings/search**', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ results }) }),
  );
}

async function stubRequests(page: Page, post: { status: number; body: unknown }) {
  const posted: string[] = [];
  await page.route('**/api/request-ticker', (r) => {
    if (r.request().method() === 'POST') {
      posted.push(r.request().postData() ?? '');
      return r.fulfill({ status: post.status, contentType: 'application/json', body: JSON.stringify(post.body) });
    }
    return r.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        requests: [
          { symbol: 'AE.V', market: 'ca', status: 'fetched', requestedAt: '2026-12-01T00:00:00Z', fetchedAt: null, lastError: null },
          { symbol: 'ZZZZ', market: 'us', status: 'unsupported', requestedAt: '2026-12-01T00:00:00Z', fetchedAt: null, lastError: null },
        ],
      }),
    });
  });
  return posted;
}

async function openStocks(page: Page, path = '/stocks') {
  await page.goto(path);
  await expect(page.locator('[data-stocks]')).toBeVisible({ timeout: 60_000 });
}

const count = (page: Page) => page.locator('.stocks-count');

test('the "New here?" card is gone from the source as well as the page', () => {
  const page = readFileSync(join(__dirname, '..', 'app', '(app)', 'stocks', 'page.tsx'), 'utf8');
  expect(page).not.toMatch(/StartHere/);
});

test.describe('on a phone', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'set E2E_EMAIL + E2E_PASSWORD to run');
  test.use({ viewport: { width: 375, height: 812 } });

  test('search first, four market chips, and every other filter in one pop-up', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await openStocks(page);
    await expect(page.getByTestId('start-here')).toHaveCount(0);
    const markets = page.getByRole('group', { name: 'Filter by market' }).getByRole('button');
    await expect(markets).toHaveText(['All', 'US', 'AU', 'CA']);
    // Below 1024px the dropdowns and the horizon are not on the page itself.
    await expect(page.locator('#sector-filter')).toBeHidden();
    await expect(page.getByRole('group', { name: 'Major Cycle horizon' })).toBeHidden();

    const all = Number((await count(page).textContent())?.match(/\d+/)?.[0]);
    expect(all).toBeGreaterThan(100);

    const trigger = page.locator('[data-stocks-filter-trigger]');
    await expect(trigger).toHaveAccessibleName('Sort and filter');
    await trigger.click();
    const sheet = page.locator('[data-stocks-filter-sheet]');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: `Show ${all} stocks` })).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Reset' })).toBeDisabled();
    await sheet.getByLabel('Sector').selectOption('Technology');
    // The button counts what the list will show, before the pop-up is closed.
    const shown = sheet.getByRole('button', { name: /^Show \d+ stocks?$/ });
    const n = Number((await shown.textContent())?.match(/\d+/)?.[0]);
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThan(all);
    await shown.click();
    await expect(sheet).toHaveCount(0);
    await expect(count(page)).toContainText(`${n} stock`);
    await expect(trigger).toHaveAccessibleName('Sort and filter, 1 applied');
    // Kept in the address, so Back from a stock restores it (beta review E-10).
    await expect(page).toHaveURL(/sector=Technology/);

    await trigger.click();
    await page.locator('[data-stocks-filter-sheet]').getByRole('button', { name: 'Reset' }).click();
    await expect(page.locator('[data-stocks-filter-sheet]').getByRole('button', { name: `Show ${all} stocks` })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAccessibleName('Sort and filter');
  });

  test('an invalid Custom value is said on the page, with the way back to it', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await openStocks(page);
    await page.locator('[data-stocks-filter-trigger]').click();
    const sheet = page.locator('[data-stocks-filter-sheet]');
    await sheet.getByRole('button', { name: 'Custom' }).click();
    await sheet.getByRole('spinbutton', { name: 'Pullback Threshold %' }).fill('-99');
    await expect(sheet.getByText('Min -30.')).toBeVisible();
    await page.keyboard.press('Escape');
    const note = page.locator('.stocks-custom-note.stocks-narrow');
    await expect(note).toContainText('until then, stocks open with the Medium horizon');
    // An invalid Custom opens stocks on Medium: the links carry no preset.
    await expect(page.getByRole('list', { name: 'Stocks' }).getByRole('link').first()).not.toHaveAttribute('href', /preset/);
    await note.getByRole('button', { name: 'Fix it' }).click();
    await expect(page.locator('[data-stocks-filter-sheet]')).toBeVisible();
    // Put it back, so the next test on this browser profile starts on Medium.
    await page.locator('[data-stocks-filter-sheet]').getByRole('button', { name: 'Reset' }).click();
  });

  test('a search that finds nothing we cover offers the request — and says when it worked', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await stubListings(page);
    const posted = await stubRequests(page, { status: 200, body: { ok: true } });
    await openStocks(page);
    await page.locator('#browse-search').fill('qqzz test listing');
    const card = page.locator('[data-request-in-search]');
    await expect(card.getByRole('heading', { name: 'Not covered yet' })).toBeVisible();
    const row = card.locator('li', { hasText: 'Test Listing Limited' });
    await expect(row).toContainText('QQZZ');
    await expect(row).toContainText('AU');
    // A ticker someone else already asked for is not offered twice.
    await expect(card.locator('li', { hasText: 'Queued Example' }).getByText('Requested')).toBeVisible();
    // Everyone's recent requests, under it, in the same words as everywhere else.
    await expect(card.getByRole('heading', { name: 'Recent requests' })).toBeVisible();
    await expect(card.getByRole('link', { name: /Available now/ })).toHaveAttribute('href', '/stocks/ca/AE.V');
    await expect(card.getByText('Not supported')).toBeVisible();

    await row.getByRole('button', { name: 'Request QQZZ' }).click();
    const note = card.locator('[data-request-notice]');
    await expect(note).toHaveAttribute('role', 'status');
    await expect(note).not.toHaveClass(/req-notice--error/);
    await expect(note).toContainText('QQZZ requested');
    await expect(row.getByText('Requested')).toBeVisible();
    expect(posted).toEqual([JSON.stringify({ symbol: 'QQZZ.AX' })]);
  });

  test('a refused request keeps the server’s own words, as a failure', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await stubListings(page);
    await stubRequests(page, { status: 404, body: { error: 'Not a known US/AU/CA listed stock' } });
    await openStocks(page);
    await page.locator('#browse-search').fill('qqzz test listing');
    await page.locator('[data-request-in-search]').getByRole('button', { name: 'Request QQZZ' }).click();
    const note = page.locator('[data-request-notice]');
    await expect(note).toHaveAttribute('role', 'alert');
    await expect(note).toHaveClass(/req-notice--error/);
    await expect(note).toContainText('Not a known US/AU/CA listed stock');
  });

  test('no listing at all says so, and filters that exclude everything say THAT', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await stubListings(page, []);
    await stubRequests(page, { status: 500, body: {} });
    await openStocks(page);
    await page.locator('#browse-search').fill('qqzzqq nothing');
    const none = page.locator('[data-request-in-search]');
    await expect(none.getByRole('heading', { name: 'Not found' })).toBeVisible();
    await expect(none).toContainText('No matching US, Australian, or Canadian stock.');
    // Nothing to request, so it does not say "Request it".
    await expect(none).not.toContainText('Request it');
    // No words typed, nothing left by the filters: not a coverage question at all.
    await openStocks(page, '/stocks?industry=No%20Such%20Industry');
    await expect(page.getByRole('heading', { name: 'No stocks match these filters' })).toBeVisible();
    await expect(page.locator('[data-request-in-search]')).toHaveCount(0);
  });
});

test.describe('on a desktop', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'set E2E_EMAIL + E2E_PASSWORD to run');
  test.use({ viewport: { width: 1280, height: 860 } });

  test('Sort, Sector, Industry and the horizon sit beside the search; no pop-up', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await openStocks(page);
    await expect(page.locator('[data-stocks-filter-trigger]')).toBeHidden();
    for (const label of ['Sort by', 'Sector', 'Industry']) await expect(page.getByLabel(label, { exact: true })).toBeVisible();
    const horizon = page.getByRole('group', { name: 'Major Cycle horizon' });
    await expect(horizon.getByRole('button')).toHaveText(['Short', 'Medium', 'Long', 'Custom']);
    await horizon.getByRole('button', { name: 'Long' }).click();
    await expect(page.getByRole('list', { name: 'Stocks' }).getByRole('link').first()).toHaveAttribute('href', /\?preset=long$/);
    await horizon.getByRole('button', { name: 'Medium' }).click();
    await expect(page.getByRole('list', { name: 'Stocks' }).getByRole('link').first()).not.toHaveAttribute('href', /preset/);
  });

  test('a pop-up opened on a tablet closes when the window widens past 1024px', async ({ page }) => {
    test.setTimeout(150_000);
    await page.setViewportSize({ width: 900, height: 860 });
    await signIn(page);
    await openStocks(page);
    await page.locator('[data-stocks-filter-trigger]').click();
    await expect(page.locator('[data-stocks-filter-sheet]')).toBeVisible();
    await page.setViewportSize({ width: 1280, height: 860 });
    await expect(page.locator('[data-stocks-filter-sheet]')).toHaveCount(0);
    await expect(page.locator('#sector-filter')).toBeVisible();
  });

  test('a search that found SOME stocks still offers the request search, on demand', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await stubListings(page);
    await stubRequests(page, { status: 500, body: {} });
    await openStocks(page);
    await page.locator('#browse-search').fill('Gold');
    await expect(page.getByRole('list', { name: 'Stocks' }).getByRole('link').first()).toBeVisible();
    await expect(page.locator('[data-request-in-search]')).toHaveCount(0);
    await page.locator('[data-request-open]').click();
    await expect(page.locator('[data-request-in-search]').getByRole('heading', { name: 'Not covered yet' })).toBeVisible();
  });

  test('/request still lands somewhere useful, carrying the search', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await page.goto('/request?q=BHP');
    await expect(page).toHaveURL(/\/stocks\?q=BHP$/);
    await expect(page.locator('#browse-search')).toHaveValue('BHP');
    await page.goto('/request');
    await expect(page).toHaveURL(/\/stocks$/);
  });
});
