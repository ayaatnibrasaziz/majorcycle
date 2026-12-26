import { expect, type Page } from '@playwright/test';

import exampleScreen from '../../lib/tour/example-screen.json';

/**
 * Driving the onboarding tour (components/tour/) the way a reader does: press the lit
 * control, or Next.
 */

const root = (page: Page) => page.locator('[data-tour-root]');
export const tourCard = (page: Page) => page.locator('[data-tour-card]');

/** The screener's answers, from the tour's own stored example: no 500-company run on the database. */
export async function stubScreens(page: Page, opts: { delayMs?: number; fail?: boolean } = {}): Promise<void> {
  const at = exampleScreen.cols.indexOf('ticker');
  const rows = new Map((exampleScreen.rows as unknown[][]).map((r) => [r[at] as string, r]));
  await page.route('**/api/analyze**', async (route) => {
    if (opts.fail) return route.fulfill({ status: 500, body: '{}' });
    const { tickers } = route.request().postDataJSON() as { tickers: string[] };
    if (opts.delayMs) await new Promise((r) => setTimeout(r, opts.delayMs));
    const results = tickers
      .map((t) => rows.get(t))
      .filter((r): r is unknown[] => !!r)
      .map((r) => Object.fromEntries(exampleScreen.cols.map((c, i) => [c, r[i]])));
    const unavailable = tickers.filter((t) => !rows.has(t));
    await route.fulfill({ json: { results, unavailable } });
  });
}

export async function expectStep(page: Page, step: number | 'spot', timeout = 60_000): Promise<void> {
  await expect(root(page)).toHaveAttribute('data-step', String(step), { timeout });
}

