import { expect, test, type Page } from '@playwright/test';

import { ARTICLE_ROWS_STEP } from '../components/articles/ShowMoreRows';
import { FREE_SCREENER_RUNS } from '../lib/freeRuns';
import { LEARN_ARTICLES, LEARN_DEFAULT_CTA, LEARN_THEMES, learnPath } from '../lib/learn';
import { untilHydrated } from './lib/hydrated';

/**
 * The simplify plan's Stage 7 (public pages), checked as behaviour.
 *
 * Every assertion here names what SHOULD be on the page rather than counting
 * it (CLAUDE.md 11j: a missing piece renders perfectly), and each one that says
 * "absent" is paired with a control proving the page under test actually
 * rendered — an empty page also contains no second button.
 */

async function open(page: Page, path: string, width: number): Promise<void> {
  await page.setViewportSize({ width, height: width < 768 ? 812 : 900 });
  await page.goto(path);
  await expect(page.locator('main')).toBeVisible();
}

const header = (page: Page) => page.getByRole('banner');

test.describe('the header offers ONE action on a phone', () => {
  for (const [path, label, href] of [
    // New visitors are nearly everyone on a phone (owner, 2026-12-22).
    ['/', 'Sign up free', '/signup'],
    ['/pricing', 'Sign up free', '/signup'],
    ['/learn', 'Sign up free', '/signup'],
    ['/signup', 'Sign in', '/login'],
    ['/reset-password', 'Sign in', '/login'],
    ['/login', 'Sign up free', '/signup'],
  ] as const) {
    test(`${path} at 375px shows only "${label}"`, async ({ page }) => {
      await open(page, path, 375);
      const action = header(page).getByRole('link', { name: label, exact: true });
      await expect(action).toBeVisible();
      await expect(action).toHaveAttribute('href', href);
      // The other action is not ALSO in the bar.
      const other = label === 'Sign in' ? /Create (a )?free account|Sign up free/ : /^Sign in$/;
      await expect(header(page).getByRole('link', { name: other }).filter({ visible: true })).toHaveCount(0);
    });
  }

  test('below 360px the action shortens to "Sign up" and stays in the bar', async ({ page }) => {
    await open(page, '/', 320);
    const action = header(page).getByRole('link', { name: 'Sign up', exact: true }).filter({ visible: true });
    await expect(action).toHaveCount(1);
    await expect(action).toHaveAttribute('href', '/signup');
    await header(page).getByRole('button', { name: 'Open menu' }).click();
    // Still once: the menu does not repeat what the bar already offers.
    await expect(action).toHaveCount(1);
    await expect(header(page).getByRole('link', { name: 'Sign in', exact: true }).filter({ visible: true })).toHaveCount(1);
  });

  test('the phone menu carries ONE account line, never on the sign-in page', async ({ page }) => {
    await open(page, '/', 375);
    await header(page).getByRole('button', { name: 'Open menu' }).click();
    // A returning reader's way in, now that the bar itself offers signing up.
    await expect(header(page).getByRole('link', { name: 'Sign in', exact: true }).filter({ visible: true })).toHaveAttribute('href', '/login');

    await open(page, '/login', 375);
    await header(page).getByRole('button', { name: 'Open menu' }).click();
    // Control: the menu is open.
    await expect(header(page).getByRole('link', { name: 'Articles' }).filter({ visible: true })).toHaveCount(1);
    await expect(header(page).getByRole('link', { name: 'Sign in', exact: true }).filter({ visible: true })).toHaveCount(0);
  });

  test('from 768px: a plain Sign in link and one outlined button', async ({ page }) => {
    await open(page, '/', 1280);
    await expect(header(page).getByRole('link', { name: 'Sign in', exact: true })).toBeVisible();
    await expect(header(page).getByRole('link', { name: 'Create free account' })).toBeVisible();
  });

  test('a section link is current on every page inside it', async ({ page }) => {
    await open(page, learnPath(LEARN_ARTICLES[0]!.slug), 1280);
    await expect(header(page).getByRole('link', { name: 'Learn' })).toHaveAttribute('aria-current', 'page');
    await expect(header(page).getByRole('link', { name: 'Articles' })).not.toHaveAttribute('aria-current', 'page');
  });
});

test.describe('the home page', () => {
  test('the hero has ONE filled button', async ({ page }) => {
    await open(page, '/', 375);
    const hero = page.locator('.lp section').first();
    await expect(hero.getByRole('link', { name: /Create a free account/ })).toBeVisible();
    await expect(hero.getByRole('link', { name: /See how it works/ })).toBeVisible();
    await expect(hero.getByRole('link', { name: /See how it works/ })).not.toHaveClass(/btn|button/);
  });

  test('the worked run is cards below 1024px and the table above', async ({ page }) => {
    await open(page, '/', 375);
    const cards = page.locator('[data-mag7-cards] .m7-card');
    await expect(cards).toHaveCount(7);
    await expect(cards.filter({ visible: true })).toHaveCount(3);
    await expect(page.locator('.m7-run-table')).toBeHidden();
    await (await untilHydrated(page.getByRole('button', { name: /Show all seven/ }))).click();
    await expect(cards.filter({ visible: true })).toHaveCount(7);

    await open(page, '/', 768);
    await expect(page.locator('[data-mag7-cards] .m7-card').filter({ visible: true })).toHaveCount(7);
    await expect(page.getByRole('button', { name: /Show all seven/ })).toBeHidden();

    await open(page, '/', 1280);
    await expect(page.locator('.m7-run-table')).toBeVisible();
    await expect(page.locator('[data-mag7-cards]')).toBeHidden();
  });

  test('the free plan names the free screens from the constant', async ({ page }) => {
    await open(page, '/', 1280);
    const word = ['zero', 'One', 'Two', 'Three', 'Four', 'Five'][FREE_SCREENER_RUNS]!;
    await expect(page.getByText(`${word} free screens to try the screener`).first()).toBeVisible();
  });
});

