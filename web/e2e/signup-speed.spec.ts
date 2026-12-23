import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { CLIENT_LOAD_FAILED } from '../lib/supabase/later';

/**
 * The step every ad visitor takes: tap "Sign up free", get the form (2026-12-23).
 *
 * On a slowed phone it took 2 s: Next fetched nothing until the tap, then ~240 KB of
 * sign-in library was unpacked before the form could appear, and Google's button and
 * Cloudflare's box each moved the page under the reader's finger. Real phones scored
 * /signup 74 of 100 while the home page scored 99.
 *
 * No account is made and nothing reaches Supabase in this file.
 */

const read = (p: string) => readFileSync(path.join(__dirname, '..', p), 'utf8');

/**
 * Cut the sign-in library off by what is IN the file, since its name changes per build.
 * ⚠️ By its own class name: our Google button calls `signInWithIdToken`, so matching that
 * cut off the form itself.
 */
async function withoutTheLibrary(page: Page): Promise<{ blocked: number }> {
  const seen = { blocked: 0 };
  await page.route('**/_next/static/**/*.js*', async (route) => {
    const res = await route.fetch();
    if ((await res.text()).includes('class GoTrueClient')) {
      seen.blocked += 1;
      return route.abort();
    }
    return route.fulfill({ response: res });
  });
  return seen;
}

test('every "sign up" button on the way in fetches the form before it is pressed', () => {
  // ⚠️ Source, not behaviour: the dev server the suite runs on never prefetches.
  for (const file of ['app/(public)/page.tsx', 'components/PublicHeader.tsx']) {
    const links = read(file).match(/<Link href="\/signup"[^>]*>/g) ?? [];
    expect(links.length, `${file}: no sign-up link found, so this proves nothing`).toBeGreaterThan(0);
    for (const link of links) expect(link, file).toContain('prefetch');
  }
  expect(read('components/PublicHeader.tsx')).toMatch(/<Link href=\{a\.href\} prefetch>/);
});

for (const form of [
  { path: '/signup', button: /^create free account$/i, password: 'a-long-test-password-1' as string | null, shift: 1 },
  { path: '/login', button: /^sign in$/i, password: 'a-long-test-password-1', shift: 1 },
  // Short enough to sit in the middle of the screen, so it re-centres by part of the growth.
  { path: '/reset-password', button: /^send reset link$/i, password: null, shift: 20 },
]) {
  test(`${form.path}: the form works before the sign-in library arrives, and says so if it never does`, async ({ page }) => {
    const library = await withoutTheLibrary(page);
    await page.goto(form.path);
    const button = page.locator('form').getByRole('button', { name: form.button });
    // Enabled means React owns the form: it did not wait for the library.
    await expect(button).toBeEnabled({ timeout: 30_000 });
    await page.fill('input#email', 'nobody@example.com');
    if (form.password) await page.fill('input#password', form.password);
    await button.click();
    await expect(page.getByText(CLIENT_LOAD_FAILED)).toBeVisible({ timeout: 30_000 });
    // And the reader can press again.
    await expect(button).toBeEnabled();
    // CONTROL: the library really was cut off, or none of the above means anything.
    expect(library.blocked).toBeGreaterThan(0);
  });

  test(`${form.path}: the human check's box never moves the button`, async ({ page }) => {
    await page.route(/challenges\.cloudflare\.com/, (r) => r.abort());
    await page.setViewportSize({ width: 360, height: 780 });
    await page.goto(form.path);
    const button = page.locator('form').getByRole('button', { name: form.button });
    const slot = page.locator('.turnstile-slot');
    await expect(slot).toBeAttached({ timeout: 30_000 });
    // With no Cloudflare the form shows its own notice in the same place; let it settle.
    await expect(page.getByText(/quick security check/)).toBeVisible({ timeout: 40_000 });
    const top = async () => (await button.boundingBox())!.y;
    const before = await top();
    const formBefore = (await page.locator('form').boundingBox())!.height;
    await slot.evaluate((el) => ((el as HTMLElement).style.height = '65px'));
    expect(Math.abs((await top()) - before)).toBeLessThan(form.shift);
    // CONTROL: the box did take up room; it simply took it below the button.
    expect((await page.locator('form').boundingBox())!.height).toBeGreaterThan(formBefore + 60);
  });
}

test("Google's button keeps its place while it loads", async ({ page }) => {
  // CI has no Google client id and draws the plain fallback button, so the rule itself is
  // read from the source there; everywhere else it is measured too.
  expect(read('components/GoogleSignIn.tsx')).toMatch(/data-google-button[\s\S]{0,400}\bh-\[44px\]/);
  await page.route(/accounts\.google\.com/, (r) => r.abort());
  await page.goto('/signup');
  const host = page.locator('[data-google-button]');
  if ((await host.count()) === 0) return;
  // React must own the page first: a box filled before that makes it draw the page again.
  await expect(page.locator('form').getByRole('button', { name: /^create free account$/i })).toBeEnabled({ timeout: 30_000 });
  const terms = page.getByText(/By creating an account/);
  const before = (await terms.boundingBox())!.y;
  // What Google does for a frame: its placeholder and the finished button, both at once.
  await host.evaluate((el) => {
    el.innerHTML = '<div><div style="height:44px;width:200px"></div><div style="height:36px;width:200px"></div></div>';
  });
  expect((await terms.boundingBox())!.y).toBe(before);
});
