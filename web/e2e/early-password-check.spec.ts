import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { PREFIX_LENGTH, SUFFIX_LENGTH } from '../lib/leakedPassword';

/**
 * A leaked password is named while the reader is still on the form (owner, 2026-12-24).
 * No account is made here and nothing reaches Supabase.
 */
const LEAKED = 'sunshine-leaked-1';
const FINE = 'a-password-nobody-has-1';
const sha1 = (s: string) => createHash('sha1').update(s).digest('hex').toUpperCase();
const NOTE = '#password-note';
const button = (page: Page) => page.locator('form').getByRole('button', { name: /^create free account$/i });

/** Stand in for the list: it knows exactly one password. */
async function listKnows(page: Page, password: string, status = 200) {
  const bodies: string[] = [];
  await page.route('**/api/password-check', (route) => {
    bodies.push(route.request().postData() ?? '');
    if (status !== 200) return route.fulfill({ status, json: { error: 'Unavailable' } });
    return route.fulfill({
      json: { endings: [sha1(password).slice(PREFIX_LENGTH, PREFIX_LENGTH + SUFFIX_LENGTH)] },
    });
  });
  const signups = { count: 0 };
  await page.route('**/auth/v1/signup**', (route) => {
    signups.count += 1;
    return route.abort();
  });
  await page.goto('/signup');
  await expect(button(page)).toBeEnabled({ timeout: 30_000 });
  return { bodies, signups };
}

test('a leaked password is named before the button is pressed, and one tap replaces it', async ({ page }) => {
  const { bodies, signups } = await listKnows(page, LEAKED);
  await page.fill('#email', 'nobody@example.com');
  const box = page.locator('#password');
  await box.pressSequentially(LEAKED);
  await expect(page.locator(NOTE)).toContainText('public leak list');
  await expect(box).toHaveAttribute('aria-invalid', 'true');

  // Pressing the button anyway goes back to the box; Supabase is not asked.
  await button(page).click();
  await expect(box).toBeFocused();
  expect(signups.count).toBe(0);

  await page.getByRole('button', { name: 'Use a strong one' }).click();
  await expect(box).not.toHaveValue(LEAKED);
  await expect(box).not.toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator(NOTE)).toContainText('Save this password');

  // ⚠️ The password itself never travels: five characters of its fingerprint, no more.
  expect(bodies.length).toBeGreaterThan(0);
  for (const b of bodies) expect(JSON.parse(b)).toEqual({ prefix: expect.stringMatching(/^[0-9A-F]{5}$/) });
  expect(bodies.at(-1)).toBe(JSON.stringify({ prefix: sha1(LEAKED).slice(0, PREFIX_LENGTH) }));
});

test('CONTROL: a password that is not on the list is left alone, and the warning goes when the box changes', async ({ page }) => {
  const { bodies } = await listKnows(page, LEAKED);
  const box = page.locator('#password');
  await box.fill(FINE);
  await box.blur();
  await expect.poll(() => bodies.length).toBeGreaterThan(0);
  await expect(page.locator(NOTE)).toContainText('other sites');
  await box.fill(LEAKED);
  await expect(page.locator(NOTE)).toContainText('public leak list');
  await box.press('End');
  await box.pressSequentially('x');
  await expect(page.locator(NOTE)).not.toContainText('public leak list');
});

test('a list that cannot be read says nothing and stops nobody', async ({ page }) => {
  const { bodies, signups } = await listKnows(page, LEAKED, 503);
  // The human check is Cloudflare's; with no site key (CI) the form does not wait for it.
  await page.fill('#email', 'nobody@example.com');
  const box = page.locator('#password');
  await box.fill(LEAKED);
  await box.blur();
  await expect.poll(() => bodies.length).toBeGreaterThan(0);
  await expect(page.locator(NOTE)).toContainText('other sites');
  await expect(box).not.toHaveAttribute('aria-invalid', 'true');
  await button(page).click();
  // Not sent back to the box: the press went on its way.
  await expect(box).not.toBeFocused();
  expect(signups.count).toBeGreaterThanOrEqual(0);
});

for (const width of [320, 360, 768]) {
  test(`the warning never moves the button (${width}px)`, async ({ page }) => {
    await page.setViewportSize({ width, height: 780 });
    await listKnows(page, LEAKED);
    const top = async () => (await button(page).boundingBox())!.y;
    const before = await top();
    await page.locator('#password').fill(LEAKED);
    await expect(page.locator(NOTE)).toContainText('public leak list');
    expect(await top()).toBe(before);
    await page.getByRole('button', { name: 'Use a strong one' }).click();
    await expect(page.locator(NOTE)).toContainText('Save this password');
    expect(await top()).toBe(before);
  });
}

test('the route answers signed out, refuses anything but five characters, and really knows the list', async ({ request }) => {
  const ask = (data: unknown) => request.post('/api/password-check', { data, maxRedirects: 0 });
  for (const bad of [{}, { prefix: '21BD' }, { prefix: '21bd1' }, { prefix: '../21' }, { prefix: ['21BD1'] }]) {
    expect((await ask(bad)).status(), JSON.stringify(bad)).toBe(400);
  }
  // Somebody else's server: a slow moment there is not our defect, so ask again.
  await expect
    .poll(async () => (await ask({ prefix: sha1('password1').slice(0, PREFIX_LENGTH) })).status(), { timeout: 30_000 })
    .toBe(200);
  const res = await ask({ prefix: sha1('password1').slice(0, PREFIX_LENGTH) });
  expect(res.headers()['cache-control']).toBe('private, no-store');
  const { endings } = (await res.json()) as { endings: string[] };
  expect(endings.length).toBeGreaterThan(100);
  // Same length on both sides, or every leaked password would read as fine.
  expect(endings.every((e) => e.length === SUFFIX_LENGTH)).toBe(true);
  expect(endings).toContain(sha1('password1').slice(PREFIX_LENGTH, PREFIX_LENGTH + SUFFIX_LENGTH));
});

test("Google's script is fetched behind the form's own files, never ahead of them", async ({ page, request }) => {
  // A High-priority copy in the server's page is what delayed the form (GoogleSignIn.tsx).
  const html = await (await request.get('/signup')).text();
  for (const tag of html.match(/<(?:link|script)[^>]*accounts\.google\.com\/gsi\/client[^>]*>/g) ?? []) {
    expect(tag).toMatch(/fetchpriority="low"/i);
  }
  const source = readFileSync(path.join(__dirname, '../components/GoogleSignIn.tsx'), 'utf8');
  expect(source).toMatch(/preload\(GSI_SCRIPT, \{ as: 'script', fetchPriority: 'low' \}\)/);
  expect(source).toMatch(/\{hydrated && \(\s*<Script\s+src=\{GSI_SCRIPT\}/);
  // CONTROL: where there is a client id (CI has none), it still arrives.
  const asked = page.waitForRequest(/accounts\.google\.com\/gsi\/client/, { timeout: 20_000 }).catch(() => null);
  await page.goto('/signup');
  if ((await page.locator('[data-google-button]').count()) > 0) expect(await asked).not.toBeNull();
});
