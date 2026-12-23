import { expect, test, type Page } from '@playwright/test';

import { checkoutReasons, isCheckoutReason } from '../lib/checkoutFeedback';
import { CHECKOUT_LEFT_KEY } from '../lib/checkoutMarker';
import { captureEvents } from './lib/captureEvents';
import { signInAs } from './lib/session';
import { createThrowawayUser, HAVE_SERVICE_ROLE, type ThrowawayUser } from './lib/throwawayUser';

/** "What stopped you?" after an unfinished checkout (lib/checkoutFeedback.ts). */

test('the ways to pay follow the country, and every answer is one the server accepts', () => {
  const ids = (c: string | null) => checkoutReasons(c).map((r) => r.id);
  expect(ids('PH')).toEqual(['no_card', 'wallet_gcash', 'wallet_maya', 'card_failed', 'card_upfront', 'too_expensive', 'just_looking']);
  expect(ids('ZA')).toEqual(['no_card', 'wallet_capitec_pay', 'wallet_instant_eft', 'card_failed', 'card_upfront', 'too_expensive', 'just_looking']);
  expect(ids('ph')).toEqual(ids('PH'));
  for (const c of ['AU', 'US', 'CA', 'GB', '', null]) {
    expect(ids(c), String(c)).toContain('wallet_paypal');
    expect(ids(c).join(), String(c)).not.toMatch(/gcash|maya/);
  }
  expect(ids('IN')).toContain('wallet_upi');
  for (const c of ['PH', 'ZA', 'MY', 'CN', 'KE', null]) {
    for (const id of ids(c)) {
      expect(isCheckoutReason(id), id).toBe(true);
      expect(id, 'the database accepts it').toMatch(/^[a-z_]{2,40}$/);
    }
  }
  expect(isCheckoutReason('my own words')).toBe(false);
});

test.describe('on the page', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL to run');
  test.describe.configure({ mode: 'parallel', timeout: 180_000 });
  const users: ThrowawayUser[] = [];
  test.afterAll(async () => {
    for (const u of users) await u.remove();
  });
  const reader = async (label: string, profile: Record<string, unknown>) => {
    const u = await createThrowawayUser(`ask${label}`, profile);
    users.push(u);
    return u;
  };
  const question = (page: Page) => page.locator('[data-checkout-question]');
  const leftCheckout = (page: Page) =>
    page.evaluate((k) => localStorage.setItem(k, String(Date.now())), CHECKOUT_LEFT_KEY);
  const stored = async (u: ThrowawayUser) =>
    (await u.admin.from('checkout_feedback').select('reason, country').eq('user_id', u.id).maybeSingle()).data;

  test('a Filipino reader presses Back on Stripe’s page and is asked once, in one tap', async ({ page }) => {
    const u = await reader('ph', { country: 'PH' });
    const events = await captureEvents(page);
    await page.route('**/api/checkout', (r) => r.fulfill({ json: { url: 'https://checkout.stripe.com/test' } }));
    await page.route('https://checkout.stripe.com/**', (r) => r.fulfill({ contentType: 'text/html', body: 'Pay' }));
    await page.setViewportSize({ width: 375, height: 740 });
    await signInAs(page, u.email, u.password);
    await page.goto('/account');
    await page.getByRole('button', { name: /start free trial/i }).click();
    await page.getByRole('button', { name: 'Start 7-day free trial' }).click();
    await page.waitForURL(/checkout\.stripe\.com/);
    await page.goBack();

    await expect(question(page)).toBeVisible({ timeout: 30_000 });
    await expect(question(page)).toContainText('You haven’t been charged');
    // Every answer is on a small phone's screen, without scrolling.
    for (const b of await question(page).locator('[data-reason]').all()) await expect(b).toBeInViewport({ ratio: 1 });
    await question(page).locator('[data-reason="wallet_gcash"]').click();
    await expect(question(page)).toContainText('We can’t take GCash directly yet');
    await expect(question(page)).toContainText('Turn on online and international payments');
    await expect.poll(() => stored(u)).toEqual({ reason: 'wallet_gcash', country: 'PH' });
    expect((await events()).filter(([n]) => n === 'checkout_feedback').map(([, p]) => p.reason)).toEqual(['wallet_gcash']);

    await question(page).getByRole('link', { name: 'Go to the Screener' }).click();
    await page.waitForURL(/\/run$/);
    await expect(question(page)).toHaveCount(0);
    // Leaving again the same week is not asked again.
    await leftCheckout(page);
    await page.goto('/account?checkout=cancelled');
    await expect(page.locator('[data-plan-card]')).toBeVisible();
    await page.waitForTimeout(2_500);
    await expect(question(page)).toHaveCount(0);
  });

  test('a South African reader is offered South African answers, all on screen, with their own card tip', async ({ page }) => {
    const u = await reader('za', { country: 'ZA' });
    await page.setViewportSize({ width: 360, height: 740 });
    await signInAs(page, u.email, u.password);
    await page.goto('/account');
    await leftCheckout(page);
    await page.goto('/account?checkout=cancelled');
    await expect(question(page)).toBeVisible({ timeout: 30_000 });
    await expect(question(page)).not.toContainText(/GCash|Maya|PayPal/);
    for (const b of await question(page).locator('[data-reason]').all()) await expect(b).toBeInViewport({ ratio: 1 });
    await question(page).locator('[data-reason="card_failed"]').click();
    await expect(question(page).getByTestId('card-tip')).toContainText('Paying with a South African card?');
    await expect.poll(() => stored(u)).toEqual({ reason: 'card_failed', country: 'ZA' });
  });

  test('anywhere else no Filipino wallet is named, and closing it is an answer', async ({ page }) => {
    const u = await reader('us', { country: 'US' });
    await signInAs(page, u.email, u.password);
    await page.goto('/account');
    await leftCheckout(page);
    await page.goto('/account?checkout=cancelled');
    await expect(question(page)).toBeVisible({ timeout: 30_000 });
    await expect(question(page)).toContainText('PayPal');
    await expect(question(page)).not.toContainText(/GCash|Maya/);
    await question(page).getByRole('button', { name: 'Close' }).click();
    await expect(question(page)).toHaveCount(0);
    await page.reload();
    await page.waitForTimeout(2_500);
    await expect(question(page)).toHaveCount(0);
    expect(await stored(u)).toBeNull();
  });

  test('a reader who paid is never asked, even while the plan is still arriving', async ({ page }) => {
    const paid = await reader('paid', { country: 'US', subscription_status: 'trialing' });
    await signInAs(page, paid.email, paid.password);
    await page.goto('/account');
    for (const url of ['/run', '/account?checkout=success']) {
      if (url !== '/run') await paid.patch({ subscription_status: null });
      await leftCheckout(page);
      await page.goto(url);
      await expect
        .poll(() => page.evaluate((k) => localStorage.getItem(k), CHECKOUT_LEFT_KEY), { timeout: 30_000 })
        .toBeNull();
      await expect(question(page)).toHaveCount(0);
    }
  });

  test('the server refuses anything that is not one of our answers', async ({ page }) => {
    const u = await reader('bad', { country: 'AU' });
    await signInAs(page, u.email, u.password);
    const bad = await page.request.post('/api/checkout-feedback', { data: { reason: 'typed by a reader' } });
    expect(bad.status()).toBe(400);
    expect(bad.headers()['cache-control']).toBe('private, no-store');
    expect(await stored(u)).toBeNull();
  });
});
