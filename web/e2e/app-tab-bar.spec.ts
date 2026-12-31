import { expect, test, type Page } from '@playwright/test';

import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';
import { APP_NAV, navItemIsActive } from '../components/AppNav';
import { SHELL_DESKTOP_MIN_PX } from '../lib/shell';

/**
 * The signed-in product's destinations — Screener, Stocks, Watchlist, Account (simplify plan,
 * Stage 1; Watchlist added 2026-12-31). A tab bar at the foot of a phone, the rail from 768px.
 *
 * ⚠️ `app-responsive.spec.ts` proves the page FITS. Nothing there notices a tab that
 * lights for the wrong page, a bar that covers the end of every page, or a bar that is
 * missing on a phone — and on a phone it is the only way to move between them
 * without typing an address. A layout guard is not a behaviour guard.
 */

/* ── Which tab owns which page — pure, no browser, so it runs on every fork. ───────── */

test.describe('which tab a page belongs to', () => {
  const owner = (path: string) => APP_NAV.filter((i) => navItemIsActive(i, path)).map((i) => i.label);

  test('every signed-in page lights exactly one tab, the right one', () => {
    expect(APP_NAV.map((i) => i.label), 'the tabs, in order').toEqual(['Screener', 'Stocks', 'Watchlist', 'Account']);
    const cases: Array<[string, string]> = [
      ['/run', 'Screener'],
      ['/results', 'Screener'],
      ['/stocks', 'Stocks'],
      ['/stocks/us/AAPL', 'Stocks'],
      ['/stocks/au/BHP', 'Stocks'],
      ['/request', 'Stocks'],
      ['/watchlist', 'Watchlist'],
      ['/account', 'Account'],
    ];
    for (const [path, tab] of cases) expect(owner(path), path).toEqual([tab]);
  });

  test('a prefix is a whole segment, not a string start', () => {
    // The control: `/runner` must not light Screener, or "starts with" is doing the work.
    expect(owner('/runner')).toEqual([]);
    expect(owner('/accounts')).toEqual([]);
  });
});

/* ── The bar on a real page. ─────────────────────────────────────────────────────── */

const PHONE = { width: 375, height: 812 };
const bar = (page: Page) => page.locator('[data-tab-bar]');

test.describe('the phone tab bar', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'set E2E_EMAIL + E2E_PASSWORD to run');

  test('it exists only below the breakpoint, and the rail only above it', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await expect(bar(page), 'no tab bar on a phone — the product is unreachable').toBeVisible();
    await expect(page.locator('[data-shell-rail]')).toBeHidden();

    await page.setViewportSize({ width: SHELL_DESKTOP_MIN_PX, height: 900 });
    // THE CONTROL: a bar shown at every width would pass the phone half above.
    await expect(bar(page), `the tab bar is still there at ${SHELL_DESKTOP_MIN_PX}px, beside the rail`).toBeHidden();
    await expect(page.locator('[data-shell-rail]')).toBeVisible();
  });

  test('a tab goes to its page and is marked as the current one', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await expect(bar(page).getByRole('link', { name: 'Stocks' })).toHaveAttribute('aria-current', 'page');

    await bar(page).getByRole('link', { name: 'Account' }).click();
    // 45s: a client-side move keeps the OLD address until the new page has been
    // fetched, and the first visit to /account on a cold CI dev server compiles it —
    // on 2026-12-11 that took longer than the default 15s and the test went flaky
    // reading "/stocks" while the page was still on its way. A slower wait, not a
    // weaker assertion: a tab that never navigates still fails.
    await expect(page).toHaveURL(/\/account$/, { timeout: 45_000 });
    await expect(bar(page).getByRole('link', { name: 'Account' })).toHaveAttribute('aria-current', 'page');
    // Exactly one current tab, or a screen reader hears two "current page"s.
    await expect(bar(page).locator('[aria-current="page"]')).toHaveCount(1);

    // Next's dev badge sits in this corner, over the first of four tabs. It never ships.
    await page.addStyleTag({ content: 'nextjs-portal { display: none }' });
    await bar(page).getByRole('link', { name: 'Screener' }).click();
    await expect(page).toHaveURL(/\/run$/, { timeout: 45_000 });
    await expect(bar(page).getByRole('link', { name: 'Screener' })).toHaveAttribute('aria-current', 'page');
  });

  test('the bar never covers the end of the page', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await page.goto('/account');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const { lastBottom, barTop } = await page.evaluate(() => {
      const main = document.querySelector('main#main-content')!;
      // `checkVisibility()`, not a box: a closed Account row (a native <details>,
      // simplify plan Stage 4) still reports a size for the form inside it, which no
      // reader can see — counting it put "the end of the page" 121px under the bar.
      const kids = Array.from(main.querySelectorAll('*')).filter((e) => {
        const r = e.getBoundingClientRect();
        return r.height > 0 && e.checkVisibility({ visibilityProperty: true });
      });
      const lastBottom = kids.reduce((m, e) => Math.max(m, e.getBoundingClientRect().bottom), 0);
      const barTop = document.querySelector('[data-tab-bar]')!.getBoundingClientRect().top;
      return { lastBottom, barTop };
    });
    // A margin, not a boundary (CLAUDE.md 11i-b): the last line sits clear of the bar.
    expect(barTop - lastBottom, 'the end of the page sits under the tab bar').toBeGreaterThanOrEqual(12);
  });

  test('the free-screen count shows once: the header chip on a phone, the rail above', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await signIn(page);
    const chip = page.locator('[data-free-chip]');
    // This account has never subscribed, so it HAS a count (lib/freeRuns.ts).
    await expect(chip).toBeVisible();
    const n = (await chip.textContent())!.match(/\d+/)![0];
    expect(await page.locator('[aria-label="Subscription status"]').textContent()).toContain(`${n} screen`);

    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(chip, 'the count shows twice on a wide screen').toBeHidden();
  });
});
