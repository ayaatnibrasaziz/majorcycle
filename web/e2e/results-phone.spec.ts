import { randomUUID } from 'node:crypto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { expect, test, type Page } from '@playwright/test';

import { RUNNING_KEY } from '../lib/analysis';
import { RUN_SNAPSHOT, RUN_SNAPSHOT_ROWS, SNAPSHOT_KEY } from './fixtures/runSnapshot';
import { signInAs } from './lib/session';

/**
 * The phone Results page (owner-approved design, 2026-10-02).
 *
 * Until then a phone showed the same four boxes per stock whatever the Simple /
 * Analyst / Full switch said, had no way to sort, and there was no Market filter
 * anywhere. These drive the real page, signed in as a throwaway PAID account (the
 * screener is premium, so a free session would measure the upsell — 11bd).
 *
 * ⚠️ The load-bearing test is the PARITY one: every value on a phone card must read
 * exactly as the same cell in the desktop table. Both are in the DOM at once (one is
 * hidden by width), so the comparison needs no second page load.
 */

const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;

const GROUPS = {
  Simple: [] as string[],
  Analyst: ['MajorCycle Verdict', 'Price & Analyst Targets', 'Major Cycle'],
  Full: [
    'MajorCycle Verdict',
    'Price & Analyst Targets',
    'Major Cycle',
    'Valuation Ratios',
    'Profitability & Health',
    'Growth & Sentiment',
  ],
};

async function openResults(page: Page, width: number): Promise<void> {
  await page.setViewportSize({ width, height: 900 });
  await page.goto('/stocks');
  await page.evaluate(
    ([key, snap]) => sessionStorage.setItem(key as string, JSON.stringify(snap)),
    [SNAPSHOT_KEY, RUN_SNAPSHOT] as const,
  );
  await page.goto('/results');
  // One layout is built per width: cards below 1024px, the table from 1024px.
  const items = width < 1024 ? '.result-card' : '.results-table tbody tr';
  await expect(page.locator(items)).toHaveCount(RUN_SNAPSHOT_ROWS, { timeout: 30_000 });
}

/** The "Sort & filter" pop-up, where Sort and Detail level live below 1024px. */
async function openSheet(page: Page): Promise<void> {
  await page.locator('[data-filter-trigger]').click();
  await expect(page.locator('[data-filter-sheet]')).toBeVisible();
}

async function closeSheet(page: Page): Promise<void> {
  await page.locator('.rf-show').click();
  await expect(page.locator('[data-filter-sheet]')).toHaveCount(0);
}

/** The list follows its controls by a beat (Results.tsx, `useDeferredValue`) and says so. */
const caughtUp = (page: Page) => expect(page.locator('[data-results-list][aria-busy]')).toHaveCount(0);
const firstColumn = async (page: Page) => {
  await caughtUp(page);
  return page.locator('.result-card .result-card-ticker').allTextContents();
};

