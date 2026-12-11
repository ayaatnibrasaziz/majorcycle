/**
 * The worked example inside every locked window (owner-approved design, 2026-12-04 —
 * reference/qa-philippines/design-2026-12-04.html, section 2).
 *
 * Two halves:
 *   1. PURE — the frozen example agrees with ITSELF and with the product's own rules:
 *      every label is the tier its score earns, every Overall is its 40/35/25 make-up,
 *      the Health Score is its five pillars, and every locked window has an example.
 *      A hand-copied snapshot that contradicted the product would be a false
 *      illustration on the paywall, which is the one place nobody can check it.
 *   2. BROWSER — the shared free E2E account opens each lock on a real page and the
 *      right example is in the window, with the button still reachable on a phone.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { RATING_WEIGHTS, tierFromLabel, tierFromScore } from '@/lib/ratings';
import {
  EXAMPLE_FOR,
  EXAMPLE_REPORT_IMAGE,
  EXAMPLE_SCREEN,
  EXAMPLE_SCREEN_INPUT,
  EXAMPLE_STOCK,
  exampleFor,
} from '@/lib/upgradeExample';

import { captureEvents } from './lib/captureEvents';
import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';

const read = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
/** Source with comments removed, so a guard never trips on its own explanation. */
const code = (p: string) => read(p).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test.describe('the frozen example agrees with the product', () => {
  test('every locked window has an example, and nothing else does', () => {
    const dialog = read('components/UpgradeDialog.tsx');
    const block = dialog.slice(dialog.indexOf('const FEATURES'), dialog.indexOf('export function UpgradeDialog'));
    const keys = [...block.matchAll(/^ {2}(?:'([^']+)'|(\w+)): \{/gm)].map((m) => m[1] ?? m[2]);
    // Five windows since Stage 5 of the simplify plan merged the Verdict and Scorecard
    // locks; this floor only proves the regex read the block, the equality below is the check.
    expect(keys.length, 'read the FEATURES keys').toBeGreaterThanOrEqual(5);
    expect([...keys].sort()).toEqual(Object.keys(EXAMPLE_FOR).sort());
    expect(exampleFor('Something we never lock')).toBeNull();
  });

  test('each label is the tier its score earns', () => {
    for (const r of EXAMPLE_SCREEN) {
      expect(tierFromLabel(r.label), r.ticker).toBe(tierFromScore(r.overall));
    }
  });

  test('each Overall is its 40/35/25 make-up (to the point)', () => {
    for (const r of EXAMPLE_SCREEN) {
      const made =
        (r.health * RATING_WEIGHTS.health + r.valuation * RATING_WEIGHTS.valuation + r.payoff * RATING_WEIGHTS.payoff) / 100;
      expect(Math.abs(made - r.overall), r.ticker).toBeLessThanOrEqual(1);
    }
    // CONTROL: the check can fail — a made-up 90 for Alphabet is caught.
    const g = EXAMPLE_SCREEN.find((r) => r.ticker === 'GOOGL')!;
    const made = (g.health * 40 + g.valuation * 35 + g.payoff * 25) / 100;
    expect(Math.abs(made - 90)).toBeGreaterThan(1);
  });

  test('the Health Score is its five pillars, weighted as the Scorecard weights them', () => {
    // SnowflakeRadar's AXES weights: 30 / 25 / 20 / 15 / 10.
    const w = [30, 25, 20, 15, 10];
    const made = EXAMPLE_STOCK.pillars.reduce((s, p, i) => s + p.score * w[i]!, 0) / 100;
    expect(Math.abs(made - EXAMPLE_STOCK.health)).toBeLessThanOrEqual(0.5);
    const radar = read('components/stocks/SnowflakeRadar.tsx');
    expect([...radar.matchAll(/weight: (\d+),/g)].map((m) => Number(m[1]))).toEqual(w);
    expect(EXAMPLE_STOCK.pillars.map((p) => p.label)).toEqual([
      ...radar.matchAll(/label: {2}'([^']+)'/g),
    ].map((m) => m[1]));
  });

  test('one stock, one date: the single-stock example IS the screen’s Alphabet row', () => {
    const g = EXAMPLE_SCREEN.find((r) => r.ticker === EXAMPLE_STOCK.ticker)!;
    for (const k of ['overall', 'label', 'health', 'valuation', 'payoff'] as const) {
      expect(EXAMPLE_STOCK[k], k).toBe(g[k]);
    }
    // The Verdict's second sentence states the Health Score; it must be this one.
    expect(EXAMPLE_STOCK.verdict.points[1]).toContain(`${Math.round(EXAMPLE_STOCK.health)}/100`);
    // Ranked as the Results table ranks: Overall, highest first.
    const scores = EXAMPLE_SCREEN.map((r) => r.overall);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect([...EXAMPLE_SCREEN_INPUT].sort()).toEqual(EXAMPLE_SCREEN.map((r) => r.ticker).sort());
  });

  test('the Verdict example carries all three sentences, the primary risk included', () => {
    expect(EXAMPLE_STOCK.verdict.points).toHaveLength(3);
    expect(EXAMPLE_STOCK.verdict.points[2]).toMatch(/^Primary risk:/);
  });

  test('the example never uses the analysis’s own field names (the paywall sweeps look for them)', () => {
    for (const p of ['lib/upgradeExample.ts', 'components/UpgradeExample.tsx']) {
      const src = code(p);
      for (const name of ['overallRating', 'financialHealthScore', 'valuationScore', 'cyclePayoffScore', 'overallLabel']) {
        expect(src.includes(name), `${p} names ${name}`).toBe(false);
      }
    }
  });
});

