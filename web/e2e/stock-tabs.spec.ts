/**
 * The Stock page as four tabs (simplify plan, Stage 5).
 *
 * What a reader relies on, each asserted on the live page:
 *  - one tab open at a time, the open one in the address, and every OLD `#sec-*` link
 *    (bookmarks, emails, the report's own nav) still landing on the right tab;
 *  - a closed tab is NOT `display: none` — charts in it measured 0 wide and drew their
 *    whole history at 1Y before this was right — so a chart has real width the moment
 *    its tab opens;
 *  - on a phone: the ⋯ sheet, the pinned price, lists folded to five, Key Metrics
 *    grouped with Valuation open;
 *  - every fold rule is scoped to a tab panel, so printing and the no-JavaScript page
 *    (which un-fold by naming the panel) show everything. The downloaded report has
 *    the same tabs and folds; e2e/report-download.spec.ts drives it.
 */

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { tabForHash } from '@/lib/stockSections';

import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';

const PAGE = '/stocks/us/AAPL';

test.describe('the hash → tab rule', () => {
  test('new hashes, old #sec-* anchors and unknown hashes', () => {
    expect(tabForHash('#cycle')).toBe('cycle');
    expect(tabForHash('#sec-fundamentals')).toBe('fundamentals');
    expect(tabForHash('#sec-sentiment')).toBe('sentiment');
    // The Scorecard lived in its own section; it is part of Thesis now.
    expect(tabForHash('#sec-scorecard')).toBe('thesis');
    // CONTROL: a hash that names no tab opens nothing in particular.
    expect(tabForHash('#nothing')).toBeNull();
    expect(tabForHash('')).toBeNull();
  });

  test('every fold rule is scoped to a tab panel, so a printout and the no-JS page show everything', () => {
    // The page and the downloaded report both put their cards in tab panels, and the
    // print and <noscript> rules undo the folds by naming `.stock-tab-panel`. A fold rule
    // written outside a panel would escape both.
    const css = readFileSync(resolve(__dirname, '..', 'app/globals.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const hiding = css
      .split('}')
      .filter((r) => /\[data-fold|\.fold-text|km-group\[data-km-open='false'\]/.test(r) && /display:\s*none|-webkit-line-clamp/.test(r))
      // The selector is the text just before the declarations' '{' — inside a media
      // query the chunk is "@media … { selector { declarations".
      .map((r) => { const p = r.split('{'); return p[p.length - 2]!.trim(); });
    expect(hiding.length, 'found the fold rules').toBeGreaterThanOrEqual(3);
    for (const sel of hiding) {
      for (const part of sel.split(',')) {
        const s = part.trim();
        expect(s, `"${s}" hides content outside a tab panel`).toMatch(/^\.stock-tab-panel\b/);
      }
    }
  });
});

async function open(page: Page, hash = '') {
  await page.goto(`${PAGE}${hash}`);
  await expect(page.locator('[data-stock-tabs]')).toBeVisible({ timeout: 90_000 });
}

const panel = (page: Page, t: string) => page.locator(`[data-tab-panel="${t}"]`);

test.describe('on a desktop', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'set E2E_EMAIL + E2E_PASSWORD to run');
  test.use({ viewport: { width: 1280, height: 900 } });

  test('one tab open at a time, in the address, by mouse and by keyboard', async ({ page }) => {
    test.setTimeout(180_000);
    await signIn(page);
    await open(page);
    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveText(['Thesis', 'Cycle', 'Fundamentals', 'Sentiment']);
    await expect(tabs.first()).toHaveAttribute('aria-selected', 'true');
    await expect(panel(page, 'thesis')).toHaveAttribute('data-active', 'true');
    await expect(page.locator('[role="tabpanel"][data-active="true"]')).toHaveCount(1);

    await page.getByRole('tab', { name: 'Cycle' }).click();
    await expect(page).toHaveURL(/#cycle$/);
    await expect(panel(page, 'cycle')).toHaveAttribute('data-active', 'true');
    await expect(panel(page, 'thesis')).toHaveAttribute('data-active', 'false');
    // A closed panel is out of the reading order and the accessibility tree.
    await expect(panel(page, 'thesis')).toHaveAttribute('aria-hidden', 'true');

    // Arrow keys move along the strip (roving tabindex), End jumps to the last.
    await page.getByRole('tab', { name: 'Cycle' }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'Fundamentals' })).toBeFocused();
    await expect(page).toHaveURL(/#fundamentals$/);
    await page.keyboard.press('End');
    await expect(page.getByRole('tab', { name: 'Sentiment' })).toHaveAttribute('aria-selected', 'true');
  });

  test('a closed tab keeps its full width, so charts inside it are sized for real', async ({ page }) => {
    test.setTimeout(180_000);
    await signIn(page);
    await open(page);
    // The CLOSED Fundamentals panel is measured while closed: `display: none` gives it
    // width 0, and a chart built inside it then fits itself to nothing (the price chart
    // drew 1981–2026 on 1Y). Recharts re-measures once shown, so asserting on a chart
    // AFTER opening could not see this — a deliberate display:none passed that version.
    const open_ = await panel(page, 'thesis').evaluate((e) => e.getBoundingClientRect().width);
    const closed = await panel(page, 'fundamentals').evaluate((e) => ({
      w: e.getBoundingClientRect().width,
      display: getComputedStyle(e).display,
    }));
    expect(closed.display).not.toBe('none');
    expect(closed.w).toBeGreaterThan(200);
    expect(Math.abs(closed.w - open_)).toBeLessThanOrEqual(1);
    // And once opened, its charts are drawn at that width.
    await page.getByRole('tab', { name: 'Fundamentals' }).click();
    const charts = panel(page, 'fundamentals').locator('.recharts-wrapper');
    await expect(charts.first()).toBeVisible({ timeout: 60_000 });
    for (const w of await charts.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))) {
      expect(w).toBeGreaterThan(200);
    }
  });

  test('a resize while the Cycle tab is shut does not cost the price chart its 1Y view', async ({ page }) => {
    test.setTimeout(240_000);
    await signIn(page);
    // AE.V: a short history (2021 on), where a lost range shows 2021 instead of 2026.
    await page.setViewportSize({ width: 375, height: 760 });
    await page.goto('/stocks/ca/AE.V');
    await expect(page.locator('[data-stock-tabs]')).toBeVisible({ timeout: 90_000 });
    const chart = panel(page, 'cycle').locator('[data-price-chart]');
    await expect(chart).toHaveAttribute('data-visible-from', /\d{4}-/, { timeout: 60_000 });
    for (const w of [320, 768, 1920, 375]) {
      await page.setViewportSize({ width: w, height: 800 });
      await page.waitForTimeout(400);
    }
    await page.getByRole('tab', { name: 'Cycle' }).click();
    await expect
      .poll(async () => {
        const from = await chart.getAttribute('data-visible-from');
        return from ? (Date.now() - Date.parse(from)) / 86_400_000 : -1;
      }, { timeout: 15_000, message: 'days from the first date in view to today' })
      .toBeLessThan(400);
    // And a wider or narrower window keeps one year — the price chart AND the drawdown
    // chart that follows it (narrowed, it once showed only the last few weeks).
    const days = async (loc: typeof chart) => {
      const f = await loc.getAttribute('data-visible-from');
      return f ? (Date.now() - Date.parse(f)) / 86_400_000 : -1;
    };
    const dd = panel(page, 'cycle').locator('[data-drawdown-chart]');
    for (const w of [1920, 375]) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.waitForTimeout(800);
      expect(await days(chart), `price chart at ${w}px`).toBeGreaterThan(300);
      expect(await days(chart), `price chart at ${w}px`).toBeLessThan(400);
      expect(await days(dd), `drawdown chart at ${w}px`).toBeGreaterThan(300);
      expect(await days(dd), `drawdown chart at ${w}px`).toBeLessThan(400);
    }
  });

  for (const [hash, tab] of [
    ['#sec-sentiment', 'sentiment'],
    ['#sec-scorecard', 'thesis'],
    ['#fundamentals', 'fundamentals'],
  ] as const) {
    test(`arriving at ${hash} opens ${tab}`, async ({ page }) => {
      test.setTimeout(150_000);
      await signIn(page);
      await open(page, hash);
      await expect(panel(page, tab)).toHaveAttribute('data-active', 'true');
      await expect(page.getByRole('tab', { name: new RegExp(`^${tab}$`, 'i') })).toHaveAttribute('aria-selected', 'true');
    });
  }

  test('lists are not folded from 768px', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await open(page, '#sentiment');
    const list = panel(page, 'sentiment').locator('[data-fold="list"]').first();
    await expect(list).toBeVisible({ timeout: 60_000 });
    await expect(list.locator('.fold-more')).toBeHidden();
    const rows = list.locator('[data-fold-list] > *');
    const n = await rows.count();
    expect(n, 'AAPL has more than five rows here').toBeGreaterThan(5);
    await expect(rows.nth(n - 1)).toBeVisible();
  });
});

