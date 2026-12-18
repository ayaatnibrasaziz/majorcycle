import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Driving the Screener's setup (simplify plan, Stage 2). The extra lists, search,
 * sectors and the CSV import live in "Customise": a sheet on a phone, a pop-up on a
 * tablet, a card in place from 1024px. These helpers open it whichever it is, so a
 * spec does not have to know the width it runs at.
 */

/** Customise's contents, open. Clicks until it is (the toggle is inert until hydrated). */
export async function openCustomise(page: Page): Promise<Locator> {
  const panel = page.locator('[data-dialog-sheet]').or(page.locator('#run-customise'));
  await expect(async () => {
    if (!(await panel.first().isVisible())) await page.locator('[data-customise-toggle]').click();
    await expect(panel.first()).toBeVisible({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  return panel.first();
}

/** Closes the sheet or pop-up; the in-place card has nothing to close. */
export async function closeCustomise(page: Page): Promise<void> {
  const sheet = page.locator('[data-dialog-sheet]');
  if (await sheet.isVisible()) {
    await sheet.getByRole('button', { name: 'Done' }).click();
    await expect(sheet).toHaveCount(0);
  }
}

/** Replaces the selection with the Magnificent Seven — the cheapest real screen. */
export async function pickMagnificentSeven(page: Page): Promise<void> {
  const panel = await openCustomise(page);
  const clear = panel.getByRole('button', { name: 'Clear all' });
  if (await clear.isVisible()) await clear.click();
  await panel.locator('button.basket-chip', { hasText: 'Magnificent Seven' }).click();
  await expect(panel.locator('[data-selected-count]')).toHaveAttribute('data-selected-count', '7');
  await closeCustomise(page);
}

/** Replaces the selection with the given tickers, through the CSV import. */
export async function pickByCsv(page: Page, tickers: string[]): Promise<void> {
  const panel = await openCustomise(page);
  const clear = panel.getByRole('button', { name: 'Clear all' });
  if (await clear.isVisible()) await clear.click();
  const csv = ['Ticker', ...tickers, ''].join('\n');
  await panel
    .locator('input[type="file"]')
    .setInputFiles({ name: 'l.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(panel.locator('[data-selected-count]')).toHaveAttribute(
    'data-selected-count',
    String(tickers.length),
  );
  await closeCustomise(page);
}

/** The one main button under the cards. */
export const runButton = (page: Page) => page.locator('[data-run-dock] button.btn-run');
