/**
 * A signed-in reader who clicks "How it works" (or Home, or the logo) on a public page
 * goes straight to Browse — the landing page is never drawn on the way (owner,
 * 2026-12-06). Before the fix the click was a client-side move, the early redirect
 * script on `/` never ran, and the landing showed for a few seconds before React sent
 * the reader on (components/SignedInHomeLinks.tsx).
 *
 * The page records whether the landing's headline EVER entered the document, from
 * the moment /articles loads, so a flash that lasts one frame still fails.
 */
import { expect, test, type Page } from '@playwright/test';

import { HAVE_E2E_CREDENTIALS, SIGN_IN_BUDGET_MS, signIn } from './lib/session';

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

  for (const name of ['How it works', 'Home']) {
    test(`"${name}" on /articles goes to Browse without drawing the landing`, async ({ page }) => {
      await signIn(page);
      await watchForLanding(page);
      await page.goto('/articles');
      // Wait for hydration: the listener is attached from React.
      await page.waitForFunction(() => document.readyState === 'complete');
      await page.waitForLoadState('networkidle');
      const link =
        name === 'Home'
          ? page.getByRole('contentinfo').getByRole('link', { name: 'Home', exact: true })
          : page.getByRole('banner').getByRole('link', { name, exact: true }).first();
      await link.click();
      await page.waitForURL(/\/stocks(?:[/?#]|$)/, { timeout: SIGN_IN_BUDGET_MS });
      expect(await sawLanding(page), 'the landing must never be drawn').toBe(false);
    });
  }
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
