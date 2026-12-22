import { expect, test } from '@playwright/test';

import { passCaptchaForTests } from './lib/captcha';
import { createThrowawayUser, HAVE_SERVICE_ROLE, type ThrowawayUser } from './lib/throwawayUser';

/**
 * A reader who pressed "Start 7-day free trial" on /pricing and then signed up lands on
 * /account with the trial window OPEN, on the plan they chose (2026-12-21: it was closed,
 * on a page saying "Free plan", while a paid ad was sending people down this road).
 * Coming back to the page must not open it again.
 */
test.describe('the trial window after /pricing', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'needs the service role');
  let u: ThrowawayUser;
  test.beforeAll(async () => {
    u = await createThrowawayUser('trialwin', { country: 'PH' });
  });
  test.afterAll(async () => u?.remove());

  test('opens on the chosen plan once, and a plain visit leaves it shut', async ({ page }) => {
    await passCaptchaForTests(page);
    await page.goto(`/login?next=${encodeURIComponent('/account?plan=annual')}`);
    await page.locator('input[type=email]').fill(u.email);
    await page.locator('input[type=password]').fill(u.password);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await page.waitForURL(/\/account/, { timeout: 45_000 });

    const dialog = page.getByRole('dialog');
    await expect(dialog).toContainText('Start your 7-day free trial');
    await expect(dialog.getByRole('button', { name: /annual/i })).toHaveAttribute('aria-pressed', 'true');
    await expect(dialog).toContainText('\u20b1899');
    // The focus ring sits on the chosen plan, never on Monthly beside a yearly price.
    await expect(dialog.getByRole('button', { name: /annual/i })).toBeFocused();
    await expect.poll(() => new URL(page.url()).search).toBe('');

    // What is paid today is said under the price, and never at the cost of the button:
    // it stays on screen on a small iPhone inside Facebook (375 x 600), on either plan.
    await page.setViewportSize({ width: 375, height: 600 });
    await expect(dialog.getByTestId('trial-today')).toContainText('You pay \u20b10 today');
    for (const plan of [/annual/i, /^monthly/i]) {
      await dialog.getByRole('button', { name: plan }).click();
      await expect(dialog.getByRole('button', { name: 'Start 7-day free trial' })).toBeInViewport({ ratio: 1 });
    }

    await page.reload();
    await expect(page.getByRole('button', { name: 'Start free trial' })).toBeVisible();
    await expect(dialog).toHaveCount(0);
  });
});