/** The card is in place and its control is lit (or the window is up). */
export async function settled(page: Page): Promise<void> {
  await expect(async () => {
    const ok = await page.evaluate(() => {
      const r = document.querySelector<HTMLElement>('[data-tour-root]');
      if (!r) return 'no tour';
      if (r.dataset.kind === 'panel') return document.querySelector('[data-tour-panel]') ? 'ok' : 'no panel';
      const c = document.querySelector('[data-tour-card]')!;
      if (r.dataset.lit !== 'on') return `nothing lit: ${c.textContent}`;
      if (!c.classList.contains('is-in')) return 'card not placed';
      return getComputedStyle(c).opacity === '1' ? 'ok' : 'card fading';
    });
    expect(ok).toBe('ok');
  }).toPass({ timeout: 90_000 });
  // The scroll and the ring's glide: wait until nothing has moved for a half second and more (a slow engine can pause that long mid-scroll).
  // ⚠️ And until it has DRAWN in that time: with no frames nothing can move, so a paused page read as a
  // finished one, a hair before the end of the light's move and with no highlight yet (CI, 2026-12-26).
  await page.evaluate(async () => {
    const read = () =>
      ['.tour-ring', '[data-tour-card]', '.tour-panel']
        .map((s) => JSON.stringify(document.querySelector(s)?.getBoundingClientRect() ?? null))
        .join() + window.scrollY;
    const end = performance.now() + 12_000;
    let last = read();
    let since = performance.now();
    let frames = 0;
    const count = () => {
      frames += 1;
      if (performance.now() < end) requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    while (performance.now() < end) {
      await new Promise((r) => setTimeout(r, 50));
      const now = read();
      if (now !== last) {
        last = now;
        since = performance.now();
        frames = 0;
      } else if (performance.now() - since > 600 && frames > 5) return;
    }
  });
}

export const nextButton = (page: Page) =>
  root(page).getByRole('button', { name: /^(Next|Run my first screen|Show me with an example|See the plans|Finish)$/ });

/** Do what step `n` asks. `stock` is the row to open at step 9; `finger` presses without scrolling. */
export async function act(page: Page, n: number, opts: { list?: string; stock?: string; finger?: boolean } = {}): Promise<void> {
  const wide = (page.viewportSize()?.width ?? 1280) >= 1024;
  /*
   * ⚠️ A press must be one a FINGER could make (owner, 2026-12-19). Playwright's click
   * scrolls and retries until something works, so it pressed the phone sheet's "Show
   * results" while the lifted tab bar covered it and the reader could neither tap it nor
   * scroll to it. So before every press: scroll the control to the middle of its own
   * scroller, as a reader would, and ask the page what a tap at its centre would land on.
   */
  const press = async (sel: string) => {
    const target = page.locator(sel).locator('visible=true').first();
    await target.waitFor();
    await expect
      .poll(
        () =>
          target.evaluate((el) => {
            // ⚠️ An open pop-up turns pointer events off for the rest of the page, and
            // elementFromPoint skips anything with them off, so a bar PAINTED over the
            // button was invisible to this check (that is how the sheet bug passed it).
            // Ask about painting instead: switch pointer events on for everything but the
            // tour's own dim layers, which never take a tap.
            const style = document.createElement('style');
            style.textContent = '*:not(.tour-root, .tour-root > :not(.tour-card, .tour-panel)) { pointer-events: auto !important; }';
            const at = () => {
              const r = el.getBoundingClientRect();
              document.head.append(style);
              try {
                return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
              } finally {
                style.remove();
              }
            };
            const mine = (h: Element | null) => !!h && (h === el || el.contains(h));
            // Where the tour put it, first; only then where the reader could scroll it.
            if (mine(at())) return 'ok';
            el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
            if (mine(at())) return 'ok';
            el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
            const hit = at();
            if (mine(hit)) return 'ok';
            if (!hit) return 'off screen';
            const by = hit.closest('[data-tab-bar], header, [data-tour-card], .tour-panel, [role="dialog"]');
            return `covered by ${by ? by.getAttribute('data-tab-bar') !== null ? 'the tab bar' : by.tagName.toLowerCase() + (by.className ? '.' + String(by.className).split(' ')[0] : '') : hit.tagName.toLowerCase()}`;
          }),
        { message: `step ${n}: a finger can press ${sel}`, timeout: 10_000 },
      )
      .toBe('ok');
    // `finger`: press the spot and nothing else. ⚠️ Playwright's click first centres a control
    // that is inside the page's scroll padding, so a test that films the page saw it leap
    // 230px at step 7, which no reader's tap does (2026-12-23).
    const box = opts.finger ? await target.boundingBox() : null;
    if (box) return page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    return target.click();
  };
  switch (n) {
    case 3:
      return press(`.run-list-card[data-list="${opts.list ?? 'asx200'}"]`);
    case 4:
      return press('.preset-btn[data-preset="long"]');
    case 5:
      return press('[data-run-dock] .btn-run');
    case 7:
      return press('[data-pill="constructive"]');
    case 8:
      if (wide) return press('th[data-col="cyclePos"]');
      // ONE press on a phone too (owner, 2026-12-23). If this ever needs a second line, the
      // step has gone back to the three presses that lost half its readers.
      return press('[data-sort="cyclePos"]');
    case 9: {
      const row = opts.stock ? `[data-row="${opts.stock}"]` : '[data-row]';
      return wide ? press(row) : press('.result-card-open');
    }
    case 10:
      return press('[data-range="max"]');
    case 14:
      await press('[data-drawdown-card] [data-mode="profit"]');
      return nextButton(page).click();
    default:
      return nextButton(page).click();
  }
}

/** Is anything on the lit control covered by the card, off the screen, or scrolled sideways? */
export async function measure(page: Page) {
  return page.evaluate(() => {
    const box = (s: string) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { l: r.left, t: r.top, r: r.right, b: r.bottom };
    };
    const kind = document.querySelector<HTMLElement>('[data-tour-root]')!.dataset.kind;
    const card = box(kind === 'panel' ? '.tour-panel' : '[data-tour-card]')!;
    const ring = kind === 'panel' ? null : box('.tour-ring');
    const press = document.querySelector<HTMLElement>('.tour-press');
    const inner = kind !== 'panel' && press?.style.opacity === '1' ? box('.tour-press') : null;
    const over = (a: typeof card, b: typeof card) =>
      Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    window.scrollTo(9999, window.scrollY);
    const sideways = window.scrollX;
    window.scrollTo(0, window.scrollY);
    const clipped = [...document.querySelectorAll<HTMLElement>('[data-tour-root] *')]
      .filter((el) => el.getClientRects().length && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).overflowX !== 'visible')
      .map((el) => `${el.className}:${el.scrollWidth}>${el.clientWidth}`);
    return {
      vw: document.documentElement.clientWidth,
      vh: window.innerHeight,
      card,
      ring,
      inner,
      ringCovered: ring ? over(card, ring) / Math.max(1, (ring.r - ring.l) * (ring.b - ring.t)) : 0,
      pressCovered: inner ? over(card, inner) : 0,
      sideways,
      clipped,
    };
  });
}
