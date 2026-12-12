import { expect, test } from '@playwright/test';

import { isShareableAddress } from '@/lib/analytics';

import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';
import { POST_AUTH_HOME } from '@/lib/url';

/**
 * Four small fixes from the beta review (owner-approved, 2026-10-03), each driven on
 * the real page: the sign-in link keeps the whole address, the contact form keeps a
 * rejected message, a failed ticker request reads as a failure, and a keyboard reader
 * can skip the menu.
 */

test.describe('signing in comes back to the WHOLE link', () => {
  test('a signed-out visitor is sent to sign in with the query kept', async ({ page }) => {
    await page.goto('/stocks/us/AAPL?preset=long');
    await expect(page).toHaveURL(/\/login/);
    expect(new URL(page.url()).searchParams.get('next')).toBe('/stocks/us/AAPL?preset=long');
  });

  // A tagged link from an email (2026-12-03): the campaign tags must reach the sign-in
  // page's OWN address, or Analytics counts the visit as "direct". Nothing else is lifted.
  test('campaign tags on a gated link reach the sign-in page itself', async ({ request }) => {
    const res = await request.get(
      '/account?utm_source=welcome_email&utm_medium=email&utm_campaign=welcome&utm_content=trial&utm_id=123&preset=long',
      { maxRedirects: 0 },
    );
    expect(res.status()).toBeGreaterThanOrEqual(300);
    expect(res.status()).toBeLessThan(400);
    const to = new URL(res.headers()['location'] ?? '', 'http://x');
    expect(to.pathname).toBe('/login');
    expect(to.searchParams.get('utm_source')).toBe('welcome_email');
    expect(to.searchParams.get('utm_medium')).toBe('email');
    expect(to.searchParams.get('utm_campaign')).toBe('welcome');
    expect(to.searchParams.get('utm_content')).toBe('trial');
    // Control: anything that is not a campaign tag stays inside `next` only.
    expect(to.searchParams.get('preset')).toBeNull();
    // Only the five standard tags: one the Analytics gate does not allow (utm_id, which
    // ad platforms add) would stop the tag loading on the sign-in page altogether.
    expect(to.searchParams.get('utm_id')).toBeNull();
    expect(isShareableAddress(to.toString())).toBe(true);
    expect(to.searchParams.get('next')).toContain('/account?utm_source=welcome_email');
  });

  test('someone already signed in follows a sign-in link to where it was going', async ({ page }) => {
    test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account');
    await signIn(page);
    await page.goto(`/login?next=${encodeURIComponent('/stocks/us/AAPL?preset=long')}`);
    await expect(page).toHaveURL(/\/stocks\/us\/AAPL\?preset=long$/);
    // CONTROL: a hostile destination is refused, exactly as before — the post-auth
    // home (the Screener since the simplify plan's Stage 1).
    for (const bad of ['//evil.com/x', '/\t/evil.com', 'https://evil.com']) {
      await page.goto(`/login?next=${encodeURIComponent(bad)}`);
      await expect(page, bad).toHaveURL(new RegExp(`${POST_AUTH_HOME}$`));
    }
  });
});

test('the contact form keeps what was typed when the server refuses it', async ({ page }) => {
  await page.goto('/contact');
  // A name the browser accepts ("a " is two characters) and the server does not
  // (one letter once trimmed) — so the message never sends, and nothing is emailed.
  await page.getByLabel('Name').fill('a ');
  await page.getByLabel('Email').fill('reader@example.com');
  const message = 'The BHP chart on my phone stops at 2024. Is that expected?';
  await page.getByLabel('Message').fill(message);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('alert')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByLabel('Message')).toHaveValue(message);
  await expect(page.getByLabel('Email')).toHaveValue('reader@example.com');
});

test('a failed ticker request reads as a failure, not a success', async ({ page }) => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account');
  await signIn(page);
  // Request a Ticker lives in the Stocks search (simplify plan, Stage 6): a search that
  // finds nothing we cover offers the request there.
  await page.route('**/api/request-ticker', (r) =>
    r.fulfill({
      status: 503,
      contentType: 'application/json',
      body: JSON.stringify({ error: 'We could not check that listing just now. Please try again in a minute.' }),
    }),
  );
  await page.goto('/stocks');
  await page.getByPlaceholder(/ticker|company/i).first().fill('PLSE');
  const request = page.getByRole('button', { name: /^Request/ }).first();
  await request.waitFor({ timeout: 30_000 });
  await request.click();
  const note = page.locator('.req-notice');
  await expect(note).toHaveClass(/req-notice--error/);
  await expect(note).toHaveAttribute('role', 'alert');
  await expect(note).toContainText('could not check that listing');
});

test('the first Tab on a page reaches "Skip to main content", and it works', async ({ page, browserName }) => {
  // This WebKit build cannot Tab to a link at all (not even Option+Tab, measured
  // 2026-10-11), so Safari is checked the way the focus walks check it (`modeFor` in
  // e2e/lib/focusRing.ts): focus the link directly, then the same assertions.
  const reach = () => (browserName === 'webkit' ? skip.focus() : page.keyboard.press('Tab'));
  await page.goto('/pricing');
  await expect(page.locator('main')).toBeVisible();
  const skip = page.getByRole('link', { name: 'Skip to main content' });
  // CONTROL: until it is focused it is off screen, so a mouse reader never sees it.
  const hidden = await skip.boundingBox();
  expect(hidden && hidden.y + hidden.height <= 0, 'off screen until focused').toBe(true);
  await reach();
  await expect(skip).toBeFocused();
  // Polled rather than read once: a layout can settle a frame after focus moves.
  await expect
    .poll(async () => ((await skip.boundingBox())?.y ?? -1) >= 0, { message: 'the focused link is on screen' })
    .toBe(true);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main-content$/);
});
