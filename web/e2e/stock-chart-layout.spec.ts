import { expect, test } from '@playwright/test';

import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';

/**
 * The Cycle tab's two charts read as one picture (owner, 12 Dec): Technical Levels
 * sit ABOVE the price chart, so the price chart meets the Drawdown/Profit chart
 * directly below it, and that chart's four figures sit UNDER it — the same four in
 * Drawdown and in Profit mode.
 */
test.describe('the Cycle tab charts', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account');

  for (const width of [375, 1280]) {
    test(`at ${width}px: levels above the price chart, four figures under the drawdown chart`, async ({ page }) => {
      test.setTimeout(120_000);
      await signIn(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/stocks/us/AAPL#cycle');
      const drawdown = page.locator('[data-drawdown-chart]');
      await expect(drawdown).toBeVisible({ timeout: 90_000 });

      const price = page.locator('[data-price-chart]');
      const levels = page.locator('[data-technical-levels]');
      await expect(levels).toBeVisible();
      const lb = (await levels.boundingBox())!;
      const pb = (await price.boundingBox())!;
      expect(lb.y + lb.height, 'Technical Levels must end above the price chart').toBeLessThanOrEqual(pb.y);

      const card = page.locator('.card', { has: drawdown }).last();
      for (const mode of ['Drawdown', 'Profit'] as const) {
        await card.getByRole('button', { name: mode, exact: true }).click();
        const pills = card.locator('.stats-row .stat-pill');
        await expect(pills).toHaveCount(4);
        await expect(pills.locator('.stat-pill-label')).toHaveText(
          mode === 'Drawdown'
            ? ['Current', 'Typical', 'Lower Bound', 'Low points']
            : ['Current', 'Typical', 'Upper Bound', 'High points'],
        );
        const db = (await drawdown.boundingBox())!;
        const first = (await pills.first().boundingBox())!;
        expect(first.y, `${mode}: the figures must sit under the chart`).toBeGreaterThanOrEqual(db.y + db.height);
      }
    });
  }
});
