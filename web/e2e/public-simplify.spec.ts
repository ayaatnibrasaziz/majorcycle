import { expect, test, type Page } from '@playwright/test';

import { ARTICLE_ROWS_STEP } from '../components/articles/ShowMoreRows';
import { FREE_SCREENER_RUNS } from '../lib/freeRuns';
import { LEARN_ARTICLES, LEARN_DEFAULT_CTA, LEARN_THEMES, learnPath } from '../lib/learn';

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
    ['/', 'Sign in', '/login'],
    ['/pricing', 'Sign in', '/login'],
    ['/learn', 'Sign in', '/login'],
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

  test('below 360px the action moves into the menu', async ({ page }) => {
    await open(page, '/', 340);
    await expect(header(page).getByRole('link', { name: 'Sign in', exact: true }).filter({ visible: true })).toHaveCount(0);
    await header(page).getByRole('button', { name: 'Open menu' }).click();
    await expect(header(page).getByRole('link', { name: 'Sign in', exact: true }).filter({ visible: true })).toHaveCount(1);
  });

  test('the phone menu carries ONE account line, never on the sign-in page', async ({ page }) => {
    await open(page, '/', 375);
    await header(page).getByRole('button', { name: 'Open menu' }).click();
    await expect(header(page).getByRole('link', { name: 'Create a free account' })).toBeVisible();

    await open(page, '/login', 375);
    await header(page).getByRole('button', { name: 'Open menu' }).click();
    // Control: the menu is open.
    await expect(header(page).getByRole('link', { name: 'Articles' }).filter({ visible: true })).toHaveCount(1);
    await expect(header(page).getByRole('link', { name: 'Create a free account' }).filter({ visible: true })).toHaveCount(0);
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
    await page.getByRole('button', { name: /Show all seven/ }).click();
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
    await page.getByRole('button', { name: /^Show \d+ more$/ }).click();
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

  test('related links are 40px rows', async ({ page }) => {
    await open(page, learnPath(LEARN_ARTICLES[0]!.slug), 375);
    const links = page.getByRole('navigation', { name: 'Related' }).getByRole('link');
    expect(await links.count()).toBeGreaterThan(0);
    for (const box of await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) {
      expect(box).toBeGreaterThanOrEqual(40);
    }
  });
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
