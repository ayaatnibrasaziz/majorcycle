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

  /**
   * Continue without the tick (owner, 2026-12-24): one new account pressed it six times and
   * left. The page answers in its own words beside the box, the box is brought into view
   * only when it is out of view, and nothing already on screen moves.
   */
  test('Continue without the tick says so, shows the box, and moves nothing', async ({ page }) => {
    await withNewAccount(page, 'welcometick', async (user) => {
      for (const [width, height] of [
        [320, 568],
        [360, 640],
        [390, 844],
        [640, 300],
        // Shorter than any phone: the one way the box can be off screen while the button is on it.
        [640, 120],
        [844, 390],
        [768, 1024],
        [1280, 800],
      ] as const) {
        const at = `${width}x${height}`;
        await page.setViewportSize({ width, height });
        await page.goto('/run');
        const gate = page.getByRole('dialog', { name: 'Welcome to MajorCycle' });
        const box = gate.getByRole('checkbox');
        const go = gate.getByRole('button', { name: /Continue to MajorCycle/ });
        await expect(go).toHaveAttribute('aria-disabled', 'true', { timeout: 60_000 });
        await expect(gate.getByText('Tick this box to continue')).toHaveCount(0);

        await go.evaluate((el) => {
          el.closest('form')!.scrollTop = 1e6;
          el.scrollIntoView({ block: 'nearest' });
        });
        if (height === 120) {
          await gate.evaluate((form) => {
            const b = form.querySelector('button[type=submit]')!.getBoundingClientRect();
            form.scrollTop += b.top - 10; // the button at the top edge, the box above it
          });
        }
        const rects = () =>
          gate.evaluate((form) => {
            const of = (s: string) => {
              const r = form.querySelector(s)!.getBoundingClientRect();
              return { top: r.top, bottom: r.bottom };
            };
            const f = form.getBoundingClientRect();
            return { box: of('#ack'), go: of('button[type=submit]'), top: f.top, bottom: Math.min(f.bottom, innerHeight) };
          });
        const inSight = (r: Awaited<ReturnType<typeof rects>>) => r.box.top >= r.top && r.box.bottom <= r.bottom;
        const before = await rects();
        if (height === 120) expect(inSight(before), 'CONTROL: the box starts out of sight').toBe(false);

        const press = async () => {
          const b = (await go.boundingBox())!;
          await page.mouse.click(b.x + b.width / 2, Math.min(b.y + b.height / 2, height - 4));
        };
        await press();
        const says = gate.getByRole('alert').filter({ hasText: 'Tick this box to continue' });
        await expect(says, at).toBeVisible();
        await expect(box, at).toBeFocused();
        await expect(box).toHaveAttribute('aria-describedby', 'ack-missing');
        const after = await rects();
        expect(inSight(after), `${at}: the box is on screen`).toBe(true);
        if (inSight(before)) {
          expect(Math.abs(after.box.top - before.box.top), `${at}: the box moved`).toBeLessThan(1);
          // The button lifts by 1px under a pointer (its hover); anything more is a jump.
          expect(Math.abs(after.go.top - before.go.top), `${at}: the button moved`).toBeLessThan(1.5);
        }
        // A second press changes nothing but is answered.
        await go.focus();
        await page.keyboard.press('Enter');
        await expect(box).toBeFocused();
        await expect(says).toBeVisible();
        const again = await rects();
        expect(again.box, `${at}: a second press moved the box`).toEqual(after.box);
        expect(Math.abs(again.go.top - after.go.top), `${at}: a second press moved the button`).toBeLessThan(1.5);

        await gate.getByText(/I understand and acknowledge/).click();
        await expect(box).toBeChecked();
        await expect(says).toHaveCount(0);
        await expect(go).toHaveAttribute('aria-disabled', 'false');
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), at).toBeLessThanOrEqual(0);
      }
      expect((await read(user)).acknowledged_disclaimer_at, 'recorded without Continue').toBeNull();
    });
  });
});