// ── In the browser ───────────────────────────────────────────────────────────────

/**
 * The Scorecard radar carries all five pillar names (owner, 2026-12-04: unlabelled it
 * "doesn't mean anything"), each wholly inside the example, none touching another, at
 * full size — and the chart itself is drawn, so five labels round nothing cannot pass.
 */
/** The merged lock's example: the Verdict's levels AND the five pillar bars, named. */
async function expectVerdictAndPillars(ex: ReturnType<Page['locator']>) {
  await expect(ex).toContainText('Primary risk:');
  for (const p of EXAMPLE_STOCK.pillars) await expect(ex).toContainText(p.label);
}

async function openLock(page: Page, opener: ReturnType<Page['locator']>, kind: string) {
  await expect(opener).toBeVisible({ timeout: 30_000 });
  await opener.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible({ timeout: 10_000 });
  const ex = dialog.getByTestId('upgrade-example');
  await expect(ex).toHaveAttribute('data-example', kind, { timeout: 15_000 });
  return { dialog, ex };
}

test.describe('the example in each locked window', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'needs the E2E account (free, no plan)');

  test('the stock page’s four locks each show their own example', async ({ page }) => {
    test.setTimeout(180_000);
    const events = await captureEvents(page);
    await signIn(page);
    await page.goto('/stocks/us/AAPL');

    const locks: Array<[ReturnType<Page['locator']>, string]> = [
      [page.getByRole('button', { name: /Overall Rating\b[\s\S]*included with a subscription/i }), 'overall'],
      [page.getByRole('button', { name: /Health Score\b[\s\S]*included with a subscription/i }), 'health'],
      // ONE lock for the Verdict and the Scorecard since Stage 5 of the simplify plan,
      // at the top of Thesis; it still answers the old #sec-scorecard anchor.
      [page.locator('#sec-scorecard').getByRole('button'), 'verdict-scorecard'],
      [page.locator('button[title="The downloadable report is included with a subscription"]'), 'report'],
    ];
    for (const [opener, kind] of locks) {
      const { dialog, ex } = await openLock(page, opener, kind);
      if (kind === 'verdict-scorecard') await expectVerdictAndPillars(ex);
      // Never the stock being read: this is AAPL's page, the example is Alphabet's.
      if (kind !== 'report') await expect(ex).toContainText('GOOGL');
      await dialog.getByRole('button', { name: /^close$/i }).click();
      await expect(dialog).toBeHidden();
    }
    // Analytics records which example each window showed, and that a lock opened it.
    const paywall = (await events()).filter(([n]) => n === 'view_paywall').map(([, p]) => p);
    expect(paywall.map((p) => p['example'])).toEqual(locks.map(([, k]) => k));
    expect(new Set(paywall.map((p) => p['source']))).toEqual(new Set(['lock']));
  });

  test('the report example picture is fetched BEFORE its window opens (owner, 2026-12-05)', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page);
    let fetchedAt = 0;
    page.on('requestfinished', (r) => {
      if (r.url().includes(EXAMPLE_REPORT_IMAGE.src) && !fetchedAt) fetchedAt = Date.now();
    });
    await page.goto('/stocks/us/AAPL');
    const button = page.locator('button[title="The downloadable report is included with a subscription"]');
    await button.hover();
    // Warmed by the idle callback or the hover — either way, before any click.
    await expect.poll(() => fetchedAt, { timeout: 15_000 }).toBeGreaterThan(0);
    const clickedAt = Date.now();
    expect(fetchedAt).toBeLessThan(clickedAt);
    const { ex } = await openLock(page, button, 'report');
    // And it is drawn from that copy: decoded, at its real size, with no second wait.
    const img = ex.locator('img');
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(
      EXAMPLE_REPORT_IMAGE.width,
    );
  });

  test('Overall shows whole numbers, and the Verdict its primary risk and three levels', async ({ page }) => {
    test.setTimeout(150_000);
    await signIn(page);
    await page.goto('/stocks/us/AAPL');
    let { dialog, ex } = await openLock(
      page,
      page.getByRole('button', { name: /Overall Rating\b[\s\S]*included with a subscription/i }),
      'overall',
    );
    for (const v of ['75', '59', '99']) await expect(ex.locator('dd', { hasText: new RegExp(`^${v}$`) })).toHaveCount(1);
    // CONTROL: no decimals reach the legend.
    await expect(ex.locator('dd', { hasText: '.' })).toHaveCount(0);
    await dialog.getByRole('button', { name: /^close$/i }).click();

    ({ dialog, ex } = await openLock(page, page.locator('#sec-scorecard').getByRole('button'), 'verdict-scorecard'));
    await expect(ex).toContainText('Primary risk:');
    for (const l of ['Entry zone', 'Reload level', 'Invalidation below']) await expect(ex).toContainText(new RegExp(l, 'i'));
  });

  test('the screener locks show the ranked example', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 900 });
    await signIn(page);
    // The E2E account has its three free screens untouched (lib/freeRuns.ts), so its
    // upgrade window opens from the line under the Run button on /run. /results has no
    // lock of its own since the simplify plan's Stage 3: it sends this reader to /run.
    const opener = () => page.locator('[data-free-note]').getByRole('button', { name: /see what.s included/i });
    for (const path of ['/run', '/results'] as const) {
      await page.goto(path);
      await page.waitForURL(/\/run/);
      const { dialog, ex } = await openLock(page, opener(), 'run');
      await expect(ex).toContainText('NVDA');
      await expect(ex.locator('.tier-badge')).toHaveCount(3);
      await dialog.getByRole('button', { name: /^close$/i }).click();
      await expect(dialog).toBeHidden();
    }
  });

  for (const width of [320, 375]) {
    test(`on a ${width}px phone the example fits and the button stays on screen`, async ({ page }) => {
      test.setTimeout(150_000);
      await page.setViewportSize({ width, height: 640 });
      await signIn(page);
      await page.goto('/stocks/us/AAPL');
      for (const [opener, kind] of [
        [page.locator('#sec-scorecard').getByRole('button'), 'verdict-scorecard'],
        // On a phone the report's lock is behind ⋯ (simplify plan, Stage 5): that row
        // opens the same window.
        [page.locator('[data-stock-more-sheet]').getByRole('button', { name: /download report/i }), 'report'],
      ] as const) {
        if (kind === 'report') await page.locator('[data-stock-more]').click();
        await opener.scrollIntoViewIfNeeded();
        const { dialog, ex } = await openLock(page, opener, kind);
        // Nothing in the example is wider than the example.
        const spill = await ex.evaluate((el) => el.scrollWidth - el.clientWidth);
        expect(spill, `${kind} spills sideways`).toBeLessThanOrEqual(0);
        // The "Example · … / as of …" line never breaks a phrase in two: each half is
        // one line of text (owner, 2026-12-04 — at 320px both used to wrap mid-phrase).
        const captionLines = await ex
          .locator('figcaption > span')
          .evaluateAll((spans) => spans.map((sp) => {
            // Count the text's own line boxes (a line height can compute as "normal").
            const r = document.createRange();
            r.selectNodeContents(sp);
            return new Set([...r.getClientRects()].map((b) => Math.round(b.top))).size;
          }));
        expect(captionLines, `${kind} caption halves`).toEqual([1, 1]);
        // The main button is visible without scrolling the window. While the account
        // has free screens left (the shared E2E account always does) that is "Run a
        // free screen" (lib/freeScreenOffer.ts); otherwise the trial or subscribe button.
        const cta = dialog
          .getByRole('link', { name: 'Run a free screen' })
          .or(dialog.getByRole('button', { name: /start free trial|subscribe|resubscribe/i }))
          .first();
        await expect(cta).toBeInViewport();
        // CLAUDE.md #4: the example shows ratings, so its disclaimer is in view unscrolled.
        await expect(ex.getByText('Information only — not financial advice.')).toBeInViewport();
        if (kind === 'verdict-scorecard') await expectVerdictAndPillars(ex);
        await dialog.getByRole('button', { name: /^close$/i }).click();
        await expect(dialog).toBeHidden();
      }
    });
  }
});
