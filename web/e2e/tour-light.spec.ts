import { expect, test, type Page } from '@playwright/test';

import { createThrowawayUser, HAVE_SERVICE_ROLE, type ThrowawayUser } from './lib/throwawayUser';
import { signInAs } from './lib/session';
import { act, settled, stubScreens } from './lib/tour';

/**
 * THE LIGHT IS NEVER BEHIND A BAR ON ITS WAY, at any move of the tour, either way, at any
 * size (owner, 2026-12-23: "every time I am finding a new one").
 *
 * The header, the phone's tab bar, the Results toolbar and the stock page's tabs are drawn
 * over the light, so that something scrolled under them does not shine through. Four times a
 * MOVING light went behind one instead (steps 6 to 7, 7 to 8, 9 to 10), each found by the
 * owner's eye, because every other test looks at the tour only once it has stopped. This one
 * reads every frame of every move.
 *
 * Only a light that starts clear of a bar and lands clear of it counts: a list taller than the
 * screen does rest under the tab bar, and may slide under it.
 */
test.describe.configure({ mode: 'parallel' });
test.skip(!HAVE_SERVICE_ROLE, 'needs the service role to make an account');

type Seen = { bar: string; frames: number; worst: number };
type Move = { frames: number; moving: number; behind: Seen[]; off: number; past: number };

/** Read every frame from now on; `readMove` returns what was seen since the last call. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    type R = { l: number; t: number; r: number; b: number };
    type F = { ring: R; bars: Record<string, { box: R; over: boolean }>; moving: boolean; off: boolean; sy: number; at: string };
    const w = window as unknown as { __light: F[] };
    w.__light = [];
    let was = '';
    const rect = (el: Element): R => {
      const b = el.getBoundingClientRect();
      return { l: b.left, t: b.top, r: b.right, b: b.bottom };
    };
    const look = () => {
      requestAnimationFrame(look);
      const root = document.querySelector<HTMLElement>('[data-tour-root]');
      const ring = document.querySelector<HTMLElement>('.tour-ring');
      const card = document.querySelector<HTMLElement>('[data-tour-card]');
      if (!root || !ring || !card || root.dataset.kind !== 'coach') return;
      if (Number(getComputedStyle(ring).opacity) < 0.15) return;
      const box = rect(ring);
      const now = [box.l, box.t, box.r, box.b].map(Math.round).join();
      const bars: F['bars'] = {};
      for (const [name, sel] of Object.entries({
        header: "header[role='banner']",
        'tab bar': '[data-tab-bar]',
        'Results toolbar': '.results-toolbar',
        'stock tabs': '.stock-tabs',
      })) {
        const el = document.querySelector<HTMLElement>(sel);
        if (!el || el.getClientRects().length === 0) continue;
        bars[name] = { box: rect(el), over: Number(getComputedStyle(el).zIndex) > Number(getComputedStyle(ring).zIndex) };
      }
      const c = rect(card);
      const seen = Number(getComputedStyle(card).opacity) > 0.15;
      w.__light.push({ ring: box, bars, moving: now !== was, off: seen && (c.l < -1 || c.r > document.documentElement.clientWidth + 1), sy: window.scrollY, at: location.pathname });
      was = now;
    };
    requestAnimationFrame(look);
  });
}

/** `fromWindow`: the light opens as the whole screen there, which is not resting under a bar. */
const readMove = (page: Page, fromWindow = false): Promise<Move> =>
  page.evaluate((fromWindow) => {
    type R = { l: number; t: number; r: number; b: number };
    type F = { ring: R; bars: Record<string, { box: R; over: boolean }>; moving: boolean; off: boolean; sy: number; at: string };
    const w = window as unknown as { __light: F[] };
    const film = w.__light;
    w.__light = [];
    const under = (f: F, bar: string) => {
      const b = f.bars[bar]?.box;
      if (!b || Math.min(f.ring.r, b.r) - Math.max(f.ring.l, b.l) <= 0) return 0;
      return Math.max(0, Math.min(f.ring.b, b.b) - Math.max(f.ring.t, b.t));
    };
    const first = film[0];
    const last = film[film.length - 1];
    const behind = Object.keys(last?.bars ?? {}).flatMap((bar) => {
      // The ring's own margin may touch a bar; more than that at either end means it rests there.
      if (!first || !last || (!fromWindow && under(first, bar) > 8) || under(last, bar) > 8) return [];
      const hidden = film.filter((f) => f.moving && f.bars[bar]?.over && under(f, bar) > 8);
      // One frame is this test's own press, which may nudge a half-shown row into view.
      return hidden.length > 1 ? [{ bar, frames: hidden.length, worst: Math.round(Math.max(...hidden.map((f) => under(f, bar)))) }] : [];
    });
    // How far the page went PAST where it ends up, or back the wrong way (step 9 on a phone
    // held sideways scrolled 106px past the first stock and returned).
    const here = film.filter((f) => f.at === last?.at);
    const [lo, hi] = [Math.min(here[0]?.sy ?? 0, last?.sy ?? 0), Math.max(here[0]?.sy ?? 0, last?.sy ?? 0)];
    const past = Math.round(here.reduce((n, f) => Math.max(n, lo - f.sy, f.sy - hi), 0));
    return { past, frames: film.length, moving: film.filter((f) => f.moving).length, behind, off: film.filter((f) => f.off).length };
  }, fromWindow);