test.describe('on a phone', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'set E2E_EMAIL + E2E_PASSWORD to run');
  test.use({ viewport: { width: 375, height: 812 } });

  test('the ⋯ sheet holds the report and Methodology', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await open(page);
    await page.locator('[data-stock-more]').click();
    const sheet = page.locator('[data-stock-more-sheet]');
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: /download report/i })).toBeVisible();
    await sheet.getByRole('button', { name: /^methodology/i }).click();
    await expect(sheet).toHaveCount(0);
    const modal = page.locator('[data-methodology]');
    await expect(modal).toBeVisible();
    // A sheet from the bottom on a phone, like every other pop-up (simplify plan).
    const box = await modal.boundingBox();
    expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBeGreaterThanOrEqual(810);
    // The five tiers are full words, never cut ("CONSTRUC" until 12 Dec 2026).
    // Measured as the TEXT against the chip, because the label's own box grows with
    // its word and so never reports overflowing (a first version of this check passed
    // on the cut chips).
    const cut = await modal.evaluate((el) =>
      [...el.querySelectorAll('[style*="--c-tier"]')].filter((tile) =>
        [...tile.children].some((line) => {
          const r = document.createRange();
          r.selectNodeContents(line);
          const t = tile.getBoundingClientRect();
          const w = r.getBoundingClientRect();
          return w.left < t.left - 0.5 || w.right > t.right + 0.5;
        }),
      ).length,
    );
    expect(cut).toBe(0);
    // A formula keeps its lines whole: it scrolls inside its box rather than wrapping,
    // and a box that scrolls can be reached by keyboard.
    const pres = await modal.evaluate((el) =>
      [...el.querySelectorAll('pre')].map((p) => ({
        wraps: getComputedStyle(p).whiteSpace !== 'pre',
        unreachable: p.scrollWidth > p.clientWidth + 1 && p.tabIndex < 0,
      })),
    );
    expect(pres.length).toBeGreaterThan(0);
    expect(pres.filter((p) => p.wraps || p.unreachable)).toEqual([]);
    // Closing it returns focus to the ⋯ button: the row that opened it left with its
    // sheet, and without this a keyboard reader lands at the top of the document.
    await page.keyboard.press('Escape');
    await expect(modal).toHaveCount(0);
    await expect(page.locator('[data-stock-more]')).toBeFocused({ timeout: 5_000 });
  });

  test('the price pins to the top bar once it scrolls away, and unpins', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await open(page);
    const html = page.locator('html');
    await expect(html).not.toHaveAttribute('data-stock-pinned', /.*/);
    await page.mouse.wheel(0, 1600);
    await expect(html).toHaveAttribute('data-stock-pinned', /.*/);
    await expect(page.locator('[data-stock-pinned-title]')).toContainText('AAPL');
    await page.evaluate(() => window.scrollTo(0, 0));
    await expect(html).not.toHaveAttribute('data-stock-pinned', /.*/);
  });

  test('a long list shows five rows, then all of them', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await open(page, '#sentiment');
    const list = panel(page, 'sentiment').locator('[data-fold="list"]').first();
    const rows = list.locator('[data-fold-list] > *');
    await expect(rows.first()).toBeVisible({ timeout: 60_000 });
    const n = await rows.count();
    expect(n).toBeGreaterThan(5);
    await expect(rows.nth(4)).toBeVisible();
    await expect(rows.nth(5)).toBeHidden();
    await list.locator('.fold-more').click();
    await expect(rows.nth(n - 1)).toBeVisible();
  });

  test('Key Metrics: groups fold, Valuation open first', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await open(page, '#fundamentals');
    const groups = panel(page, 'fundamentals').locator('tbody.km-group');
    await expect(groups.first()).toBeAttached({ timeout: 60_000 });
    const btn = (i: number) => groups.nth(i).locator('.km-group-btn');
    await expect(btn(0)).toContainText(/valuation/i);
    await expect(btn(0)).toHaveAttribute('aria-expanded', 'true');
    await expect(groups.nth(0).locator('tr:not(.km-group-row)').first()).toBeVisible();
    await expect(btn(1)).toHaveAttribute('aria-expanded', 'false');
    await expect(groups.nth(1).locator('tr:not(.km-group-row)').first()).toBeHidden();
    await btn(1).click();
    await expect(groups.nth(1).locator('tr:not(.km-group-row)').first()).toBeVisible();
    // The chevron is on screen, not off the side of a table wider than the card.
    const box = await btn(1).boundingBox();
    expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  });
});
