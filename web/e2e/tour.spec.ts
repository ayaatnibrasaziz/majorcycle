import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

import { passCaptchaForTests } from './lib/captcha';
import { signInAs } from './lib/session';
import { createThrowawayUser, HAVE_SERVICE_ROLE, type ThrowawayUser } from './lib/throwawayUser';
import { act, expectStep, measure, nextButton, settled, stubScreens, tourCard } from './lib/tour';

/**
 * The onboarding tour on the live pages (docs/onboarding-plan.md): every plan, every step,
 * 320 to 1920, and the ways it can go wrong. The screener's answers are stubbed from the
 * tour's own stored example, so no test runs a market on the shared database.
 */
// Every test makes (or, for the sizes, finds in its own worker) its own account, so CI may
// split the file across its machines test by test.
test.describe.configure({ mode: 'parallel' });
test.skip(!HAVE_SERVICE_ROLE, 'set SUPABASE_SERVICE_ROLE_KEY + NEXT_PUBLIC_SUPABASE_URL to run');

const users: ThrowawayUser[] = [];
test.afterAll(async () => {
  // Emptied, not just removed: this can run between two tests of ONE worker, and the size
  // tests below then found the deleted account here and could not sign in (CI, 2026-12-23).
  for (const u of users.splice(0)) await u.remove();
});

const days = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString();
type Saved = { status: string; step: number; market?: string; run?: string; stock?: string; scored?: number; good?: number };
const saved = async (u: ThrowawayUser) => (await u.read<{ tour_progress: Saved | null }>('tour_progress')).tour_progress;

async function reader(label: string, profile: Record<string, unknown> = {}, usedScreens = 0): Promise<ThrowawayUser> {
  const u = await createThrowawayUser(`tour${label}`, { country: 'US', tour_progress: { status: 'due', step: 1 }, ...profile });
  users.push(u);
  if (usedScreens) {
    const { error } = await u.admin
      .from('free_screener_runs')
      .insert(Array.from({ length: usedScreens }, () => ({ user_id: u.id, ticker_count: 5, started_at: days(-1) })));
    if (error) throw new Error(error.message);
  }
  return u;
}

async function start(page: Page, u: ThrowawayUser, size = { width: 1280, height: 820 }) {
  page.setDefaultTimeout(30_000);
  await page.setViewportSize(size);
  await signInAs(page, u.email, u.password);
}

/** From wherever the tour is to `to`, doing what each step asks. Returns the steps seen. */
async function walk(page: Page, to: number): Promise<number[]> {
  const seen: number[] = [];
  for (let i = 0; i < 20; i++) {
    await settled(page);
    const step = Number(await page.locator('[data-tour-root]').getAttribute('data-step'));
    seen.push(step);
    if (step >= to) return seen;
    await act(page, step);
    await expect(page.locator('[data-tour-root]')).not.toHaveAttribute('data-step', String(step), { timeout: 60_000 });
  }
  throw new Error(`never reached ${to}: ${seen.join()}`);
}

