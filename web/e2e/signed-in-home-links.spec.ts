/**
 * A signed-in reader who clicks "How it works" (or the logo) on a public page
 * goes straight to the Screener — the landing page is never drawn on the way (owner,
 * 2026-12-06). Before the fix the click was a client-side move, the early redirect
 * script on `/` never ran, and the landing showed for a few seconds before React sent
 * the reader on (components/SignedInHomeLinks.tsx).
 *
 * The page records whether the landing's headline EVER entered the document, from
 * the moment /articles loads, so a flash that lasts one frame still fails.
 */
import { expect, test, type Page } from '@playwright/test';

import { HAVE_E2E_CREDENTIALS, SIGN_IN_BUDGET_MS, signIn } from './lib/session';
import { POST_AUTH_HOME } from '@/lib/url';

const LANDING_HEADLINE = 'Which ones are worth your time?';

async function watchForLanding(page: Page) {
  await page.addInitScript((needle) => {
    (window as unknown as { __sawLanding: boolean }).__sawLanding = false;
    const check = () => {
      if (document.body?.textContent?.includes(needle)) {
        (window as unknown as { __sawLanding: boolean }).__sawLanding = true;
      }
    };
    new MutationObserver(check).observe(document, { childList: true, subtree: true, characterData: true });
  }, LANDING_HEADLINE);
}

const sawLanding = (page: Page) =>
  page.evaluate(() => (window as unknown as { __sawLanding: boolean }).__sawLanding);

test.describe('home links for a signed-in reader', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account');

  // "the logo" replaced the footer's "Home" in the simplify plan's Stage 7: the
  // footer no longer repeats it, and the logo is the way home.
  for (const name of ['How it works', 'the logo']) {
    test(`"${name}" on /articles goes to the Screener without drawing the landing`, async ({ page }) => {
      await signIn(page);
      await watchForLanding(page);
      await page.goto('/articles');
      // Wait for hydration: the listener is attached from React.
      await page.waitForFunction(() => document.readyState === 'complete');
      await page.waitForLoadState('networkidle');
      const link =
        name === 'the logo'
          ? page.getByRole('banner').locator('a[href="/"]').first()
          : page.getByRole('banner').getByRole('link', { name, exact: true }).first();
      await link.click();
      // The post-auth home (lib/url.ts) — the Screener since the simplify plan's Stage 1.
      await page.waitForURL(new RegExp(`${POST_AUTH_HOME}(?:[/?#]|$)`), { timeout: SIGN_IN_BUDGET_MS });
      expect(await sawLanding(page), 'the landing must never be drawn').toBe(false);
    });
  }
});

/**
 * The same flash, on Pricing (owner, 2026-12-07): the public price page was drawn for
 * a split second before the reader was sent to their account page.
 */
const PRICING_HEADLINE = 'Start your 7-day free trial';

async function watchForPricing(page: Page) {
  await page.addInitScript((needle) => {
    (window as unknown as { __sawPricing: boolean }).__sawPricing = false;
    // The ADDRESS counts too: what the owner saw was /pricing in the address bar over
    // an empty page, before any of its words arrived. Polled every frame-ish as well
    // as on every change, because an address change is not a DOM change.
    const check = () => {
      if (location.pathname === '/pricing' || document.body?.textContent?.includes(needle)) {
        (window as unknown as { __sawPricing: boolean }).__sawPricing = true;
      }
    };
    new MutationObserver(check).observe(document, { childList: true, subtree: true, characterData: true });
    setInterval(check, 16);
  }, PRICING_HEADLINE);
}

const sawPricing = (page: Page) =>
  page.evaluate(() => (window as unknown as { __sawPricing: boolean }).__sawPricing);

test.describe('the Pricing link for a signed-in reader', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account');

  for (const where of ['banner', 'contentinfo'] as const) {
    test(`"Pricing" in the ${where} on /articles goes to the account page without drawing public pricing`, async ({ page }) => {
      await signIn(page);
      await watchForPricing(page);
      await page.goto('/articles');
      await page.waitForFunction(() => document.readyState === 'complete');
      await page.waitForLoadState('networkidle');
      // A slow line, so the gap between the click and the account page is wide enough
      // to see. On a fast one the defect lasted a frame or two and this test passed
      // against the unfixed code.
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', {
        offline: false, latency: 400, downloadThroughput: 200_000, uploadThroughput: 100_000,
      });
      await page.getByRole(where).getByRole('link', { name: 'Pricing', exact: true }).first().click();
      await page.waitForURL(/\/account(?:[/?#]|$)/, { timeout: SIGN_IN_BUDGET_MS });
      expect(await sawPricing(page), 'neither the /pricing address nor its words may appear').toBe(false);
    });
  }
});

test('CONTROL — a signed-out reader still reaches public pricing', async ({ page }) => {
  await watchForPricing(page);
  await page.goto('/articles');
  await page.waitForLoadState('networkidle');
  await page.getByRole('banner').getByRole('link', { name: 'Pricing', exact: true }).first().click();
  await expect(page).toHaveURL(/\/pricing$/);
  await expect(page.getByText(PRICING_HEADLINE).first()).toBeAttached();
  // The watcher is the instrument the signed-in tests trust; prove it can see the page.
  expect(await sawPricing(page)).toBe(true);
});

test('CONTROL — a signed-out reader still reaches the landing from "How it works"', async ({ page }) => {
  await watchForLanding(page);
  await page.goto('/articles');
  await page.waitForLoadState('networkidle');
  await page.getByRole('banner').getByRole('link', { name: 'How it works', exact: true }).first().click();
  await expect(page).toHaveURL(/\/#how-it-works$/);
  await expect(page.getByText(LANDING_HEADLINE).first()).toBeAttached();
  // The watcher is the instrument the signed-in test trusts; prove it can see the landing.
  expect(await sawLanding(page)).toBe(true);
});
