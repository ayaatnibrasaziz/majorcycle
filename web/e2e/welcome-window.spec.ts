import { expect, test, type Page } from '@playwright/test';

import { HAVE_SERVICE_ROLE, createThrowawayUser, type ThrowawayUser } from './lib/throwawayUser';
import { signInAs } from './lib/session';

/**
 * The welcome window is part of the page the server sends, and works before the scripts.
 *
 * Until 2026-12-23 it was a Radix pop-up, which draws only once React has started: a new
 * account looked at a blank page for 2 s on a good phone connection and 7–8 s on a weak
 * one, and 5 of the last 24 people to sign up stopped exactly there. Nothing was red,
 * because every test waits for the window and none asked how long the page was empty.
 */

type Row = { acknowledged_disclaimer_at: string | null; tour_progress: { status: string } | null };
const read = async (u: ThrowawayUser) => u.read<Row>('acknowledged_disclaimer_at, tour_progress');

async function withNewAccount(page: Page, label: string, body: (u: ThrowawayUser) => Promise<void>) {
  const user = await createThrowawayUser(label, { acknowledged_disclaimer_at: null });
  try {
    await signInAs(page, user.email, user.password);
    await expect(page.getByRole('dialog', { name: 'Welcome to MajorCycle' })).toBeVisible({ timeout: 60_000 });
    await body(user);
  } finally {
    await user.remove();
  }
}

test.describe('the welcome window', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL to run');
  test.setTimeout(120_000);

  test('is in the page as sent, and works with no scripts at all', async ({ page, browser }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await withNewAccount(page, 'welcomeraw', async (user) => {
      const html = (await (await page.request.get('/run')).text()).replace(/<script[\s\S]*?<\/script>/g, '');
      for (const words of ['Welcome to MajorCycle', 'I understand and acknowledge', 'Continue to MajorCycle']) {
        expect(html, `"${words}" is not in the page the server sends`).toContain(words);
      }

      // JavaScript off, not blocked: the dev server hides a page until its scripts run.
      const context = await browser.newContext({
        javaScriptEnabled: false,
        storageState: await page.context().storageState(),
        viewport: { width: 360, height: 740 },
      });
      const bare = await context.newPage();
      await bare.goto('/run');
      const gate = bare.getByRole('dialog', { name: 'Welcome to MajorCycle' });
      await expect(gate).toBeVisible();
      const go = gate.getByRole('button', { name: /Continue to MajorCycle/ });

      // CONTROL: without the tick nothing is recorded.
      await go.click();
      await bare.waitForTimeout(1500);
      expect((await read(user)).acknowledged_disclaimer_at, 'recorded without a tick').toBeNull();

      await gate.getByText(/I understand and acknowledge/).click();
      await expect(gate.getByRole('checkbox')).toBeChecked();
      await go.click();
      await expect
        .poll(async () => (await read(user)).acknowledged_disclaimer_at, { timeout: 30_000 })
        .not.toBeNull();
      expect((await read(user)).tour_progress?.status).toBe('due');
      await expect(gate).toHaveCount(0, { timeout: 30_000 });
      await context.close();
    });
  });

  test('a tick made before the scripts arrive is kept, and Continue opens the product', async ({ page }) => {
    await withNewAccount(page, 'welcomeearly', async (user) => {
      let release = () => {};
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route((url) => url.pathname.endsWith('.js'), async (route) => {
        await held;
        await route.continue();
      });
      await page.goto('/run', { waitUntil: 'commit' });
      const gate = page.getByRole('dialog', { name: 'Welcome to MajorCycle' });
      await gate.getByRole('checkbox').check();
      release();
      const go = gate.getByRole('button', { name: /Continue to MajorCycle/ });
      // React has the page once it says the button is ready, which is also the tick kept.
      await expect(go).toHaveAttribute('aria-disabled', 'false', { timeout: 60_000 });
      await expect(gate.getByRole('checkbox')).toBeChecked();
      await go.click();
      await expect(gate).toHaveCount(0, { timeout: 60_000 });
      await expect(page.locator('[data-tour-panel]')).toBeVisible({ timeout: 60_000 });
      expect((await read(user)).acknowledged_disclaimer_at).not.toBeNull();
    });
  });
});