test('a first sign-in: the terms, then the whole tour, then the Screener', async ({ page }) => {
  test.setTimeout(240_000);
  const u = await reader('first', { acknowledged_disclaimer_at: null, tour_progress: null });
  await stubScreens(page, { delayMs: 300 });
  await start(page, u);

  const gate = page.getByRole('dialog', { name: /welcome to majorcycle/i });
  await expect(gate).toBeVisible();
  await expect(page.locator('[data-tour-root]'), 'the tour waits for the terms').toHaveCount(0);
  await expect(gate.getByRole('button', { name: /sign out/i }), 'owner, 14 Dec: not on this window').toHaveCount(0);
  const proceed = gate.getByRole('button', { name: /continue to majorcycle/i });
  await expect(async () => {
    await gate.getByRole('checkbox').check();
    await expect(proceed).toBeEnabled({ timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await proceed.click();
  await expectStep(page, 1);

  // Nothing is chosen for them, and nothing but the lit control answers.
  await walk(page, 3);
  await expect(page.locator('.run-list-card[aria-pressed="true"]')).toHaveCount(0);
  await page.locator('a[href="/stocks"]').first().click({ force: true });
  await page.waitForTimeout(600);
  expect(new URL(page.url()).pathname).toBe('/run');
  await expectStep(page, 3);

  await act(page, 3, { list: 'tsx60' });
  await expectStep(page, 4);
  await settled(page);
  await page.locator('.preset-btn[data-preset="short"]').click({ force: true });
  await page.waitForTimeout(400);
  await expectStep(page, 4);

  // Back, and the market is theirs to choose again.
  await tourCard(page).getByRole('button', { name: 'Back' }).click();
  await expectStep(page, 3);
  await expect(page.locator('.run-list-card[aria-pressed="true"]')).toHaveCount(0);

  await settled(page);
  await act(page, 3, { list: 'asx200' });
  await walk(page, 8);
  // Tip 1 stays applied, exactly once (it is a toggle on the page itself).
  await expect(page.locator('[data-tour-root]')).toHaveAttribute('data-step', '8');
  await expect(page.locator('[data-row]').first()).toBeVisible();
  await expect(page.locator('tbody').getByText(/^(Neutral|Cautious|Bearish)$/)).toHaveCount(0);
  await act(page, 8);
  await expectStep(page, 9);
  // Deepest first: descending, not the other way up.
  await expect(page.locator('th[data-col="cyclePos"]')).toHaveAttribute('aria-sort', 'descending');

  // Back from the stock is the list again, to pick another.
  await walk(page, 10);
  await tourCard(page).getByRole('button', { name: 'Back' }).click();
  await expectStep(page, 9);
  await settled(page);
  expect(new URL(page.url()).pathname).toBe('/results');

  const seen = await walk(page, 17);
  expect(seen).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
  await page.getByRole('button', { name: /^Keep exploring free · 2 screens left$/ }).click();
  await expectStep(page, 'spot');
  await settled(page);
  expect(new URL(page.url()).pathname).toBe('/account');
  await expect.poll(async () => (await saved(u))?.status).toBe('done');
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.waitForURL(/\/run$/);
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);

  // Finished is finished: it never opens by itself again.
  await page.reload();
  await expect(page.locator('.run-list-card').first()).toBeVisible();
  await page.waitForTimeout(1_500);
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
});

test('it carries on after a reload, a turned phone, and on another device', async ({ page, browser }) => {
  test.setTimeout(240_000);
  const u = await reader('resume');
  await stubScreens(page);
  await start(page, u, { width: 390, height: 844 });
  await walk(page, 4);
  await page.reload();
  await expectStep(page, 4);
  await settled(page);
  await expect(page.locator('.run-list-card[data-list="asx200"]')).toHaveAttribute('aria-pressed', 'true');

  await page.setViewportSize({ width: 844, height: 390 });
  await expectStep(page, 4);
  await page.setViewportSize({ width: 390, height: 844 });
  await walk(page, 12);
  await page.setViewportSize({ width: 1280, height: 800 });
  await settled(page);
  await expectStep(page, 12);
  await page.reload();
  await expectStep(page, 12);
  await expect.poll(async () => (await saved(u))?.step).toBe(12);

  await page.goto('/learn');
  // Another device has never run their screen: it picks up on the stored example.
  const other = await browser.newContext();
  const page2 = await other.newPage();
  await u.patch({ tour_progress: { status: 'active', step: 6, market: 'asx200', run: 'real', scored: 195, good: 69 } });
  await start(page2, u);
  await expectStep(page2, 6);
  await settled(page2);
  await expect(page2.locator('[data-tour-example-note]')).toBeVisible();
  await other.close();
});

test('no free screens left: the example all the way, and nothing is run', async ({ page }) => {
  test.setTimeout(240_000);
  const u = await reader('none', { country: 'PH' }, 3);
  let runs = 0;
  await page.route('**/api/analyze**', (route) => {
    runs += 1;
    return route.abort();
  });
  await start(page, u, { width: 390, height: 844 });
  const seen = await walk(page, 17);
  expect(seen).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
  expect(runs).toBe(0);
  await expect(page.locator('.tour-price-n', { hasText: '₱299' })).toBeVisible();
  await expect(page.getByTestId('trial-today')).toContainText('You pay ₱0 today, then ₱299 on');
  await expect(page.getByRole('button', { name: 'Start 7-day free trial' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep browsing free' }).click();
  await expectStep(page, 'spot');
  await settled(page);
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.waitForURL(/\/run$/);
});

test('a plan on hold: the example, then the one button that fixes it, and no sale', async ({ page }) => {
  test.setTimeout(240_000);
  const u = await reader('hold', { subscription_status: 'past_due', current_period_end: days(-20) });
  await start(page, u);
  const seen = await walk(page, 17);
  expect(seen).not.toContain(16);
  const panel = page.locator('.tour-panel');
  await expect(panel.getByRole('button', { name: 'Update my card' })).toBeVisible();
  await expect(panel.getByText(/free trial|Subscribe/)).toHaveCount(0);
  await panel.getByRole('button', { name: 'Finish the tour' }).click();
  await expectStep(page, 'spot');
  await settled(page);
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
  expect(new URL(page.url()).pathname, 'the card is updated on this page').toBe('/account');
  // Outside the tour the example is gone, and /results is refused as ever.
  await page.goto('/results');
  await page.waitForURL(/\/run$/);
  await page.goto('/results?tour=1');
  await expect(page.locator('.results-empty')).toBeVisible();
  await expect(page.locator('.tier-badge')).toHaveCount(0);
});

test('a paying reader is sold nothing', async ({ page }) => {
  test.setTimeout(240_000);
  const u = await reader('paid', { subscription_status: 'active', current_period_end: days(20) });
  await stubScreens(page);
  await start(page, u);
  await walk(page, 17);
  const panel = page.locator('.tour-panel');
  await expect(panel.getByRole('heading', { name: 'You’re all set' })).toBeVisible();
  await expect(panel.locator('.tour-price')).toHaveCount(0);
  await panel.getByRole('button', { name: 'Finish' }).click();
  await expectStep(page, 'spot');
});

for (const at of [16, 17]) {
  test(`the browser's Back on page ${at} ends the tour on the reader's own list`, async ({ page }) => {
    test.setTimeout(240_000);
    const u = await reader(`end${at}`);
    await stubScreens(page);
    await start(page, u, { width: 390, height: 844 });
    await walk(page, at);
    await page.goBack();
    await page.waitForURL(/\/results$/);
    await expect(page.locator('[data-tour-root]')).toHaveCount(0);
    await expect(page.locator('.result-card').first()).toBeVisible();
    // It stays gone: no push to another page, no tour opening again.
    await page.waitForTimeout(1_500);
    await expect(page.locator('[data-tour-root]')).toHaveCount(0);
    expect(new URL(page.url()).pathname).toBe('/results');
    await expect.poll(async () => (await saved(u))?.status).toBe('done');
  });
}

test('picked up at the last page on another device, Back still lets the reader out', async ({ page }) => {
  test.setTimeout(180_000);
  const u = await reader('endresume', { tour_progress: { status: 'active', step: 17, market: 'sp500', run: 'real', stock: 'us/AAPL' } });
  await start(page, u, { width: 390, height: 844 });
  await expectStep(page, 17);
  await expect(page).toHaveURL(/\/stocks\/us\/AAPL/, { timeout: 90_000 });
  await settled(page);
  await page.goBack();
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
  await page.waitForTimeout(1_500);
  expect(new URL(page.url()).pathname).not.toMatch(/AAPL/);
});

test('before the last pages, Back from a stock still means "let me pick another"', async ({ page }) => {
  test.setTimeout(240_000);
  const u = await reader('pick');
  await stubScreens(page);
  await start(page, u, { width: 390, height: 844 });
  await walk(page, 11);
  await page.goBack();
  await expectStep(page, 9);
});

test('Finish later puts it away, and Account brings it back to the same step', async ({ page }) => {
  test.setTimeout(180_000);
  const u = await reader('later');
  await start(page, u);
  await walk(page, 4);
  await tourCard(page).getByRole('button', { name: 'Finish later' }).click();
  await expectStep(page, 'spot');
  await settled(page);
  expect(new URL(page.url()).pathname).toBe('/account');
  await page.getByRole('button', { name: 'Got it' }).click();
  await page.waitForURL(/\/run$/);
  await expect.poll(async () => await saved(u)).toMatchObject({ status: 'later', step: 4, market: 'asx200' });
  await page.goto('/account');
  await expect(page.locator('[data-tour-row]')).toBeVisible();
  await page.waitForTimeout(1_000);
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
  await page.locator('[data-tour-row]').click();
  await expectStep(page, 4);
});

test('the welcome email\'s button (/run#tour) opens the tour, even through sign-in', async ({ page }) => {
  test.setTimeout(180_000);
  // Owner, 2026-12-20: the welcome email ends on "Take the 2-minute tour". Most readers
  // open it on a phone where they are not signed in, so the mark has to survive /login.
  const u = await reader('mail', { tour_progress: { status: 'later', step: 4, market: 'asx200' } });
  page.setDefaultTimeout(30_000);
  await page.setViewportSize({ width: 1280, height: 820 });
  await passCaptchaForTests(page);
  await page.goto('/run#tour');
  await expect(page).toHaveURL(/\/login\?next=%2Frun#tour$/);
  await page.fill('input#email', u.email);
  await page.fill('input#password', u.password);
  await page.getByRole('button', { name: /^sign in$/i }).click();
  await page.waitForURL((url) => url.pathname === '/run', { timeout: 45_000 });
  await expectStep(page, 4);
  // The mark is wiped, so a reload does not open it again.
  await expect.poll(() => new URL(page.url()).hash).toBe('');
  // Control: the same page without the mark opens nothing.
  await tourCard(page).getByRole('button', { name: 'Finish later' }).click();
  await expectStep(page, 'spot');
  await settled(page);
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
  await page.goto('/run');
  await page.waitForTimeout(1_500);
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
  // And signed in, the mark opens it straight away.
  await page.goto('/run#tour');
  await expectStep(page, 4);
});

test('back after "Finish later" with a newer screen of their own: the tour reads that list', async ({ page }) => {
  test.setTimeout(240_000);
  // Owner, 2026-12-20: someone who puts the tour off, runs a different screen, and comes
  // back from the welcome email reads the NEWER list, so the counts the last page recaps
  // must follow it, not the screen the tour began with.
  const u = await reader('newer', { tour_progress: { status: 'later', step: 7, market: 'asx200', run: 'real', scored: 1, good: 1 } });
  await stubScreens(page);
  await start(page, u);
  await page.locator('.run-list-card[data-list="sp500"]').click();
  await page.locator('button:has-text("Run Analysis")').last().click();
  // A finished screen stays on the Screener with a button to its results. Never reload
  // while it runs: a full page load cuts the run off.
  await page.getByRole('button', { name: /view full results/i }).or(page.getByRole('link', { name: /view full results/i })).click({ timeout: 180_000 });
  await page.waitForURL(/\/results/);
  await expect
    .poll(() => page.locator('[data-results-list] [data-row]').count(), { timeout: 180_000 })
    .toBeGreaterThan(1);
  const rows = await page.locator('[data-results-list] [data-row]').count();
  await page.goto('/run#tour');
  await expectStep(page, 7);
  await expect(page).toHaveURL(/\/results/);
  await expect.poll(async () => (await saved(u))?.scored, { timeout: 15_000 }).toBe(rows);
});

test('a tour opened from Account ends on Account, not on the Screener', async ({ page }) => {
  test.setTimeout(180_000);
  // Owner, 2026-12-18: someone who chose "Take the tour" from Account is sent back there.
  const u = await reader('fromacct', {
    tour_progress: { status: 'later', step: 16, market: 'sp500', run: 'example', stock: 'us/AAPL' },
  });
  await stubScreens(page);
  await start(page, u);
  await page.goto('/account');
  await expect(async () => {
    await page.locator('[data-tour-row]').click({ timeout: 2_000 });
    await expectStep(page, 16, 3_000);
  }).toPass({ timeout: 30_000 });
  await expect.poll(async () => (await saved(u)) as Saved & { from?: string }).toMatchObject({ from: 'account' });
  await walk(page, 17);
  await page.locator('.tour-panel').getByRole('button', { name: /^Keep exploring free/ }).click();
  await expectStep(page, 'spot');
  await settled(page);
  await page.getByRole('button', { name: 'Got it' }).click();
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
  await page.waitForTimeout(1_500);
  expect(new URL(page.url()).pathname).toBe('/account');
});

test('an account from before the tour is never interrupted, and can still take it', async ({ page }) => {
  test.setTimeout(120_000);
  const u = await reader('old', { tour_progress: null });
  await start(page, u);
  await expect(page.locator('.run-list-card[aria-pressed="true"]')).toHaveCount(1);
  await page.waitForTimeout(1_500);
  await expect(page.locator('[data-tour-root]')).toHaveCount(0);
  await page.goto('/account');
  await expect(async () => {
    await page.locator('[data-tour-row]').click({ timeout: 2_000 });
    await expectStep(page, 1, 3_000);
  }).toPass({ timeout: 30_000 });
});

test('a screen that fails offers the example; a stock with no page offers the list', async ({ page }) => {
  test.setTimeout(240_000);
  const u = await reader('fail');
  await stubScreens(page, { fail: true });
  await start(page, u);
  await walk(page, 5);
  await act(page, 5);
  await expect(tourCard(page).getByRole('heading', { name: 'That screen didn’t finish' })).toBeVisible({ timeout: 90_000 });
  await tourCard(page).getByRole('button', { name: 'Show an example' }).click();
  await expectStep(page, 6);
  await settled(page);

  await u.patch({ tour_progress: { status: 'active', step: 11, market: 'asx200', run: 'example', stock: 'us/ZZZZQ' } });
  await page.goto('/run');
  await expect(tourCard(page).getByRole('heading', { name: 'No chart to read here' })).toBeVisible({ timeout: 60_000 });
  await tourCard(page).getByRole('button', { name: 'Back to the list' }).click();
  await expectStep(page, 9);
  await settled(page);
});

// Owner, 2026-12-19: on a phone the filter sheet's "Show results" sat under the tab bar,
// so the reader could neither press it nor scroll to it. Every press in `act()` now asks
// what a finger at the control's centre would land on (e2e/lib/tour.ts), so walking the
// whole tour at phone sizes checks every button the tour asks for.
for (const [width, height] of [[320, 568], [360, 740], [390, 844]] as const) {
  test(`at ${width}x${height} every control the tour asks for can be pressed`, async ({ page }) => {
    test.setTimeout(300_000);
    const u = await reader(`press${width}`, { acknowledged_disclaimer_at: null, tour_progress: null });
    await stubScreens(page);
    await start(page, u, { width, height });
    const gate = page.getByRole('dialog', { name: /welcome to majorcycle/i });
    await expect(async () => {
      await gate.getByRole('checkbox').check();
      await expect(gate.getByRole('button', { name: /continue to majorcycle/i })).toBeEnabled({ timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    await gate.getByRole('button', { name: /continue to majorcycle/i }).click();
    await expectStep(page, 1);
    const seen = await walk(page, 17);
    expect(seen).toEqual(Array.from({ length: 17 }, (_, i) => i + 1));
  });
}

// Filming the tour frame by frame (2026-12-23) showed two faults no still picture has: the
// light went BEHIND the search box on its way down to the Sort row, and the next, wider card
// hung off a tablet's right edge while it glided across.
for (const [width, height] of [[375, 760], [768, 1024], [844, 390]] as const) {
  test(`sorting at ${width}x${height}: the light is never behind the toolbar, nor the card off the screen`, async ({ page }) => {
    test.setTimeout(120_000);
    const u = await reader(`film${width}`, { tour_progress: { status: 'active', step: 7, market: 'asx200', run: 'example', scored: 195, good: 69 } });
    await start(page, u, { width, height });
    await expectStep(page, 7);
    await settled(page);
    await page.evaluate(() => {
      const seen = { frames: 0, crossed: 0, hidden: 0, off: 0 };
      (window as unknown as { __film: typeof seen }).__film = seen;
      const look = () => {
        const ring = document.querySelector('.tour-ring')?.getBoundingClientRect();
        const card = document.querySelector('[data-tour-card]')?.getBoundingClientRect();
        const bar = document.querySelector<HTMLElement>('.results-toolbar');
        if (ring && card && bar) {
          const b = bar.getBoundingClientRect();
          seen.frames += 1;
          if (card.right > document.documentElement.clientWidth + 1) seen.off += 1;
          // On the bar by more than its edge; a bar pinned under the header may cover it.
          const pinned = getComputedStyle(bar).position === 'sticky' && b.top <= document.querySelector('header')!.getBoundingClientRect().bottom + 1;
          if (!pinned && ring.top < b.bottom - 4 && ring.bottom > b.top + 4 && ring.left < b.right && ring.right > b.left) {
            seen.crossed += 1;
            if (getComputedStyle(bar).zIndex === '310') seen.hidden += 1;
          }
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await act(page, 7);
    await expectStep(page, 8);
    await settled(page);
    await act(page, 8);
    await expectStep(page, 9);
    await settled(page);
    const film = await page.evaluate(() => (window as unknown as { __film: { frames: number; crossed: number; hidden: number; off: number } }).__film);
    // CONTROLS: it was watching, and the light really did pass over the toolbar.
    expect(film.frames, JSON.stringify(film)).toBeGreaterThan(20);
    expect(film.crossed, JSON.stringify(film)).toBeGreaterThan(0);
    expect.soft(film.hidden, 'frames with the light behind the toolbar').toBe(0);
    expect(film.off, 'frames with the card past the right edge').toBe(0);
  });
}

// A reader from the ads tapped "Constructive or better" 44 times inside a minute
// (2026-12-26): on a slow phone every extra tap switched the filter back, and nothing was
// drawn until they stopped. The slow phone here is made by holding the page's thread, so the
// test means the same on any machine.
test('on a slow phone, tapping the lit button again and again answers it once', async ({ page }) => {
  test.setTimeout(120_000);
  const u = await reader('taps', { tour_progress: { status: 'active', step: 6, market: 'asx200', run: 'example', scored: 195, good: 69 } });
  // Before the page's own code, so it counts every tap, including those the tour takes.
  await page.addInitScript(() => {
    window.addEventListener(
      'click',
      (e) => {
        const w = window as unknown as { __taps?: { clicks: number } };
        if (w.__taps && (e.target as Element).closest?.('[data-pill="constructive"]')) w.__taps.clicks += 1;
      },
      true,
    );
  });
  await start(page, u, { width: 412, height: 800 });
  await expectStep(page, 6);
  await settled(page);
  await page.evaluate(() => {
    const hold = (ms: number) => {
      const end = performance.now() + ms;
      while (performance.now() < end);
    };
    const pill = document.querySelector<HTMLElement>('[data-pill="constructive"]')!;
    const seen = { slow: true, frames: 0, last: 0, top: NaN, clicks: 0, flips: 0 };
    (window as unknown as { __taps: typeof seen }).__taps = seen;
    const look = () => {
      if (seen.slow) hold(120);
      if (document.querySelector('[data-tour-root]')?.getAttribute('data-step') === '7') {
        seen.frames += 1;
        const top = Math.round(pill.getBoundingClientRect().top);
        if (top !== seen.top) seen.last = seen.frames;
        seen.top = top;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
    pill.addEventListener('click', () => hold(300));
    new MutationObserver((m) => void (seen.flips += m.length)).observe(pill, { attributes: true, attributeFilter: ['aria-pressed'] });
  });
  const read = () =>
    page.evaluate(() => (window as unknown as { __taps: { slow: boolean; frames: number; last: number; clicks: number; flips: number } }).__taps);
  await nextButton(page).click();
  await expectStep(page, 7);
  // The page scrolls the button into place. Every frame is slow, and it must still arrive in
  // about a second's worth of them: it took 39, however slow each one was.
  await expect.poll(async () => { const s = await read(); return s.frames - s.last; }, { timeout: 30_000 }).toBeGreaterThan(8);
  const moved = (await read()).last;
  expect(moved, 'CONTROL: the button did move').toBeGreaterThan(1);
  expect(moved, 'slow frames before the button stood still').toBeLessThan(20);

  await page.evaluate(() => void ((window as unknown as { __taps: { slow: boolean } }).__taps.slow = false));
  await settled(page);
  const box = (await page.locator('[data-pill="constructive"]').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  // Not awaited one by one: the taps queue behind the answer to the first, as a finger's do.
  await Promise.all(Array.from({ length: 6 }, () => [page.mouse.down(), page.mouse.up()]).flat());
  await expectStep(page, 8);
  await expect(page.locator('[data-pill="constructive"]')).toHaveAttribute('aria-pressed', 'true');
  const s = await read();
  expect(s.clicks, 'CONTROL: the taps reached the button').toBeGreaterThan(2);
  expect(s.flips, 'times the filter switched').toBe(1);
});

const SIZES: Array<[number, number]> = [
  [320, 568], [360, 740], [390, 844], [414, 896], [600, 960], [768, 1024], [844, 390], [1023, 768], [1024, 768], [1280, 800], [1440, 900], [1920, 1080],
];
for (const step of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17]) {
  test(`step ${step} fits from 320 to 1920`, async ({ page }) => {
    test.setTimeout(180_000);
    const u = users.find((x) => x.email.startsWith('toursizes')) ?? (await reader('sizes', { country: 'PH' }, 3));
    await u.patch({
      tour_progress: { status: 'active', step, market: 'asx200', run: step >= 6 ? 'example' : undefined, stock: 'au/CBA', scored: 195, good: 69 },
    });
    await start(page, u);
    await expectStep(page, step);
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      await settled(page);
      await expectStep(page, step);
      const m = await measure(page);
      const at = `step ${step} at ${width}x${height}: ${JSON.stringify(m)}`;
      expect(m.sideways, at).toBe(0);
      expect(m.clipped, at).toEqual([]);
      expect(m.card.l, at).toBeGreaterThanOrEqual(0);
      expect(m.card.r, at).toBeLessThanOrEqual(m.vw + 0.5);
      expect(m.card.t, at).toBeGreaterThanOrEqual(0);
      expect(m.card.b, at).toBeLessThanOrEqual(m.vh + 0.5);
      expect(m.pressCovered, at).toBe(0);
      // A short screen cannot hold the card and a whole chart; the right-hand end of it, today, stays clear.
      expect(m.ringCovered, at).toBeLessThan(height < 600 ? 0.85 : 0.5);
      if ([320, 844].includes(width) && [3, 4, 5, 7, 8, 10, 14].includes(step)) {
        // What they are asked to press really is what a finger there would press.
        const hit = await page.evaluate(() => {
          const press = document.querySelector<HTMLElement>('.tour-press')!;
          const box = (press.style.opacity === '1' ? press : document.querySelector('.tour-ring')!).getBoundingClientRect();
          const el = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return !!el && !el.closest('[data-tour-card]') && !el.closest('header');
        });
        expect(hit, `nothing covers the control: ${at}`).toBe(true);
      }
    }
    if ([1, 3, 12, 15, 16, 17].includes(step)) {
      await page.setViewportSize({ width: 390, height: 844 });
      await settled(page);
      await page.waitForTimeout(step === 1 ? 2_600 : 1_200);
      const { violations } = await new AxeBuilder({ page }).include('[data-tour-root]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
    }
  });
}

test('the keyboard reaches the lit control and the card, and nothing else', async ({ page }) => {
  test.setTimeout(120_000);
  const u = await reader('keys');
  await start(page, u);
  await settled(page);
  await page.keyboard.press('Tab');
  const names = new Set<string>();
  for (let i = 0; i < 4; i++) {
    names.add(await page.evaluate(() => document.activeElement?.textContent?.trim() ?? ''));
    await page.keyboard.press('Tab');
  }
  expect([...names].sort()).toEqual(['Finish later', 'Next']);
  await nextButton(page).focus();
  await page.keyboard.press('Enter');
  await expectStep(page, 2);
  await nextButton(page).click();
  await expectStep(page, 3);
  await settled(page);
  const at3 = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press('Tab');
    at3.add(
      await page.evaluate(() => {
        const a = document.activeElement as HTMLElement;
        return a.dataset.list ?? a.textContent?.trim() ?? '';
      }),
    );
  }
  expect([...at3].sort()).toEqual(['Back', 'Finish later', 'all', 'asx200', 'sp500', 'tsx60']);
});
