import { expect, test, type Cookie, type Page } from '@playwright/test';

import { signInAs } from './lib/session';
import { createThrowawayUser, HAVE_SERVICE_ROLE, type ThrowawayUser } from './lib/throwawayUser';
import { WATCHLIST_LIMIT } from '../lib/watchlist/types';

/**
 * The Watchlist as a reader uses it: adding, opening, moving, removing, undoing, coming
 * back. What the figures say is checked in `watchlist-moves.spec.ts`, and how the page fits,
 * reads and focuses in `watchlist-layout.spec.ts`.
 *
 * ⚠️ One throwaway account per file, and never a real request for a new stock.
 */
const PHONE = { width: 390, height: 844 };
const LAPTOP = { width: 1366, height: 900 };
const STOCKS = ['WBC.AX', 'NVDA', 'PYPL', 'AAPL', 'KO', 'SHOP.TO'];

const row = (page: Page, t: string) => page.locator(`[data-row="${t}"]`);
const link = (page: Page, t: string) => row(page, t).locator('a');
const order = (page: Page) => page.locator('[data-row]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset['row']));

test.describe('the watchlist', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'needs service credentials');
  test.describe.configure({ mode: 'serial', timeout: 150_000 });

  let user: ThrowawayUser;
  let session: Cookie[] | null = null;
  test.beforeAll(async () => {
    user = await createThrowawayUser('watchlist');
  });
  test.afterAll(async () => {
    await user?.remove();
  });

  const setList = async (tickers: readonly string[]) => {
    await user.admin.from('watchlist_items').delete().eq('user_id', user.id);
    if (tickers.length === 0) return;
    const { error } = await user.admin
      .from('watchlist_items')
      .insert(tickers.map((ticker, i) => ({ user_id: user.id, ticker, position: i + 1 })));
    if (error) throw new Error(error.message);
  };
  const stored = async () => {
    const { data } = await user.admin.from('watchlist_items').select('ticker').eq('user_id', user.id).order('position');
    return (data ?? []).map((r) => r.ticker as string);
  };
  /** Signed in, on the page, and React has taken it over. */
  const visit = async (page: Page, size = LAPTOP, hash = '') => {
    await page.setViewportSize(size);
    // One sign-in for the file: fifteen in a row through the form is slow, and one stalled.
    if (session) await page.context().addCookies(session);
    else {
      await signInAs(page, user.email, user.password);
      session = await page.context().cookies();
    }
    await page.goto(`/watchlist${hash}`);
    await expect(page.locator('#header-back-slot')).toBeAttached();
    await page.waitForFunction(() => {
      const el = document.querySelector('[data-watchlist] input');
      return !!el && Object.keys(el).some((k) => k.startsWith('__reactProps'));
    });
  };

  test('an empty list offers a way to start, and adding fills it', async ({ page }) => {
    await setList([]);
    await visit(page, PHONE);
    await expect(page.locator('[data-watch-empty]')).toBeVisible();
    await page.getByRole('button', { name: 'NVIDIA' }).click();
    await expect(row(page, 'NVDA')).toBeVisible({ timeout: 30_000 });
    await expect(link(page, 'NVDA')).toContainText(/−\d+\.\d%/);

    // By name, typed the way people type it, with the exact ticker first.
    const box = page.getByRole('searchbox', { name: 'Add a stock' });
    await box.fill('westpac');
    await page.getByRole('button', { name: 'Add WBC' }).click();
    await expect(page.locator('[data-watch-results]').getByText('Added')).toBeVisible({ timeout: 30_000 });
    await box.fill('ko');
    await expect(page.locator('.wl-pick').first()).toContainText('Coca-Cola');
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(row(page, 'WBC.AX')).toBeVisible();
    expect(await stored()).toEqual(['NVDA', 'WBC.AX']);
    await page.reload();
    await expect(page.locator('[data-row]')).toHaveCount(2);
  });

  test('a stock we do not have can be asked for, and a wrong name says so', async ({ page }) => {
    await setList(['AAPL']);
    let asked = '';
    await page.route('**/api/request-ticker', async (r) => {
      if (r.request().method() !== 'POST') return r.continue();
      asked = r.request().postData() ?? '';
      await r.fulfill({ json: { ok: true } });
    });
    await visit(page);
    const box = page.getByRole('searchbox', { name: 'Add a stock' });
    await box.fill('Austral Gold');
    await page.getByRole('button', { name: /^Request it/ }).first().click({ timeout: 30_000 });
    await expect(page.locator('.wl-results').getByText('Requested', { exact: true })).toBeVisible();
    expect(asked).toContain('AGD.AX');
    await box.fill('zzqxv');
    await expect(page.getByText('No stock found for “zzqxv”')).toBeVisible({ timeout: 30_000 });
    await box.press('Escape');
    await expect(row(page, 'AAPL')).toBeVisible();
  });

  test('on a phone a stock is its own screen, and Back returns to the same place', async ({ page }) => {
    await setList([...STOCKS, 'MSFT', 'TSLA', 'CBA.AX', 'BHP.AX', 'AMZN', 'META']);
    await visit(page, PHONE);
    await link(page, 'AAPL').scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, 600));
    const at = await page.evaluate(() => window.scrollY);
    expect(at, 'the control: the list really was scrolled').toBeGreaterThan(300);
    const target = (await page.locator('[data-row]').evaluateAll((els) =>
      els.find((e) => e.getBoundingClientRect().top > 200)!.getAttribute('data-row'),
    ))!;
    await link(page, target).click();
    await expect(page.locator(`[data-watch-detail="${target}"]`)).toBeVisible();
    await expect(page.locator('[data-size-bars]')).toBeVisible({ timeout: 30_000 });
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(page.locator('.wl-main')).toBeHidden();
    expect(new URL(page.url()).hash).toBe(`#${target.replace('.', '_')}`);

    await page.goBack();
    await expect(page.locator('.wl-main')).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(at);
    expect(new URL(page.url()).pathname, 'Back left the page instead of closing the stock').toBe('/watchlist');

    await link(page, target).click();
    await page.locator('[data-watch-back]').click();
    await expect(page.locator('.wl-main')).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
  });

  test('a link straight to a stock opens it; one not on the list is ignored', async ({ page }) => {
    await setList(STOCKS);
    await visit(page, PHONE, '#WBC_AX');
    await expect(page.locator('[data-watch-detail="WBC.AX"]')).toBeVisible();
    await page.locator('[data-watch-back]').click();
    await expect(page.locator('.wl-main')).toBeVisible();
    await page.goto('/watchlist#TSLA');
    await expect(page.locator('.wl-main')).toBeVisible();
  });

  test('the setting changes the answer, and the drawing follows the reader', async ({ page }) => {
    await setList(['NVDA']);
    await visit(page, PHONE, '#NVDA');
    const size = page.locator('[data-watch-size]');
    const answer = page.locator('[data-watch-answer]');
    await expect(answer).toContainText(/\d+ past falls of/, { timeout: 30_000 });
    const [today, before] = [await size.textContent(), await answer.textContent()];
    await page.getByRole('button', { name: 'Smaller' }).click();
    await expect(size).not.toHaveText(today!);
    await expect(answer).not.toHaveText(before!);
    await page.getByRole('button', { name: /^Back to/ }).click();
    await expect(size).toHaveText(today!);

    const title = page.locator('.wl-one-head h3');
    const first = await title.textContent();
    await page.getByRole('button', { name: 'Earlier fall' }).click();
    await expect(title).not.toHaveText(first!);
    // The last bar is today's own fall.
    const bars = page.locator('[data-size-bars]');
    const box = (await bars.boundingBox())!;
    await bars.click({ position: { x: box.width - 58 - 10, y: 40 } });
    await expect(page.locator('.wl-one-head p')).toContainText('so far');
    await expect(page.getByRole('button', { name: 'Later fall' })).toBeDisabled();

    await page.locator('.wl-narrow-switch').getByRole('button', { name: 'Rises' }).click();
    await expect(answer).toContainText('past rises of');
  });

  test('Falls or Rises, and the order, are remembered', async ({ page }) => {
    await setList(STOCKS);
    await visit(page);
    const rare = await order(page);
    expect([...rare].sort(), 'the same six stocks').toEqual([...STOCKS].sort());
    expect(rare, 'the control: rarest first is not simply the saved order').not.toEqual(STOCKS);
    const shares = await page.locator('.wl-open .wl-big:nth-child(4)').allTextContents();
    const n = shares.map((s) => (s.startsWith('<') ? 0 : parseInt(s)));
    expect([...n].sort((a, b) => a - b)).toEqual(n);

    await page.getByLabel('Sort').selectOption('mine');
    expect(await order(page)).toEqual(STOCKS);
    await page.locator('.wl-bar').getByRole('button', { name: 'Rises' }).click();
    await page.reload();
    await expect(page.locator('.wl-head')).toContainText('Up from low');
    expect(await order(page)).toEqual(STOCKS);
  });

  test('a mouse drags a stock to a new place, and × removes one; both can be undone', async ({ page }) => {
    await setList(STOCKS);
    await visit(page);
    await expect(page.locator('[data-size-bars]')).toBeVisible({ timeout: 30_000 });
    const shown = await order(page);
    // A search takes the list away and draws a new one. Moving must still work on that one.
    const box = page.getByRole('searchbox', { name: 'Add a stock' });
    await box.fill('ko');
    await expect(row(page, 'KO')).toHaveCount(0);
    await box.press('Escape');
    await expect(page.locator('[data-row]')).toHaveCount(STOCKS.length);
    const [a, c] = [(await row(page, shown[0]!).boundingBox())!, (await row(page, shown[2]!).boundingBox())!];
    await page.mouse.move(a.x + 120, a.y + 30);
    await page.mouse.down();
    await page.mouse.move(a.x + 122, a.y + 60, { steps: 3 });
    await page.mouse.move(c.x + 122, c.y + 36, { steps: 8 });
    await page.mouse.up();
    const moved = [shown[1], shown[2], shown[0], ...shown.slice(3)];
    expect(await order(page)).toEqual(moved);
    await expect(page.getByLabel('Sort')).toHaveValue('mine');
    await expect.poll(stored).toEqual(moved);
    // A drag must not also open the stock it moved.
    expect(new URL(page.url()).hash).toBe('');
    await page.locator('[data-watch-toast]').getByRole('button', { name: 'Undo' }).click();
    expect(await order(page)).toEqual(shown);
    await expect.poll(stored, 'the reader’s own order came back too').toEqual(STOCKS);

    await row(page, 'NVDA').hover();
    await row(page, 'NVDA').getByRole('button', { name: 'Remove NVDA' }).click();
    await expect(row(page, 'NVDA')).toHaveCount(0);
    await expect.poll(stored).toEqual(STOCKS.filter((t) => t !== 'NVDA'));
    await page.locator('[data-watch-toast]').getByRole('button', { name: 'Undo' }).click();
    await expect(row(page, 'NVDA')).toBeVisible();
    await expect.poll(stored, 'back in its old place').toEqual(STOCKS);
  });

  test('the keyboard can do everything a mouse can', async ({ page }) => {
    await setList(STOCKS);
    await visit(page);
    await page.getByLabel('Sort').selectOption('mine');
    await link(page, 'WBC.AX').focus();
    await page.keyboard.press('Alt+ArrowDown');
    await expect.poll(stored).toEqual(['NVDA', 'WBC.AX', 'PYPL', 'AAPL', 'KO', 'SHOP.TO']);
    await expect(link(page, 'WBC.AX')).toBeFocused();
    await expect(page.getByText('Alt + ↑ or ↓ moves it. Delete removes it.')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-watch-detail="WBC.AX"]')).toBeVisible();
    await page.keyboard.press('Delete');
    await expect.poll(stored).toEqual(['NVDA', 'PYPL', 'AAPL', 'KO', 'SHOP.TO']);
    await expect(link(page, 'PYPL')).toBeFocused();
  });

  test('a finger holds a stock to move it and swipes it left to remove it', async ({ browser, browserName }) => {
    test.skip(browserName !== 'chromium', 'real touches are sent through Chrome’s own protocol');
    await setList(STOCKS);
    const ctx = await browser.newContext({ viewport: PHONE, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    try {
      await visit(page, PHONE);
      await page.getByLabel('Sort').selectOption('mine');
      const cdp = await ctx.newCDPSession(page);
      const touch = (type: string, x?: number, y?: number) =>
        cdp.send('Input.dispatchTouchEvent', { type: type as 'touchStart', touchPoints: x === undefined ? [] : [{ x, y: y! }] });
      const slide = async (x0: number, y0: number, x1: number, y1: number, hold: number) => {
        await touch('touchStart', x0, y0);
        await page.waitForTimeout(hold);
        for (let i = 1; i <= 10; i++) {
          await touch('touchMove', x0 + ((x1 - x0) * i) / 10, y0 + ((y1 - y0) * i) / 10);
          await page.waitForTimeout(16);
        }
        await touch('touchEnd');
      };

      // A normal flick still scrolls the page and moves nothing.
      const b = (await row(page, 'AAPL').boundingBox())!;
      await slide(180, b.y + 30, 180, b.y - 200, 0);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(60);
      expect(await order(page)).toEqual(STOCKS);
      await page.evaluate(() => window.scrollTo(0, 0));

      const [one, three] = [(await row(page, 'WBC.AX').boundingBox())!, (await row(page, 'PYPL').boundingBox())!];
      await slide(180, one.y + 40, 180, three.y + three.height - 6, 480);
      await expect.poll(stored).toEqual(['NVDA', 'PYPL', 'WBC.AX', 'AAPL', 'KO', 'SHOP.TO']);
      expect(await page.evaluate(() => window.scrollY), 'the page scrolled under a lifted row').toBe(0);
      await expect(page.locator('.wl-main'), 'moving a stock also opened it').toBeVisible();

      const k = (await row(page, 'PYPL').boundingBox())!;
      await slide(300, k.y + 40, 150, k.y + 44, 0);
      const gone = row(page, 'PYPL').getByRole('button', { name: 'Remove', exact: true });
      await expect(gone).toBeVisible();
      expect(await stored(), 'a swipe only offers to remove').toContain('PYPL');
      await gone.tap();
      await expect(row(page, 'PYPL')).toHaveCount(0);
      await expect.poll(stored).not.toContain('PYPL');
    } finally {
      await ctx.close();
    }
  });

  test('pushing a stock left uncovers Remove, with a mouse too', async ({ page }) => {
    await setList(STOCKS);
    await visit(page, PHONE);
    const box = (await link(page, 'KO').boundingBox())!;
    const push = async (by: number) => {
      await page.mouse.move(box.x + 250, box.y + 30);
      await page.mouse.down();
      await page.mouse.move(box.x + 250 + by / 2, box.y + 32, { steps: 4 });
      await page.mouse.move(box.x + 250 + by, box.y + 32, { steps: 4 });
      await page.mouse.up();
    };
    await push(-30); // a small push springs back
    await expect(row(page, 'KO')).not.toHaveAttribute('data-swiped');
    await push(-130);
    await expect(row(page, 'KO')).toHaveAttribute('data-swiped');
    expect(await row(page, 'KO').evaluate((e) => getComputedStyle(e).overflowX), 'the row stays inside its card').toBe('clip');
    await expect(page, 'a push is not a press').toHaveURL(/\/watchlist$/);
    await row(page, 'KO').getByText('Remove', { exact: true }).click();
    await expect(row(page, 'KO')).toHaveCount(0);
    await expect.poll(stored).toEqual(STOCKS.filter((t) => t !== 'KO'));
    await page.getByRole('button', { name: 'Undo' }).click();
    await expect(row(page, 'KO')).toBeVisible();
    await expect.poll(stored).toEqual(STOCKS);
  });

  test('a change that cannot be saved goes back, and says so', async ({ page }) => {
    await setList(STOCKS);
    await visit(page);
    await page.route('**/api/watchlist', (r) => r.abort());
    await row(page, 'KO').hover();
    await row(page, 'KO').getByRole('button', { name: 'Remove KO' }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'couldn’t save' })).toBeVisible();
    await expect(row(page, 'KO')).toBeVisible();
    await expect(page.locator('[data-watch-toast]'), 'it still says the stock was removed').not.toContainText('removed');
    const before = await order(page);
    await link(page, before[1]!).focus();
    await page.keyboard.press('Alt+ArrowUp');
    await expect(page.getByLabel('Sort')).toHaveValue('rare');
    expect(await order(page)).toEqual(before);
    expect(await stored()).toEqual(STOCKS);
  });

  test('past falls that cannot be read offer another try', async ({ page }) => {
    await setList(['KO']);
    let broken = true;
    await page.route('**/api/watchlist/detail**', (r) => (broken ? r.fulfill({ status: 503, json: {} }) : r.continue()));
    await visit(page);
    const again = page.getByRole('button', { name: 'Try again' });
    await expect(again).toBeVisible({ timeout: 30_000 });
    broken = false;
    await again.click();
    await expect(page.locator('[data-size-bars]')).toBeVisible({ timeout: 30_000 });
  });

  test('a stock not measured since its prices changed fills itself in', async ({ page }) => {
    await setList(['KO', 'AAPL']);
    // A kept measurement, not data: anyone's next visit works it out again.
    await user.admin.from('watch_stats').delete().eq('ticker', 'KO');
    await visit(page);
    await expect(row(page, 'AAPL')).toContainText('of days');
    await expect(row(page, 'KO')).toContainText('of days', { timeout: 30_000 });
    const { data } = await user.admin.from('watch_stats').select('version').eq('ticker', 'KO');
    expect(data, 'kept for the next reader').toHaveLength(1);
  });

  test('a change survives a visit to another page', async ({ page }) => {
    await setList(STOCKS);
    await visit(page);
    await row(page, 'KO').hover();
    await row(page, 'KO').getByRole('button', { name: 'Remove KO' }).click();
    const rail = page.locator('[data-shell-rail]');
    await rail.getByRole('link', { name: 'Account' }).click();
    await expect(page).toHaveURL(/\/account$/, { timeout: 45_000 });
    await rail.getByRole('link', { name: 'Watchlist' }).click();
    await expect(page.locator('[data-row]')).toHaveCount(5, { timeout: 45_000 });
    await expect(row(page, 'KO')).toHaveCount(0);
  });

  test('a list longer than fifty works, and the database can still hold a limit', async ({ page }) => {
    // No limit (owner, 2027-01-02). The one-line way back stays tested: the database refuses past p_limit.
    expect(WATCHLIST_LIMIT).toBeNull();
    const { data } = await user.admin.from('stocks').select('ticker').eq('market', 'us').eq('is_active', true).order('ticker').limit(60);
    const sixty = data!.map((r) => r.ticker as string);
    await setList(sixty);
    const over = await user.admin.rpc('watchlist_add', { p_user: user.id, p_ticker: 'WBC.AX', p_limit: 60 });
    expect(over.data).toBe('full');
    await visit(page);
    await expect(page.locator('[data-row]')).toHaveCount(60);
    await page.getByRole('searchbox', { name: 'Add a stock' }).fill('WBC');
    await page.getByRole('button', { name: 'Add WBC' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('[data-row]')).toHaveCount(61);
    await expect.poll(async () => (await stored()).length, { timeout: 20_000 }).toBe(61);
    // Beside a long list, the open stock stays on screen.
    await page.evaluate(() => window.scrollTo(0, 3000));
    await expect(page.locator('.wl-detail-head')).toBeInViewport();
  });

  test('a stock is on the list the moment Add is pressed, before the server answers', async ({ page }) => {
    await setList([]);
    await visit(page, PHONE);
    let release = () => {};
    const held = new Promise<void>((r) => (release = r));
    await page.route('**/api/watchlist', async (r) => {
      await held;
      await r.continue();
    });
    await page.getByRole('button', { name: 'Apple' }).click();
    await expect(row(page, 'AAPL')).toContainText('Getting its prices', { timeout: 1_000 });
    const box = page.getByRole('searchbox', { name: 'Add a stock' });
    await box.fill('coca');
    await page.getByRole('button', { name: 'Add KO' }).click();
    await expect(page.locator('.wl-pick', { hasText: 'KO' }).first()).toContainText('Added', { timeout: 1_000 });
    await page.getByRole('button', { name: 'Done' }).click();
    // Taken off again before its save has finished: it must not come back.
    await link(page, 'AAPL').focus();
    await page.keyboard.press('Delete');
    await expect(row(page, 'AAPL')).toHaveCount(0);
    release();
    await expect(row(page, 'KO')).toContainText('of days', { timeout: 30_000 });
    await expect.poll(stored, { timeout: 20_000 }).toEqual(['KO']);
    await expect(page.locator('[data-row]')).toHaveCount(1);
  });

  test('an add that fails says so and leaves the others alone', async ({ page }) => {
    await setList(['KO']);
    await visit(page);
    await page.route('**/api/watchlist', (r) =>
      r.request().postData()?.includes('PYPL') ? r.fulfill({ status: 503, json: {} }) : r.continue(),
    );
    const box = page.getByRole('searchbox', { name: 'Add a stock' });
    await box.fill('PYPL');
    await page.getByRole('button', { name: 'Add PYPL' }).click();
    await box.fill('NVDA');
    await page.getByRole('button', { name: 'Add NVDA' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.locator('[data-watch-toast]')).toContainText('couldn’t save', { timeout: 20_000 });
    await expect(row(page, 'NVDA')).toContainText('of days', { timeout: 30_000 });
    await expect(row(page, 'PYPL')).toHaveCount(0);
    await page.getByRole('button', { name: 'OK' }).click();
    await expect(page.locator('[data-watch-toast]')).toHaveCount(0);
    expect(await stored()).toEqual(['KO', 'NVDA']);
  });

  for (const [name, size] of [['a phone', PHONE], ['a laptop', LAPTOP]] as const) {
    test(`on ${name}, a stock page opened from here comes back here, to the same stock`, async ({ page }) => {
      await setList(STOCKS);
      await visit(page, size);
      const back = page.locator('[data-header-back]');
      const fullPage = async () => {
        await page.getByRole('link', { name: 'Full stock page' }).click();
        await expect(page).toHaveURL(/\/stocks\/us\/KO$/, { timeout: 60_000 });
      };
      await link(page, 'KO').click();
      await fullPage();
      await expect(back).toContainText('Watchlist');
      await page.reload(); // the way back survives a refresh
      await expect(back).toContainText('Watchlist', { timeout: 60_000 });
      await back.click();
      await expect(page).toHaveURL(/\/watchlist#KO$/, { timeout: 45_000 });
      await expect(page.locator('[data-watch-detail="KO"]')).toBeVisible();
      if (size === PHONE) {
        // One press to the list, and no second copy of it behind.
        await page.locator('[data-watch-back]').click();
        await expect(row(page, 'KO')).toBeVisible();
        await expect(page).toHaveURL(/\/watchlist$/);
        await link(page, 'KO').click();
        await page.locator('[data-tab-bar]').getByRole('link', { name: 'Watchlist' }).click();
        await expect(row(page, 'KO'), 'the Watchlist tab closes the open stock').toBeVisible();
        await expect(page).toHaveURL(/\/watchlist$/);
        await link(page, 'KO').click();
      }
      // The same stock from Stocks goes back to Stocks, and Back to the first visit still says Watchlist.
      await fullPage();
      const nav = page.locator(size === PHONE ? '[data-tab-bar]' : '[data-shell-rail]');
      await nav.getByRole('link', { name: 'Stocks' }).click();
      await page.getByRole('searchbox').first().fill('coca-cola');
      await page.locator('a[href^="/stocks/us/KO"]').first().click();
      await expect(page).toHaveURL(/\/stocks\/us\/KO$/, { timeout: 60_000 });
      await expect(back).toContainText('Stocks');
      await page.goBack();
      await expect(page).toHaveURL(/\/stocks(\?|$)/, { timeout: 45_000 });
      await page.goBack();
      await expect(page).toHaveURL(/\/stocks\/us\/KO$/, { timeout: 45_000 });
      await expect(back).toContainText('Watchlist');
    });
  }

  test('the endpoints answer only the reader whose list it is', async ({ page, request }) => {
    await setList(['KO']);
    await visit(page);
    const ask = (t: string) => page.request.get(`/api/watchlist/detail?ticker=${t}`);
    const mine = await ask('KO');
    expect(mine.status()).toBe(200);
    expect(mine.headers()['cache-control']).toBe('private, no-store');
    expect((await ask('NVDA')).status(), 'a stock not on the list').toBe(404);
    expect((await ask('../x')).status()).toBe(400);
    for (const body of [{ op: 'add', ticker: 'ZZZZQ' }, { op: 'add', ticker: '^GSPC' }]) {
      const res = await page.request.post('/api/watchlist', { data: body });
      expect(res.status() === 400 || ((await res.json()) as { result: string }).result === 'unknown').toBe(true);
    }
    expect((await page.request.post('/api/watchlist', { data: { op: 'order', tickers: 'KO' } })).status()).toBe(400);
    expect(await stored()).toEqual(['KO']);
    const out = await request.get('/api/watchlist/detail?ticker=KO', { maxRedirects: 0 });
    expect(out.status(), 'signed out').toBeGreaterThanOrEqual(300);
  });
});
