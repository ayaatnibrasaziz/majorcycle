/**
 * "Try it free first" (owner-approved design, 2026-12-06): a locked feature offers the
 * reader's free screens AHEAD of the card-required trial, and the trial window carries
 * one line for a reader not ready to add a card. lib/freeScreenOffer.ts holds the rule.
 *
 * Why it exists: in the first Philippines week all seven peso Checkouts were opened
 * minutes after sign-up from a locked rating and abandoned at the card form, while
 * nobody found the free screens on their own page.
 *
 * Two halves:
 *   1. PURE — who is offered a screen, and the words. The load-bearing controls: a
 *      reader with a plan to FIX (failed card, unfinished setup, paused, disputed) is
 *      never offered one, and an unknown count is never an offer.
 *   2. BROWSER — the real window on a real stock page, with /api/billing-context
 *      stubbed so each state is reachable on the shared FREE account. ⚠️ Nothing here
 *      runs a screen: that account's count must never move (CLAUDE.md pointers).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { ALL_BASKET } from '@/lib/baskets';
import { billingContextGeneration, invalidateBillingContext } from '@/lib/billingContextClient';
import type { AccessDenialReason } from '@/lib/entitlement';
import { FREE_SCREENER_RUNS } from '@/lib/freeRuns';
import {
  OFFER_CREDIT_MS,
  OFFER_REASONS,
  freeScreenOfferCopy,
  freeScreensToOffer,
  rememberOfferChoice,
  screensPhrase,
  takeOfferChoice,
} from '@/lib/freeScreenOffer';

import { captureEvents } from './lib/captureEvents';
import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';

const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const NONE = { hasSubscription: false, billingBlocked: false } as const;

test.describe('who is offered a free screen', () => {
  test('a reader with no plan, or a cancelled one, is offered what is left', () => {
    expect(freeScreensToOffer({ ...NONE, reason: 'no_subscription', freeRunsLeft: 3 })).toBe(3);
    expect(freeScreensToOffer({ ...NONE, reason: 'canceled', freeRunsLeft: 1 })).toBe(1);
    expect([...OFFER_REASONS].sort()).toEqual(['canceled', 'no_subscription']);
  });

  test('a reader with a plan to FIX is never offered one: their next step is the account', () => {
    const fix: AccessDenialReason[] = ['payment_failed', 'setup_incomplete', 'subscription_paused', 'billing_blocked'];
    for (const reason of fix) {
      expect(freeScreensToOffer({ ...NONE, reason, freeRunsLeft: 3 }), reason).toBe(0);
    }
    // Entitled (no denial), a live plan, a dispute — none of them.
    expect(freeScreensToOffer({ ...NONE, reason: null, freeRunsLeft: 3 })).toBe(0);
    expect(freeScreensToOffer({ hasSubscription: true, billingBlocked: false, reason: 'no_subscription', freeRunsLeft: 3 })).toBe(0);
    expect(freeScreensToOffer({ hasSubscription: false, billingBlocked: true, reason: 'no_subscription', freeRunsLeft: 3 })).toBe(0);
  });

  test('none left, or a count nobody could read, is never an offer', () => {
    for (const left of [0, -1, undefined, null, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(freeScreensToOffer({ ...NONE, reason: 'no_subscription', freeRunsLeft: left }), String(left)).toBe(0);
    }
  });

  test('the words: the count, singular and plural, and the stock only when named', () => {
    expect(screensPhrase(1)).toBe('1 free screen');
    expect(screensPhrase(FREE_SCREENER_RUNS)).toBe(`${FREE_SCREENER_RUNS} free screens`);
    const named = freeScreenOfferCopy(3, 'AAPL');
    expect(named.title).toBe('Try it free first, no card needed');
    expect(named.body).toContain('You have 3 free screens.');
    expect(named.body).toContain(`Pick “${ALL_BASKET.label}” and AAPL is in it.`);
    // CONTROL: with no stock (a retired company, or no stock page) no stock is promised.
    expect(freeScreenOfferCopy(1, null).body).not.toMatch(/in it|AAPL/);
    expect(freeScreenOfferCopy(1, null).body).toContain('You have 1 free screen.');
  });

  test('taking a free screen makes every later window re-ask', () => {
    const before = billingContextGeneration();
    invalidateBillingContext();
    expect(billingContextGeneration()).toBe(before + 1);
    // …and the screener is what calls it, once it holds a ticket (or learns there is none).
    expect(code('components/run/RunAnalysis.tsx')).toMatch(/if \(ticket !== 'failed'\) invalidateBillingContext\(\);/);
  });

  test('a free screen is credited to the offer that led to it, once, and only for 30 minutes', () => {
    const mem = new Map<string, string>();
    const store = {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => void mem.set(k, v),
      removeItem: (k: string) => void mem.delete(k),
    };
    const t0 = 1_800_000_000_000;
    expect(takeOfferChoice(store, t0), 'nothing chosen').toBe('direct');
    rememberOfferChoice('lock', store, t0);
    expect(takeOfferChoice(store, t0 + 60_000)).toBe('lock');
    // Read once: the next screen is not credited again.
    expect(takeOfferChoice(store, t0 + 120_000)).toBe('direct');
    rememberOfferChoice('trial', store, t0);
    expect(takeOfferChoice(store, t0 + OFFER_CREDIT_MS)).toBe('trial');
    // CONTROL: a stale choice, a clock gone backwards, junk or no storage are all 'direct'.
    rememberOfferChoice('lock', store, t0);
    expect(takeOfferChoice(store, t0 + OFFER_CREDIT_MS + 1)).toBe('direct');
    rememberOfferChoice('lock', store, t0);
    expect(takeOfferChoice(store, t0 - 1)).toBe('direct');
    mem.set('mc:free-offer-from', 'admin|1');
    expect(takeOfferChoice(store, t0)).toBe('direct');
    expect(takeOfferChoice(null, t0)).toBe('direct');
    // And the screener sends it on the free screen's run_screen.
    expect(code('components/run/RunAnalysis.tsx')).toMatch(/source: takeOfferChoice\(\),/);
  });

  test('the server answers the count with the same rule as /run, and a retired company is never named', () => {
    const route = code('app/api/billing-context/route.ts');
    expect(route).toContain('freeScreenerState(');
    expect(route).toMatch(/freeRunsLeft,/);
    const page = code('app/(app)/stocks/[market]/[ticker]/page.tsx');
    expect(page).toMatch(/ScreenableStockProvider symbol=\{shouldShowDelistedNotice\(stock\) \? null : reportSymbol\}/);
    // One rule for both windows: the trial window takes the already-filtered number.
    expect(code('components/UpgradeDialog.tsx')).toMatch(/freeRunsLeft=\{freeScreensToOffer\(ctx\)\}/);
    expect(code('app/(app)/account/page.tsx')).toContain('freeScreensToOffer(');
  });
});

// ── In the browser ───────────────────────────────────────────────────────────────

async function stubContext(page: Page, over: Record<string, unknown>) {
  await page.route('**/api/billing-context', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'cache-control': 'private, no-store' },
      body: JSON.stringify({
        currency: 'usd',
        trialUsed: false,
        hasSubscription: false,
        billingBlocked: false,
        reason: 'no_subscription',
        freeRunsLeft: 3,
        email: null,
        displayName: null,
        ...over,
      }),
    }),
  );
}

