import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { expect, test, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';

import { SNAPSHOT_KEY } from '../lib/analysis';
import { CHECKOUT_LEFT_KEY } from '../lib/checkoutFeedback';
import { RUN_SNAPSHOT } from './fixtures/runSnapshot';
import { modeFor, ringFailures, walkFocus } from './lib/focusRing';
import { signIn, signInAs } from './lib/session';

/**
 * Layer H5 — a keyboard reader can see where they are INSIDE a dialog.
 *
 * ⚠️ A CLOSED CONTROL IS OUTSIDE EVERY WALK (11ax). The page walks in
 * `focus-visible.spec.ts` and `app-a11y.spec.ts` cover the navigation menu and the
 * drawer; every other dialog in the product renders nothing until a reader opens it,
 * so none of them was measured at all. This file opens each one and walks it.
 *
 * ⚠️ And the list is GUARDED, not remembered: the last test reads the codebase and
 * fails if a component renders a `DialogContent` or `DialogSheetContent` that nothing here opens. A hand-written
 * list is exactly what left `/articles` unmeasured for a whole section's life.
 */

const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;

/** The dialogs this file opens, by the component file that renders each one. */
const COVERED = [
  'components/UpgradeDialog.tsx',
  'components/SupportDialog.tsx',
  'components/account/StartTrialModal.tsx',
  'components/account/CheckoutQuestion.tsx',
  'components/account/DeleteAccountCard.tsx',
  'components/stocks/MethodologyModal.tsx',
  'components/OnboardingModal.tsx',
  // The phone pop-ups (`DialogSheetContent`, simplify plan): Customise, Results' Sort &
  // filter and More, and the Opportunity map.
  'components/run/RunAnalysis.tsx',
  'components/results/ResultsToolbar.tsx',
  'components/results/Results.tsx',
  // The Stock page's phone ⋯ sheet (simplify plan, Stage 5).
  'components/stocks/StockTabs.tsx',
  // Stocks' Sort & filter (simplify plan, Stage 6).
  'components/stocks/StockBrowser.tsx',
];

/** A real account in a given billing state, deleted afterwards whatever happens. */
async function withThrowawayAccount(
  profile: Record<string, unknown>,
  body: (email: string, password: string) => Promise<void>,
) {
  const admin = createClient(SUPABASE_URL!, SERVICE_KEY!, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const run = Date.now();
  const email = `focus-dlg-${run}@example.com`;
  const password = `E2e!dlg-${run}`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true, password });
  if (error || !data?.user) throw new Error(`could not create user: ${error?.message}`);
  try {
    const { error: upd } = await admin.from('profiles').update(profile).eq('id', data.user.id);
    if (upd) throw new Error(`could not set the account state: ${upd.message}`);
    await body(email, password);
  } finally {
    await admin.auth.admin.deleteUser(data.user.id);
  }
}

async function walkDialog(page: Page, browserName: string, label: string) {
  const dialog = page.getByRole('dialog');
  await expect(dialog.first(), `${label} never opened`).toBeVisible({ timeout: 20_000 });
  const readings = await walkFocus(page, { mode: modeFor(browserName) });
  // The control: a walk that stayed on the page behind measures the wrong thing, and a
  // dialog holds its own focus, so its own controls MUST be what the walk reached.
  const inside = await page.evaluate(() => {
    const d = document.querySelector('[role="dialog"]');
    return [...document.querySelectorAll('a[href], button, input, select, textarea')].filter(
      (el) => d?.contains(el) && (el as HTMLElement).getClientRects().length > 0,
    ).length;
  });
  expect(inside, `${label} has no controls of its own — nothing to measure`).toBeGreaterThan(0);
  expect(readings.length, `${label}: the walk reached nothing`).toBeGreaterThanOrEqual(1);
  const fails = ringFailures(readings);
  expect(fails, `${label}:\n${fails.join('\n')}`).toEqual([]);
}

