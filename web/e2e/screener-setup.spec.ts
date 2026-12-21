import { expect, test, type Page } from '@playwright/test';

import { buildListCards, defaultListFor } from '../lib/baskets';
import { signIn } from './lib/session';
import { closeCustomise, openCustomise, runButton } from './lib/screener';

/**
 * The Screener's setup (simplify plan, Stage 2 — owner-approved 2026-12-10).
 *
 * ⚠️ Runs on the SHARED E2E account, so nothing here may press Run: a screen would use
 * one of its free screens for every later spec (CLAUDE.md, free-runs pointer). Every
 * assertion is about the setup, which costs nothing.
 */

const count = (page: Page) => page.locator('[data-selected-count]');
const pressed = (page: Page) => page.locator('.run-list-card[aria-pressed="true"]');
const runLabel = async (page: Page) => (await runButton(page).innerText()).replace(/\s+/g, ' ').trim();

test.describe('the Screener setup', () => {
  test.setTimeout(120_000);

  test('a list card REPLACES the selection, Customise ADDS to it', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await signIn(page);
    await page.goto('/run');
    // One list is chosen from the start (the reader's own market), and the button
    // already says how many stocks a tap will screen.
    await expect(pressed(page)).toHaveCount(1, { timeout: 30_000 });
    await expect(runButton(page)).toHaveText(/Run Analysis · \d+/);

    await page.locator('.run-list-card', { hasText: 'ASX 200' }).click();
    await expect(page.locator('.run-list-card', { hasText: 'ASX 200' })).toHaveAttribute('aria-pressed', 'true');
    await expect(pressed(page)).toHaveCount(1);
    const asx = Number((await runLabel(page)).match(/· (\d+)/)![1]);
    expect(asx, 'the ASX 200 is about two hundred stocks').toBeGreaterThan(150);

    // Adding from Customise: the count grows, and no list card claims the selection.
    const panel = await openCustomise(page);
    await panel.locator('button.basket-chip', { hasText: 'Magnificent Seven' }).click();
    await expect(count(page)).toHaveAttribute('data-selected-count', String(asx + 7));
    await expect(pressed(page)).toHaveCount(0);
    await expect(runButton(page)).toHaveText(new RegExp(`Run Analysis · ${asx + 7}`));

    // Clear all: the button says why it is waiting.
    await panel.getByRole('button', { name: 'Clear all' }).click();
    await expect(runButton(page)).toBeDisabled();
    await expect(page.getByText('Pick a list above, or add stocks under Customise.')).toBeVisible();
    await expect(page.getByText(/No stocks selected yet/)).toBeVisible();
  });

  test('the selected list folds after eight, and opens in place', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await signIn(page);
    await page.goto('/run');
    const panel = await openCustomise(page);
    await expect(panel.locator('li.tk-chip')).toHaveCount(8);
    const more = panel.getByRole('button', { name: /^\+\d+ more$/ });
    await expect(more).toHaveAttribute('aria-expanded', 'false');
    await more.click();
    await expect(panel.getByRole('button', { name: 'Show fewer' })).toHaveAttribute('aria-expanded', 'true');
    expect(await panel.locator('li.tk-chip').count()).toBeGreaterThan(8);
  });

  test('editing a number makes the horizon Custom; a preset puts it back', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 });
    await signIn(page);
    await page.goto('/run');
    const panel = await openCustomise(page);
    await panel.getByRole('spinbutton', { name: 'Pullback Threshold %' }).fill('-6');
    await closeCustomise(page);
    await expect(page.locator('[data-custom-horizon]')).toContainText('Custom · -6 / +5 / 252');
    await expect(page.locator('.preset-btn:not(.run-list-card)[aria-pressed="true"]')).toHaveCount(0);

    // An out-of-range number: the page says where to look, and Run waits.
    const again = await openCustomise(page);
    await again.getByRole('spinbutton', { name: 'Pullback Threshold %' }).fill('-99');
    await expect(again.getByText(/^(Min|Max) -?\d+(\.\d+)?\.$/)).toBeVisible();
    await closeCustomise(page);
    await expect(runButton(page)).toBeDisabled();
    await page.getByRole('button', { name: /A custom value needs fixing/ }).click();
    await expect(page.locator('[data-dialog-sheet]')).toBeVisible();
    await closeCustomise(page);

    await page.getByRole('button', { name: /Medium-Term/ }).click();
    await expect(page.locator('[data-custom-horizon]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Medium-Term/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(runButton(page)).toBeEnabled();
  });

  // Owner, 2026-12-21: the reader's own market first, and the S&P 500 for everyone else.
  test('the list cards start with the reader’s own market', () => {
    const order = (country: string | null) => buildListCards({} as never, defaultListFor(country)).map((b) => b.id);
    expect(order('AU')).toEqual(['asx200', 'sp500', 'tsx60', 'all']);
    expect(order('ca')).toEqual(['tsx60', 'sp500', 'asx200', 'all']);
    for (const c of ['PH', 'US', 'IN', 'GB', null]) expect(order(c)).toEqual(['sp500', 'asx200', 'tsx60', 'all']);
  });

  test('a search with no match says so', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await signIn(page);
    await page.goto('/run');
    const panel = await openCustomise(page);
    const box = panel.getByRole('combobox', { name: /search by ticker/i });
    await box.fill('ZZZZQX');
    await expect(panel.getByText('No matching stock.')).toBeVisible({ timeout: 15_000 });
    await box.fill('');
    await expect(panel.getByText('No matching stock.')).toHaveCount(0);
  });

  test('Customise is a sheet on a phone, a pop-up on a tablet, a card on a desktop', async ({ page }) => {
    await signIn(page);
    for (const [width, height, form] of [
      [375, 740, 'sheet'],
      [800, 900, 'popup'],
      [1280, 900, 'card'],
    ] as const) {
      await page.setViewportSize({ width, height });
      await page.goto('/run');
      await openCustomise(page);
      if (form === 'card') {
        await expect(page.locator('#run-customise')).toBeVisible();
        await expect(page.getByRole('dialog')).toHaveCount(0);
        // The drop area is offered where a mouse can drag a file onto it.
        await expect(page.locator('.upload-zone')).toBeVisible();
        // The toggle and the card swap places, so focus follows rather than falling to
        // the top of the document.
        const hide = page.locator('#run-customise').getByRole('button', { name: 'Hide' });
        await expect(hide).toBeFocused();
        await hide.click();
        await expect(page.locator('#run-customise')).toHaveCount(0);
        await expect(page.locator('[data-customise-toggle]')).toBeFocused();
      } else {
        const sheet = page.locator('[data-dialog-sheet]');
        await expect(sheet).toBeVisible();
        await expect(sheet.getByRole('button', { name: 'Choose a .csv file' })).toBeVisible();
        const box = await sheet.boundingBox();
        if (form === 'sheet') expect(Math.round(box!.y + box!.height), 'the sheet sits on the bottom edge').toBe(height);
        else expect(box!.y, 'the pop-up is centred, not on the bottom edge').toBeGreaterThan(20);
        await closeCustomise(page);
        // Focus goes back to the toggle that opened it.
        await expect(page.locator('[data-customise-toggle]')).toBeFocused();
      }
    }
  });

  test('on a phone the Run button is pinned above the tabs; held sideways it is not', async ({ page }) => {
    await signIn(page);
    await page.setViewportSize({ width: 375, height: 740 });
    await page.goto('/run');
    const dock = page.locator('[data-run-dock]');
    await expect(runButton(page)).toBeVisible({ timeout: 30_000 });
    expect(await dock.evaluate((el) => getComputedStyle(el).position)).toBe('fixed');
    const tabs = await page.locator('[data-tab-bar]').boundingBox();
    const docked = await dock.boundingBox();
    // Within a pixel: the tab bar's 1px top rule may sit under the dock's last pixel.
    expect(Math.abs(docked!.y + docked!.height - tabs!.y), 'the dock sits on the tab bar').toBeLessThanOrEqual(1.5);
    // The page reserves the dock's height, so the last card scrolls clear of it.
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const toggle = await page.locator('[data-customise-toggle]').boundingBox();
    expect(toggle!.y + toggle!.height, 'Customise is not hidden behind the dock').toBeLessThanOrEqual(docked!.y);

    // Held sideways the screen is ~360px tall: a pinned button would leave the page a
    // strip, so it sits in the page instead.
    await page.setViewportSize({ width: 740, height: 360 });
    await expect.poll(() => dock.evaluate((el) => getComputedStyle(el).position)).toBe('static');
    // Polled: the page gives the space back a moment after the dock lets go (flaky on CI, 21 Dec).
    await expect
      .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--run-dock-h').trim()))
      .toBe('0px');
  });
});