const step = async (page: Page) => Number(await page.locator('[data-tour-root]').getAttribute('data-step'));

const SIZES: Array<[number, number]> = [
  [320, 568], [360, 740], [390, 844], [844, 390], [768, 1024], [1024, 768], [1280, 600], [1366, 657], [1536, 647], [1536, 730], [1920, 1080],
];

for (const [width, height] of SIZES) {
  for (const way of ['forward', 'back'] as const) {
    test(`${width}x${height}, ${way}: the light is never behind a bar, and the page never overshoots`, async ({ page }) => {
      test.setTimeout(240_000);
      page.setDefaultTimeout(30_000);
      const at = way === 'forward' ? 2 : 15;
      let u: ThrowawayUser | null = null;
      try {
        u = await createThrowawayUser(`light${width}`, {
          country: 'US',
          tour_progress: { status: 'active', step: at, market: 'asx200', run: 'example', stock: at >= 10 ? 'au/CBA' : undefined, scored: 195, good: 69 },
        });
        await page.setViewportSize({ width, height });
        await stubScreens(page, { delayMs: 200 });
        await watch(page);
        await signInAs(page, u.email, u.password);
        await settled(page);
        // Arrive at 16 from 15, as a reader does: opened cold there, Back has no figures to
        // show for 12 to 15 and skips them.
        if (way === 'back') {
          await act(page, 15);
          await expect(page.locator('[data-tour-root]')).toHaveAttribute('data-step', '16', { timeout: 60_000 });
          await settled(page);
        }
        const faults: string[] = [];
        let moved = 0;
        let moves = 0;
        for (let i = 0; i < 20; i++) {
          const from = await step(page);
          if (way === 'forward' ? from >= 15 : from <= 3) break;
          await readMove(page);
          if (way === 'forward') await act(page, from, { finger: true });
          else {
            // By code: on a phone Next's own development badge, which never ships, sits on it.
            await page.locator('[data-tour-root]').getByRole('button', { name: /^back$/i }).dispatchEvent('click');
          }
          await expect(page.locator('[data-tour-root]')).not.toHaveAttribute('data-step', String(from), { timeout: 60_000 });
          await settled(page);
          const to = await step(page);
          const m = await readMove(page, from === 2 || from === 16);
          moves += 1;
          moved += m.moving;
          for (const b of m.behind) faults.push(`${from} to ${to}: ${b.frames} of ${m.moving} moving frames behind the ${b.bar} (up to ${b.worst}px)`);
          if (m.past > 40) faults.push(`${from} to ${to}: the page scrolled ${m.past}px too far and came back`);
          if (m.off) faults.push(`${from} to ${to}: the card hung off the screen for ${m.off} frames`);
        }
        if (process.env.LIGHT_LOG) console.log(`LIGHT ${width}x${height} ${way}: ${moves} moves, ${moved} frames :: ${faults.join(' ; ') || 'clean'}`);
        // CONTROLS: it went the whole way, and it was watching while things moved.
        expect(moves).toBeGreaterThanOrEqual(10);
        expect(moved).toBeGreaterThan(moves * 5);
        expect(faults).toEqual([]);
      } finally {
        await page.goto('about:blank').catch(() => {});
        await u?.remove();
      }
    });
  }
}