test.describe('every dialog shows focus at 375px', () => {
  test.skip(!EMAIL || !PASSWORD, 'set E2E_EMAIL + E2E_PASSWORD to run');

  test('the trial modal, on /account', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/account');
    await expect(page.locator('[data-plan-card]')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: /start free trial|^subscribe$/i }).click();
    await walkDialog(page, browserName, 'the trial modal');
  });

  /** The marker a reader leaves on their way to Stripe is what opens it. Nothing is tapped. */
  test('the "what stopped you" question, after an unfinished checkout', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await page.addInitScript((k) => localStorage.setItem(k, String(Date.now())), CHECKOUT_LEFT_KEY);
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/account?checkout=cancelled');
    await expect(page.locator('[data-checkout-question]')).toBeVisible({ timeout: 30_000 });
    await walkDialog(page, browserName, 'the checkout question');
  });

  /** Opening it never submits anything: the walk only presses Tab. */
  test('the delete-account pop-up, on /account', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/account');
    await page.getByRole('button', { name: /^delete account$/i }).click({ timeout: 60_000 });
    await walkDialog(page, browserName, 'the delete-account pop-up');
  });

  /**
   * ⚠️ The support dialog needs an account whose payment is DISPUTED: it is the only
   * action that can lift a dispute hold, so `SubscriptionCard` renders it for that state
   * and no other. The shared account is an ordinary free one, which is why the first
   * version of this test sat waiting for a button that could never appear — a state a
   * guard cannot reach is a state it does not cover (11bd).
   */
  test('the support dialog, on an account with a payment dispute', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    test.skip(!SERVICE_KEY || !SUPABASE_URL, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL');
    await withThrowawayAccount({ billing_blocked: true, subscription_status: 'active', acknowledged_disclaimer_at: new Date().toISOString() }, async (email, password) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await signInAs(page, email, password);
      await page.goto('/account');
      // The card's button — the hold banner at the top carries one too.
      await page.locator('[data-plan-card]').getByRole('button', { name: /contact support/i }).click({ timeout: 60_000 });
      await walkDialog(page, browserName, 'the support dialog');
    });
  });

  test('the upgrade dialog, opened from the Screener on a phone', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    // The free-screens line under the Run button — the button that exists to explain the
    // paywall. (It was the Results lock page; since the simplify plan's Stage 3 /results
    // sends a reader without access to the Screener, which shows them this.)
    await page.goto('/run');
    await page.locator('main').getByRole('button', { name: /see what.s included/i }).first().click();
    await walkDialog(page, browserName, 'the upgrade dialog');
  });

  test('Customise, on the Screener', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/run');
    await page.locator('[data-customise-toggle]').click({ timeout: 60_000 });
    await walkDialog(page, browserName, 'Customise');
  });

  /**
   * Results' three pop-ups — Sort & filter, More and the Opportunity map — on a PAID
   * account with a finished run seeded, because on the shared free account /results
   * sends the reader to the Screener and none of them exists (11bd).
   */
  test('Sort & filter, More and the map, on Results', async ({ page, browserName }) => {
    test.setTimeout(360_000);
    test.skip(!SERVICE_KEY || !SUPABASE_URL, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL');
    await withThrowawayAccount(
      { subscription_status: 'active', grace_until: null, billing_blocked: false, acknowledged_disclaimer_at: new Date().toISOString() },
      async (email, password) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await signInAs(page, email, password);
        await page.goto('/stocks');
        await page.evaluate(([k, snap]) => sessionStorage.setItem(k as string, JSON.stringify(snap)), [SNAPSHOT_KEY, RUN_SNAPSHOT] as const);
        const open = async () => {
          await page.goto('/results');
          await expect(page.locator('.result-card').first()).toBeVisible({ timeout: 30_000 });
        };
        await open();
        await page.locator('[data-filter-trigger]').click();
        await walkDialog(page, browserName, 'Sort & filter');
        await open();
        await page.locator('[data-more-trigger]').click();
        await walkDialog(page, browserName, 'More');
        await open();
        await page.locator('[data-more-trigger]').click();
        await page.locator('[data-more="map"]').click();
        await expect(page.locator('[data-map-dialog] .opp-legend-item').first()).toBeVisible({ timeout: 20_000 });
        await walkDialog(page, browserName, 'the Opportunity map');
      },
    );
  });

  test('the ⋯ sheet and the methodology modal, on Stock Detail', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/stocks/us/AAPL');
    // On a phone Methodology lives behind ⋯ in the top bar (simplify plan, Stage 5), so
    // the ⋯ sheet is walked first and the methodology modal is opened from it.
    await page.locator('[data-stock-more]').click({ timeout: 60_000 });
    await expect(page.locator('[data-stock-more-sheet]')).toBeVisible({ timeout: 20_000 });
    await walkDialog(page, browserName, 'the Stock page ⋯ sheet');
    await page.locator('[data-stock-more-sheet]').getByRole('button', { name: /^methodology/i }).click();
    // The sheet closes as the modal opens; walk only once it has gone, or the walk
    // could measure the sheet on its way out.
    await expect(page.locator('[data-stock-more-sheet]')).toHaveCount(0, { timeout: 10_000 });
    await walkDialog(page, browserName, 'the methodology modal');
  });

  test('Sort & filter on Stocks, with the Custom horizon open', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/stocks');
    await page.locator('[data-stocks-filter-trigger]').click({ timeout: 60_000 });
    const sheet = page.locator('[data-stocks-filter-sheet]');
    await expect(sheet).toBeVisible({ timeout: 20_000 });
    // Custom shows three more boxes, each with an ⓘ: walk the fullest state.
    await sheet.getByRole('button', { name: 'Custom' }).click();
    await walkDialog(page, browserName, 'Stocks Sort & filter');
    await sheet.getByRole('button', { name: 'Medium' }).click();
  });

  /**
   * The first-login gate, which `app/(app)/layout.tsx` returns ALONE — so it is the
   * whole page for a brand-new reader, and until now nothing measured it. Its own
   * account, created and deleted here, because the shared one acknowledged long ago.
   */
  test('the first-login disclaimer gate', async ({ page, browserName }) => {
    test.setTimeout(240_000);
    test.skip(!SERVICE_KEY || !SUPABASE_URL, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL');
    // A brand-new account has acknowledged nothing, which is the whole point of the gate.
    await withThrowawayAccount({}, async (email, password) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await signInAs(page, email, password);
      await walkDialog(page, browserName, 'the first-login gate');
    });
  });

  /**
   * ⚠️ THE LIST ABOVE IS A CLAIM ABOUT THE PRODUCT, so the product is asked. Any new
   * dialog fails here on the day it is written rather than the day someone remembers
   * this file (14g — a hand-written list is a blind spot with a tidy appearance).
   */
  test('every dialog in the codebase is walked by this file', () => {
    const root = join(__dirname, '..');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const p = join(dir, name);
        if (statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.tsx')) files.push(p);
      }
    };
    walk(join(root, 'components'));
    walk(join(root, 'app'));
    const dialogs = files
      .filter((p) => /<Dialog(Sheet)?Content\b/.test(readFileSync(p, 'utf8')))
      .map((p) => relative(root, p).replace(/\\/g, '/'))
      .filter((p) => p !== 'components/ui/dialog.tsx' && !p.includes('dev-fixtures'));
    expect(dialogs.length, 'found no dialogs at all — the scan is broken').toBeGreaterThan(3);
    expect(dialogs.filter((d) => !COVERED.includes(d)), 'a dialog nothing here opens').toEqual([]);
    // And the reverse: a name left in COVERED after its dialog is deleted is a line
    // that excuses nothing, which is how an exemption outlives its defect (11t).
    expect(COVERED.filter((c) => !dialogs.includes(c)), 'COVERED names a dialog that no longer exists').toEqual([]);
  });
});