test.describe('the Results page on a phone', () => {
  test.describe.configure({ mode: 'serial' });
  test.skip(!SERVICE_KEY || !SUPABASE_URL, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL to run');

  let admin: SupabaseClient;
  let userId = '';
  let email = '';
  let password = '';

  test.beforeAll(async () => {
    const run = randomUUID().slice(0, 12);
    email = `phone-e2e-${run}@example.com`;
    password = `E2e!phone-${run}`;
    admin = createClient(SUPABASE_URL!, SERVICE_KEY!, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data?.user) throw new Error(`could not create user: ${error?.message}`);
    userId = data.user.id;
    const { error: upd } = await admin
      .from('profiles')
      .update({
        subscription_status: 'active',
        grace_until: null,
        billing_blocked: false,
        acknowledged_disclaimer_at: new Date().toISOString(),
      })
      .eq('id', userId);
    if (upd) throw new Error(`could not grant entitlement: ${upd.message}`);
  });

  test.afterAll(async () => {
    if (admin && userId) await admin.auth.admin.deleteUser(userId);
  });

  test.beforeEach(async ({ page }) => {
    await signInAs(page, email, password);
  });

  test('each detail level shows its own groups on the card', async ({ page }) => {
    await openResults(page, 375);
    for (const [mode, groups] of Object.entries(GROUPS)) {
      await openSheet(page);
      await page.getByRole('button', { name: mode, exact: true }).click();
      await closeSheet(page);
      await caughtUp(page);
      const shown = await page.locator('.result-card').first().locator('.result-card-band').allTextContents();
      expect(shown.map((s) => s.trim()), `${mode} view`).toEqual(groups);
    }
  });

  test('a card reads exactly as the desktop table does, cell for cell', async ({ page }) => {
    await openResults(page, 375);
    await openSheet(page);
    await page.getByRole('button', { name: 'Full', exact: true }).click();
    await closeSheet(page);
    await caughtUp(page);
    // The page builds ONE layout at a time (cards below 1024px, the table above), so the
    // cards are read here and the table after widening the window: same run, same
    // detail level, the same component's state.
    const cards = await page.evaluate(() => {
      const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
      return [...document.querySelectorAll('.result-card')].map((c) => ({
        ticker: norm(c.querySelector('.result-card-ticker')?.textContent),
        stats: [...c.querySelectorAll('.result-card-stat')].map((stat) => [
          norm(stat.querySelector('.result-card-stat-label')?.textContent),
          norm(stat.querySelector('.result-card-stat-val')?.textContent),
        ]),
      }));
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await expect(page.locator('.results-table tbody tr')).toHaveCount(RUN_SNAPSHOT_ROWS, { timeout: 30_000 });
    const mismatches = await page.evaluate((cards) => {
      const norm = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
      const heads = [...document.querySelectorAll('.results-table thead tr:last-child th')].map((th) =>
        norm(th.childNodes[0]?.textContent),
      );
      const out: string[] = [];
      let compared = 0;
      for (const tr of document.querySelectorAll('.results-table tbody tr')) {
        const cells = [...tr.querySelectorAll('td')];
        // The symbol only: the cell also carries the market tag (US/AU/CA).
        const ticker = norm(cells[0]?.querySelector('.ticker-cell')?.childNodes[0]?.textContent);
        const card = cards.find((c) => c.ticker === ticker);
        if (!card) { out.push(`${ticker}: no card`); continue; }
        for (const [label, a] of card.stats) {
          const i = heads.indexOf(label ?? '');
          if (i < 0) { out.push(`${ticker}: card label "${label}" is not a table column`); continue; }
          const b = norm(cells[i]?.textContent);
          compared++;
          if (a !== b) out.push(`${ticker} ${label}: card "${a}" vs table "${b}"`);
        }
      }
      return { out, compared };
    }, cards);
    // CONTROL: the comparison really ran over every card's boxes.
    expect(mismatches.compared).toBeGreaterThan(RUN_SNAPSHOT_ROWS * 20);
    expect(mismatches.out).toEqual([]);
  });

  test('Sort by reorders the cards, and the direction button flips the order', async ({ page }) => {
    await openResults(page, 375);
    const tickers = RUN_SNAPSHOT.results.map((r) => r.ticker);
    await openSheet(page);
    await page.getByLabel('Sort by').selectOption('ticker');
    await expect(page.locator('.rf-dir')).toHaveText('A to Z');
    await closeSheet(page);
    expect(await firstColumn(page)).toEqual([...tickers].sort());
    await openSheet(page);
    await page.locator('.rf-dir').click();
    await closeSheet(page);
    expect(await firstColumn(page)).toEqual([...tickers].sort().reverse());
    // CONTROL: the default order is by Overall, highest first, and differs from both.
    await openSheet(page);
    await page.getByLabel('Sort by').selectOption('overall');
    await expect(page.locator('.rf-dir')).toHaveText('High to low');
    await closeSheet(page);
    expect((await firstColumn(page))[0]).toBe('AAAA');
  });

  // Owner, 2026-12-23: sorting the cards took three presses, now one.
  test('one tap sorts the cards, agrees with the pop-up, and the row fits from 320px', async ({ page }) => {
    await openResults(page, 375);
    const row = page.locator('[data-quick-sort]');
    const button = (key: string) => row.locator(`[data-sort="${key}"]`);
    const pressed = () => row.locator('[aria-pressed="true"]').allTextContents();
    expect(await row.getByRole('button').allTextContents()).toEqual(['Overall', 'Valuation', 'Cycle Position']);
    expect(await pressed()).toEqual(['Overall']);
    // Each tap gives exactly the order the pop-up's own choice gives, highest first.
    const seen: string[][] = [];
    for (const key of ['cyclePos', 'valuation', 'overall']) {
      await openSheet(page);
      await page.getByLabel('Sort by').selectOption(key);
      await closeSheet(page);
      const want = await firstColumn(page);
      await button(key === 'overall' ? 'valuation' : 'overall').click();
      await button(key).click();
      expect(await firstColumn(page), key).toEqual(want);
      await expect(button(key)).toHaveAttribute('aria-pressed', 'true');
      expect(await pressed(), key).toHaveLength(1);
      seen.push(want);
    }
    // CONTROL: the three orders are not all the same order, or the test above proves nothing.
    expect(new Set(seen.map(String)).size).toBeGreaterThan(1);
    // Turned round in the pop-up, no button claims "highest first"; a tap restores it.
    await openSheet(page);
    await page.locator('.rf-dir').click();
    await closeSheet(page);
    expect(await pressed()).toEqual([]);
    await button('overall').click();
    expect(await firstColumn(page)).toEqual(seen[2]);
    // Room to spare at every width it shows at, not merely a fit (11i-b).
    for (let width = 320; width <= 1020; width += width < 500 ? 5 : 20) {
      await page.setViewportSize({ width, height: 800 });
      const m = await row.evaluate((el) => {
        const room = [...el.querySelectorAll('button')].map((b) => {
          const s = getComputedStyle(b);
          const range = document.createRange();
          range.selectNodeContents(b);
          const need = range.getBoundingClientRect().width + parseFloat(s.paddingLeft) + parseFloat(s.paddingRight) + 2;
          return Math.min(b.getBoundingClientRect().width - need, el.getBoundingClientRect().right - b.getBoundingClientRect().right + 1);
        });
        const slack = [...el.querySelectorAll('button')].reduce((n, b) => {
          const s = getComputedStyle(b);
          const range = document.createRange();
          range.selectNodeContents(b);
          return n + b.getBoundingClientRect().width - range.getBoundingClientRect().width - parseFloat(s.paddingLeft) * 2 - 2;
        }, 0);
        return { room: Math.min(...room), slack, tall: Math.min(...[...el.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height)) };
      });
      expect(m.room, `nothing cut or hanging out at ${width}px`).toBeGreaterThanOrEqual(-0.5);
      expect(m.slack, `spare room in the row at ${width}px`).toBeGreaterThanOrEqual(10);
      expect(m.tall, `tall enough to tap at ${width}px`).toBeGreaterThanOrEqual(40);
    }
    // From 1024px the column headings sort, so the row is gone.
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(row).toBeHidden();
  });

  test('a one-market run offers no Market choice; a mixed one does, and it narrows', async ({ page }) => {
    await openResults(page, 375);
    await openSheet(page);
    await expect(page.locator('[data-filter-sheet]').getByRole('heading', { name: 'Market' })).toHaveCount(0);
    await page.keyboard.press('Escape');

    // The same run with one Australian ticker in it.
    const mixed = {
      ...RUN_SNAPSHOT,
      results: RUN_SNAPSHOT.results.map((r) => (r.ticker === 'EEEE' ? { ...r, ticker: 'EEEE.AX' } : r)),
    };
    await page.evaluate(([k, snap]) => sessionStorage.setItem(k as string, JSON.stringify(snap)), [SNAPSHOT_KEY, mixed] as const);
    await page.reload();
    await expect(page.locator('.result-card')).toHaveCount(RUN_SNAPSHOT_ROWS, { timeout: 30_000 });
    await openSheet(page);
    const sheet = page.locator('[data-filter-sheet]');
    await sheet.getByRole('button', { name: 'AU', exact: true }).click();
    await expect(sheet.locator('.rf-show')).toHaveText('Show 1 result');
    await closeSheet(page);
    await expect(page.locator('.result-card')).toHaveCount(1);
    await expect(page.locator('[data-applied-chip="market"]')).toHaveText(/AU only/);
    // The chip's ✕ removes just that filter.
    await page.locator('[data-applied-chip="market"]').click();
    await expect(page.locator('.result-card')).toHaveCount(RUN_SNAPSHOT_ROWS);
    await expect(page.locator('[data-applied-filters]')).toHaveCount(0);
  });

  test('the count shows only when filtered, and a filter reads back as a chip', async ({ page }) => {
    await openResults(page, 375);
    const count = page.locator('[data-result-count]');
    await expect(count).toHaveClass(/sr-only/);
    await expect(page.locator('[data-filter-trigger] .tool-badge')).toHaveCount(0);

    await openSheet(page);
    await page.locator('[data-filter-sheet]').getByRole('button', { name: '65+', exact: true }).click();
    await closeSheet(page);
    await expect(page.locator('[data-applied-chip="min"]')).toHaveText(/Min rating 65\+/);
    await expect(count).toHaveText(`2 of ${RUN_SNAPSHOT_ROWS} results`);
    await expect(count).not.toHaveClass(/sr-only/);
    await expect(page.locator('[data-filter-trigger] .tool-badge')).toHaveText('1');

    // The chip's ✕ takes the minimum off again.
    await page.locator('[data-applied-chip="min"]').click();
    await expect(page.locator('.result-card')).toHaveCount(RUN_SNAPSHOT_ROWS);
    // A tier badge on a card narrows to that tier, and the chip names it.
    await page.locator('.result-card').filter({ hasText: 'CCCC' }).locator('.result-card-filter').click();
    await expect(page.locator('[data-applied-chip="tiers"]')).toHaveText(/Neutral/);
    await expect(page.locator('.result-card')).toHaveCount(2);

    // "Clear all" puts everything back, and the count leaves the screen (but not the
    // page: its live region announces the change).
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.locator('.result-card')).toHaveCount(RUN_SNAPSHOT_ROWS);
    await expect(count).toHaveClass(/sr-only/);
    await expect(count).toHaveText(`${RUN_SNAPSHOT_ROWS} results`);
  });

  test('the briefing pills filter, read as pressed, and press again to undo', async ({ page }) => {
    await openResults(page, 375);
    const pill = page.locator('[data-pill="weak"]');
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.result-card')).toHaveCount(2);
    await expect(page.locator('[data-applied-chip="tiers"]')).toHaveText(/Cautious \/ Bearish/);
    await pill.click();
    await expect(pill).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.result-card')).toHaveCount(RUN_SNAPSHOT_ROWS);
  });

  test('More holds the map and both downloads; the map opens over the page and closes back', async ({ page }) => {
    await openResults(page, 375);
    await page.locator('[data-more-trigger]').click();
    const sheet = page.locator('[data-more-sheet]');
    await expect(sheet.locator('[data-more]')).toHaveText([/Opportunity map/, /Download CSV/, /Download Excel/]);
    await sheet.locator('[data-more="map"]').click();
    const map = page.locator('[data-map-dialog]');
    await expect(map.locator('.opp-legend-item').first()).toBeVisible({ timeout: 15_000 });
    // Focus lands on the pop-up itself, not on the title's ⓘ (which would open its bubble).
    await expect(page.locator('[role="tooltip"]')).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(map).toHaveCount(0);
    await expect(page.locator('[data-more-trigger]')).toBeFocused();
  });

  /**
   * The Excel download, driven for real: pressed in the browser, saved, and opened
   * again with exceljs. Opening it runs exceljs's READER, which is the only part that
   * uses unzipper — pinned to 0.12.4 on 2026-12-12 for GHSA-2756-j7rr-9464 — so this
   * proves both the file the reader gets and that the pinned version still works.
   */
  test('Download Excel saves a workbook that opens and holds the run', async ({ page }) => {
    await openResults(page, 1280);
    await page.locator('[data-more-trigger]').click();
    const download = page.waitForEvent('download');
    await page.locator('[data-more="xlsx"]').click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.xlsx$/);
    const { default: ExcelJS } = await import('exceljs');
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.readFile(await file.path());
    const text = wb.worksheets.map((ws) => ws.getSheetValues().flat().join(' ')).join(' ');
    for (const r of RUN_SNAPSHOT.results) expect(text).toContain(r.ticker);
  });

  /**
   * The "couldn't be scored" strip requests a ticker through the SAME helper as the
   * Stocks search (lib/useTickerRequest.ts, simplify plan Stage 6), so it reports both
   * outcomes the same way — and keeps the server's own words on a refusal, which it
   * once threw away (audit 5A-110). Both answers are given here; nothing is queued.
   */
  test('a skipped ticker can be requested, and a refusal says why', async ({ page }) => {
    await page.route('**/api/listings/status', (r) =>
      r.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ statuses: { GGGG: { inListings: true, covered: false, retired: false, requestStatus: null } } }),
      }),
    );
    let answer: { status: number; body: unknown } = {
      status: 503,
      body: { error: 'We could not check that listing just now. Please try again in a minute.' },
    };
    await page.route('**/api/request-ticker', (r) =>
      r.fulfill({ status: answer.status, contentType: 'application/json', body: JSON.stringify(answer.body) }),
    );
    await openResults(page, 375);
    await page.locator('.skipped-summary').click();
    const request = page.locator('.skipped-req');
    await request.click();
    const note = page.locator('.skipped-strip [data-request-notice]');
    await expect(note).toHaveAttribute('role', 'alert');
    await expect(note).toContainText('could not check that listing');
    await expect(request).toBeVisible();
    answer = { status: 200, body: { ok: true } };
    await request.click();
    await expect(note).toHaveAttribute('role', 'status');
    await expect(note).toContainText('GGGG requested');
    await expect(page.locator('.skipped-strip .skipped-pill')).toHaveText('Requested');
  });

  test('a finished screen opens in a NEW tab, and signing out removes it', async ({ page, context }) => {
    // Kept per account in localStorage (lib/analysis.tsx), so a second tab finds it.
    await page.goto('/stocks');
    const key = `mc:analysis-last-v1:${userId}`;
    await page.evaluate(
      ([k, snap, owner]) => localStorage.setItem(k as string, JSON.stringify({ ...(snap as object), owner })),
      [key, RUN_SNAPSHOT, userId] as const,
    );
    const tab = await context.newPage();
    await tab.goto('/results');
    await expect(tab.locator('.results-table tbody tr')).toHaveCount(RUN_SNAPSHOT_ROWS, { timeout: 30_000 });
    // CONTROL: a copy belonging to ANOTHER account is never shown.
    await tab.evaluate(([k]) => {
      const v = JSON.parse(localStorage.getItem(k as string) ?? '{}');
      localStorage.setItem(k as string, JSON.stringify({ ...v, owner: 'someone-else' }));
      sessionStorage.clear();
    }, [key] as const);
    await tab.reload();
    await expect(tab.getByText('No analysis run yet')).toBeVisible({ timeout: 30_000 });
    await tab.close();

    await page.evaluate(([k, snap, owner]) => localStorage.setItem(k as string, JSON.stringify({ ...(snap as object), owner })), [key, RUN_SNAPSHOT, userId] as const);
    await page.setViewportSize({ width: 1280, height: 900 });
    // Sign out lives on the Account page (simplify plan, Stage 1).
    await page.goto('/account');
    await page.getByRole('button', { name: /^sign out/i }).click();
    await page.waitForURL('**/login');
    const left = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('mc:analysis')));
    expect(left).toEqual([]);
  });

  test('a run cut off by a reload is named on Run and Results, and the older run is not offered as it', async ({ page }) => {
    await page.goto('/stocks');
    // An earlier finished run in this tab, then a run that was still going when the page reloaded.
    await page.evaluate(
      ([snapKey, snap, runKey]) => {
        sessionStorage.setItem(snapKey as string, JSON.stringify(snap));
        sessionStorage.setItem(runKey as string, JSON.stringify({ tickerCount: 9, startedAt: new Date().toISOString() }));
      },
      [SNAPSHOT_KEY, RUN_SNAPSHOT, RUNNING_KEY] as const,
    );
    await page.goto('/run');
    await expect(page.getByText('Your last run did not finish.')).toBeVisible({ timeout: 30_000 });
    await expect(page.getByText('screening 9 stocks')).toBeVisible();
    // The OLDER run's "complete" summary and the re-run card stay away.
    await expect(page.getByRole('button', { name: 'View Full Results' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Re-run', exact: true })).toHaveCount(0);

    await page.goto('/results');
    await expect(page.getByText('The results below are from your previous, finished run.')).toBeVisible({ timeout: 30_000 });
    await page.getByRole('button', { name: 'Dismiss' }).click();
    await page.reload();
    // The default window is desktop-wide, where the page builds the table, not the cards.
    await expect(page.locator('.results-table tbody tr')).toHaveCount(RUN_SNAPSHOT_ROWS, { timeout: 30_000 });
    // CONTROL: once dismissed it does not come back on the next load.
    await expect(page.getByText('Your last run did not finish.')).toHaveCount(0);
  });

  test('a refresh never says there is no analysis while the saved one is being read', async ({ page }) => {
    await openResults(page, 375);
    // The scripts arrive late, as on a slow phone: what shows meanwhile is the server's HTML.
    await page.route('**/_next/static/**/*.js*', async (route) => {
      await new Promise((r) => setTimeout(r, 2_500));
      await route.continue();
    });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('[data-results-opening]')).toBeVisible();
    await expect(page.getByText('No analysis run yet')).toHaveCount(0);
    await expect(page.locator('.result-card')).toHaveCount(RUN_SNAPSHOT_ROWS, { timeout: 60_000 });
    await expect(page.locator('[data-results-opening]')).toHaveCount(0);
  });

  test('sorting moves the rows without rebuilding them', async ({ page }) => {
    // React hangs each element's props on the element. The same object after a sort means
    // that row was moved, not drawn again (2026-12-23: 0.7 s on a phone, 2.6 s on a slow laptop).
    const props = (sel: string) =>
      page.evaluate((s) => {
        const w = window as unknown as { __kept?: Map<Element, unknown> };
        const of = (el: Element) =>
          (el as unknown as Record<string, unknown>)[Object.keys(el).find((k) => k.startsWith('__reactProps$'))!];
        const els = [...document.querySelectorAll(s)];
        if (!w.__kept) {
          w.__kept = new Map(els.map((el) => [el, of(el)]));
          return -1;
        }
        const redrawn = els.filter((el) => w.__kept!.get(el) !== of(el)).length;
        w.__kept = undefined;
        return redrawn;
      }, sel);
    const order = (sel: string) => page.locator(sel).allTextContents();

    await openResults(page, 375);
    let was = await order('.result-card-ticker');
    expect(await props('.result-card-open')).toBe(-1);
    await page.locator('[data-sort="cyclePos"]').click();
    // CONTROL: the order did change, or "nothing was rebuilt" would be true of a dead button.
    await expect.poll(() => order('.result-card-ticker')).not.toEqual(was);
    expect(await props('.result-card-open')).toBe(0);

    await openResults(page, 1280);
    was = await order('.results-table .ticker-cell');
    expect(await props('.results-table tbody tr')).toBe(-1);
    await page.locator('th[data-col="cyclePos"]').click();
    await expect.poll(() => order('.results-table .ticker-cell')).not.toEqual(was);
    expect(await props('.results-table tbody tr')).toBe(0);
  });

  test('cards run to 1023px with the pop-up; from 1024px the table, the Filter panel and headings', async ({ page }) => {
    await openResults(page, 768);
    // Below 1024px the table is not built at all, not merely hidden.
    await expect(page.locator('.results-table')).toHaveCount(0);
    await expect(page.locator('.result-card').first()).toBeVisible();
    await openSheet(page);
    await page.keyboard.press('Escape');
    await expect(page.locator('[data-filter-trigger]')).toBeFocused();

    await page.setViewportSize({ width: 1024, height: 900 });
    await expect(page.locator('.results-table')).toBeVisible();
    await expect(page.locator('[data-filter-trigger]')).toBeHidden();
    await page.locator('[data-filter-trigger-wide]').click();
    const panel = page.locator('[data-filter-panel]');
    await expect(panel).toBeVisible();
    // No Sort or Detail level in the panel: a desktop sorts from the headings and keeps
    // Detail level on the toolbar.
    await expect(panel.getByLabel('Sort by')).toHaveCount(0);
    await panel.getByRole('button', { name: 'Bearish' }).click();
    await expect(page.locator('.results-table tbody tr')).toHaveCount(RUN_SNAPSHOT_ROWS - 1);
    await caughtUp(page);
    // A keyboard reader keeps their place: the panel takes focus when it opens, never again.
    await expect(panel.getByRole('button', { name: 'Bearish' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await expect(page.locator('[data-filter-trigger-wide]')).toBeFocused();
    await expect(page.locator('[data-filter-trigger-wide] .tool-badge')).toContainText('1');

    // Tabbing past its last control closes it, or the reader would be on the table under it.
    await page.locator('[data-filter-trigger-wide]').click();
    await expect(panel).toBeFocused();
    for (let i = 0; i < 40 && (await panel.count()); i++) await page.keyboard.press('Tab');
    await expect(panel).toHaveCount(0);
    expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  });
});