test.describe('Articles and Learn', () => {
  test(`the index shows ${ARTICLE_ROWS_STEP} rows, then more, with every row in the HTML`, async ({ page }) => {
    await open(page, '/articles', 1280);
    const rows = page.locator('a.art-row');
    const total = await rows.count();
    test.skip(total <= ARTICLE_ROWS_STEP, 'not enough articles to page');
    await expect(rows.filter({ visible: true })).toHaveCount(ARTICLE_ROWS_STEP);
    await (await untilHydrated(page.getByRole('button', { name: /^Show \d+ more$/ }))).click();
    await expect(rows.filter({ visible: true })).toHaveCount(Math.min(total, 2 * ARTICLE_ROWS_STEP));
  });

  for (const theme of LEARN_THEMES) {
    const article = LEARN_ARTICLES.find((a) => a.theme === theme.id);
    if (!article) continue;
    test(`a "${theme.id}" piece ends with its own Try it yourself box`, async ({ page }) => {
      await open(page, learnPath(article.slug), 1280);
      await expect(page.getByText(theme.cta.heading, { exact: true })).toBeVisible();
    });
  }

  test('every theme has its own wording, and the fallback is distinct', () => {
    const headings = LEARN_THEMES.map((t) => t.cta.heading);
    expect(new Set([...headings, LEARN_DEFAULT_CTA.heading]).size).toBe(headings.length + 1);
  });

  for (const path of [learnPath(LEARN_ARTICLES[0]!.slug), '/articles/how-far-do-asx-shares-fall']) {
    test(`${path}: related links sit line on line, with the closing line under them`, async ({ page }) => {
      // The live site's look, kept on purpose (owner, 12 Dec): no gap between two
      // related links, and the section's closing sentence after them.
      await open(page, path, 375);
      const related = page.getByRole('navigation', { name: 'Related' });
      const items = related.locator('li');
      expect(await items.count()).toBeGreaterThan(1);
      const boxes = await items.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
      for (let i = 1; i < boxes.length; i++) {
        expect(boxes[i]!.top - boxes[i - 1]!.bottom, 'a gap between two related links').toBeLessThanOrEqual(1);
      }
      const closing = page.locator('article footer > p.small');
      await expect(closing).toBeVisible();
      await expect(closing.getByRole('link')).toHaveCount(2);
    });
  }
});

test.describe('the one short disclaimer line', () => {
  for (const path of ['/', '/learn', '/articles']) {
    test(`${path} shows it above the fold at 375px`, async ({ page }) => {
      await open(page, path, 375);
      const line = page.locator('main [data-info-only]').first();
      await expect(line).toBeVisible();
      await expect(line).toContainText('not financial advice');
      const box = (await line.boundingBox())!;
      expect(box.y + box.height).toBeLessThanOrEqual(812);
    });
  }
});

test.describe('legal pages', () => {
  test('"On this page" is folded below 1024px and says how many sections', async ({ page }) => {
    await open(page, '/terms', 375);
    const toc = page.locator('[data-legal-toc]');
    await expect(toc.getByText(/^\d+ sections$/)).toBeVisible();
    const first = toc.getByRole('navigation', { name: 'Contents' }).getByRole('link').first();
    await expect(first).toBeHidden();
    await toc.locator('summary').click();
    await expect(first).toBeVisible();
  });
});

// Reaching the home page by a click inside the site mounts SignedInRedirect in the
// browser, where React refuses to create a <script> and logs "Encountered a script tag"
// (owner, 12 Dec). The early-redirect script belongs only in the server's HTML.
test('clicking through to the home page logs no console error', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('/learn');
  await expect(page.locator('h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  await page.locator('header a[href="/"]').first().click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('h1').first()).toBeVisible();
  await page.waitForTimeout(1500);
  expect(errors.filter((e) => /script tag/i.test(e))).toEqual([]);
});

// A short page opened from the bottom of another starts at its top (owner, 13 Dec):
// Next keeps the scroll position when the new page is "in view", which left Pricing
// and Contact part way down. Back still returns to where the reader was.
test('a page opened from the footer starts at its top', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/pricing');
  await expect(page.locator('h1').first()).toBeVisible();
  await page.waitForLoadState('networkidle');
  for (const path of ['/contact', '/pricing']) {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(20);
    await page.locator(`footer a[href="${path}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.locator('h1').first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  }
});