test('Customise fits every width from 320 to 1280, open', async ({ page }) => {
  // The page sweep (app-responsive.spec.ts) measures the Screener with Customise CLOSED;
  // this measures it open, through all three of its forms. 8px steps, because a defect
  // at a breakpoint lives at the one width nobody picks (11i-b).
  test.setTimeout(300_000);
  await signIn(page);
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto('/run');
  const panel = await openCustomise(page);
  // The longest content it can hold: the selected list opened.
  await panel.getByRole('button', { name: /^\+\d+ more$/ }).click();
  const bad: string[] = [];
  for (let w = 320; w <= 1280; w += 8) {
    await page.setViewportSize({ width: w, height: w < 768 ? 740 : 900 });
    await page.waitForTimeout(80);
    const m = await page.evaluate(() => {
      const box = document.querySelector('[data-dialog-sheet]') ?? document.querySelector('#run-customise');
      if (!box) return { missing: true, page: 0, inside: 0 };
      // Every descendant must stay inside the panel's own left/right edges.
      const r = box.getBoundingClientRect();
      let inside = 0;
      for (const el of box.querySelectorAll('*')) {
        const b = el.getBoundingClientRect();
        if (b.width === 0 || getComputedStyle(el).display === 'none') continue;
        if (el.closest('.sr-only')) continue;
        inside = Math.max(inside, b.right - r.right, r.left - b.left);
      }
      return {
        missing: false,
        page: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        inside,
      };
    });
    if (m.missing || m.page > 0 || m.inside > 0.5) bad.push(`${w}px: ${JSON.stringify(m)}`);
  }
  expect(bad, 'Customise spills out of its own box, or the page scrolls sideways').toEqual([]);
});