async function openOverallLock(page: Page) {
  await page.goto('/stocks/us/AAPL');
  const lock = page.getByRole('button', { name: /Overall Rating\b[\s\S]*included with a subscription/i });
  await expect(lock).toBeVisible({ timeout: 60_000 });
  await lock.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  await expect(dialog.getByText('Checking your plan…')).toHaveCount(0, { timeout: 20_000 });
  return dialog;
}

test.describe('the lock window offers the free screen first', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account (free, no plan)');
  test.setTimeout(180_000);

  test('with screens left: the offer, its stock, and the free screen ranked first on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    const events = await captureEvents(page);
    await stubContext(page, { freeRunsLeft: 3 });
    await signIn(page);
    const dialog = await openOverallLock(page);

    const offer = dialog.getByTestId('free-screen-offer');
    await expect(offer).toContainText('Try it free first, no card needed');
    await expect(offer).toContainText('You have 3 free screens.');
    await expect(offer).toContainText(`Pick “${ALL_BASKET.label}” and AAPL is in it.`);

    const free = dialog.getByRole('link', { name: 'Run a free screen' });
    // ONE main button (simplify plan, Stage 4): the free screen, with the trial as a
    // small line under it. The ✕ closes the window, so there is no "Not now".
    const trial = dialog.getByRole('button', { name: 'or start your free trial' });
    await expect(free).toHaveAttribute('href', '/run');
    for (const el of [free, trial]) await expect(el).toBeInViewport();
    const box = async (l: typeof free) => (await l.boundingBox())!;
    const [f, t] = [await box(free), await box(trial)];
    expect(f.y + f.height, 'the free screen sits above the trial line').toBeLessThanOrEqual(t.y);
    expect(f.height, 'the free screen is the big button').toBeGreaterThan(t.height - 1);
    await expect(dialog.getByRole('button', { name: /not now/i })).toHaveCount(0);
    // CLAUDE.md #4: the window shows a rating example, so its disclaimer stays in view.
    await expect(dialog.getByText('Information only — not financial advice.').first()).toBeInViewport();

    const offered = (await events()).filter(([n, p]) => n === 'free_screen' && p['step'] === 'offered');
    expect(offered).toHaveLength(1);
    expect(offered[0]![1]).toMatchObject({ place: 'lock', feature: 'Overall Rating', free_left: 3 });

    // Choosing it goes to the screener and closes the window. Nothing is run.
    await free.click();
    await expect(page).toHaveURL(/\/run$/, { timeout: 30_000 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // The choice waits in this tab for the screen it leads to.
    expect(await page.evaluate(() => sessionStorage.getItem('mc:free-offer-from'))).toMatch(/^lock\|\d+$/);
    const chosen = (await events()).filter(([n, p]) => n === 'free_screen' && p['step'] === 'chosen');
    expect(chosen[0]?.[1]).toMatchObject({ place: 'lock', feature: 'Overall Rating' });
  });

  test('the trial window, opened from the offer, keeps a way back to the free screen', async ({ page }) => {
    await stubContext(page, { freeRunsLeft: 1 });
    await signIn(page);
    const dialog = await openOverallLock(page);
    await expect(dialog.getByTestId('free-screen-offer')).toContainText('You have 1 free screen.');
    await dialog.getByRole('button', { name: 'or start your free trial' }).click();
    const trial = page.getByRole('dialog');
    await expect(trial).toContainText('Start your 7-day free trial');
    const note = trial.getByTestId('trial-free-screen-note');
    await expect(note).toContainText('Not ready to add a card? You still have 1 free screen.');
    await note.getByRole('link', { name: 'Run one' }).click();
    await expect(page).toHaveURL(/\/run$/, { timeout: 30_000 });
    expect(await page.evaluate(() => sessionStorage.getItem('mc:free-offer-from'))).toMatch(/^trial\|\d+$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('with none left, the window is exactly as before', async ({ page }) => {
    await stubContext(page, { freeRunsLeft: 0 });
    await signIn(page);
    const dialog = await openOverallLock(page);
    await expect(dialog.getByTestId('free-screen-offer')).toHaveCount(0);
    await expect(dialog.getByRole('link', { name: /free screen/i })).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Start free trial' }).click();
    const trial = page.getByRole('dialog');
    await expect(trial).toContainText('Start your 7-day free trial');
    await expect(trial.getByTestId('trial-free-screen-note')).toHaveCount(0);
  });

  test('a reader whose card failed is sent to fix it, not offered a free screen', async ({ page }) => {
    await stubContext(page, { reason: 'payment_failed', freeRunsLeft: 3 });
    await signIn(page);
    const dialog = await openOverallLock(page);
    await expect(dialog.getByRole('button', { name: 'Update card' })).toBeVisible();
    await expect(dialog.getByTestId('free-screen-offer')).toHaveCount(0);
  });

  test('the real answer carries the count, and it is the same number /run uses', async ({ page }) => {
    await signIn(page);
    const res = await page.request.get('/api/billing-context');
    expect(res.status()).toBe(200);
    expect(res.headers()['cache-control']).toContain('no-store');
    const body = await res.json();
    expect(Number.isInteger(body.freeRunsLeft)).toBe(true);
    expect(body.freeRunsLeft).toBeGreaterThanOrEqual(0);
    expect(body.freeRunsLeft).toBeLessThanOrEqual(FREE_SCREENER_RUNS);
  });
});
