import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import { RULE_OPTIONS, TAGS } from './lib/axeRules';
import { measure as measureContrast } from './lib/contrastProbe';
import { modeFor, ringFailures, walkFocus } from './lib/focusRing';
import { signInAs } from './lib/session';
import { createThrowawayUser, HAVE_SERVICE_ROLE, type ThrowawayUser } from './lib/throwawayUser';

/**
 * The Watchlist fits, reads and focuses at every size, on a list with one of each kind of
 * row: rare, retired, a new high, never back at its first high, one fall only, long name.
 *
 * ⚠️ A list with stocks in it, because the shared test account's is empty, and an empty
 * page passes every layout check without being looked at (CLAUDE.md 11bd).
 */
const STOCKS = ['ADD.AX', 'NVDA', 'AOF.AX', 'SOLV', 'TMUS', 'MFG.AX', 'CAR-UN.TO', 'TECK-B.TO', 'GOOGL', 'BRK-B'];

test.describe('the watchlist at every size', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'needs service credentials');
  test.describe.configure({ mode: 'parallel', timeout: 150_000 });

  let user: ThrowawayUser;
  test.beforeAll(async () => {
    user = await createThrowawayUser('watch-sizes');
    const { error } = await user.admin
      .from('watchlist_items')
      .insert(STOCKS.map((ticker, i) => ({ user_id: user.id, ticker, position: i + 1 })));
    if (error) throw new Error(error.message);
  });
  test.afterAll(async () => {
    await user?.remove();
  });

  for (const [what, hash] of [['the list', ''], ['a stock', '#NVDA'], ['a new company', '#SOLV'], ['a retired one', '#AOF_AX']] as const) {
    test(`${what} fits, reads and shows focus`, async ({ page, browserName }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await signInAs(page, user.email, user.password);
      await page.goto(`/watchlist${hash}`);
      if (hash) await expect(page.locator('[data-watch-detail]')).toBeVisible();
      else await expect(page.locator('[data-row]')).toHaveCount(STOCKS.length);
      if (hash === '#NVDA' || hash === '#SOLV') await expect(page.locator('[data-size-bars]')).toBeVisible({ timeout: 30_000 });
      for (let w = 320; w <= 1440; w += w < 800 ? 8 : 40) {
        await page.setViewportSize({ width: w, height: 800 });
        const bad = await page.evaluate(() => {
          const out: string[] = [];
          window.scrollTo(400, window.scrollY);
          if (window.scrollX > 0) out.push(`scrolls sideways by ${window.scrollX}`);
          window.scrollTo(0, window.scrollY);
          for (const el of document.querySelectorAll<HTMLElement>('.wl b, .wl small, .wl h3, .wl .wl-num, .wl button, .wl output')) {
            if (!el.checkVisibility() || el.classList.contains('sr-only')) continue;
            if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') out.push(`cut: ${el.textContent}`);
          }
          return out;
        });
        expect(bad, `${hash || 'the list'} at ${w}px`).toEqual([]);
      }
      for (const w of [320, 1280]) {
        await page.setViewportSize({ width: w, height: 900 });
        const { violations } = await new AxeBuilder({ page }).withTags(TAGS).options(RULE_OPTIONS).exclude('nextjs-portal').analyze();
        expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 90)).join(' | ')}`), `${hash} at ${w}px`).toEqual([]);
        const rings = await walkFocus(page, { mode: modeFor(browserName) });
        expect(rings.length).toBeGreaterThan(5);
        expect(ringFailures(rings), `focus, ${hash || 'the list'} at ${w}px`).toEqual([]);
      }
    });
  }

  test('every word is legible', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await signInAs(page, user.email, user.password);
    const { fails } = await measureContrast(page, '/watchlist', 'app', 60);
    // White words on the drawing's own dark labels: the probe reads page backgrounds and
    // cannot see an SVG shape. Those two are 17:1 and 11:1 on `--text-primary` and navy.
    const drawn = (f: { text: string; color: string }) =>
      f.color === 'rgb(255, 255, 255)' && /^[−+]\s?[\d.,]+%$|to get back$|so far$/.test(f.text);
    expect(fails.filter(drawn).length).toBeLessThanOrEqual(2);
    expect(fails.filter((f) => !drawn(f)), JSON.stringify(fails, null, 1)).toEqual([]);
  });
});
