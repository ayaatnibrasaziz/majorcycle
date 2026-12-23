/**
 * The head tag boot (lib/tagBoot.ts → public/tag-boot.js) — 2026-12-02.
 *
 * It starts Meta's pixel (and deliberately NOT Google's tag) from <head> on the LIVE host, so it can only
 * be exercised under that hostname. These tests serve a page at
 * https://www.majorcycle.com/… from Playwright's router (nothing reaches the real
 * site), load the REAL compiled file into it, and answer the two vendor scripts with
 * empty stubs, recording who asked for what. Every privacy gate is then driven
 * through the compiled file — the thing that ships — not through the TypeScript
 * (CLAUDE.md 11d: a second build of the same code is a second product).
 *
 * The file is built here with an INVENTED pixel id: CI holds no real one, and an empty
 * id rightly switches the pixel off, which would make every Meta assertion vacuous.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

import { expect, test, type Page } from '@playwright/test';

const WEB = resolve(__dirname, '..');
const FAKE_PIXEL = '1234567890123456';
const LIVE = 'https://www.majorcycle.com';
const AD_LANDING = `${LIVE}/signup?utm_source=meta&utm_medium=paid_social&utm_campaign=ph_signups&utm_content=reel1&fbclid=IwAR0abc`;

let BOOT = '';

test.beforeAll(() => {
  const out = join(mkdtempSync(join(tmpdir(), 'tag-boot-')), 'tag-boot.js');
  const mod = pathToFileURL(join(WEB, 'scripts', 'build-tag-boot.mjs')).href;
  execFileSync(process.execPath, [
    '--input-type=module',
    '-e',
    `import { buildTagBoot } from ${JSON.stringify(mod)};
     await buildTagBoot({ outfile: ${JSON.stringify(out)}, pixelId: ${JSON.stringify(FAKE_PIXEL)} });`,
  ], { cwd: WEB, stdio: 'pipe' });
  BOOT = readFileSync(out, 'utf8');
});

interface Seen {
  meta: boolean;
  google: boolean;
}

/** Load `url` as a page whose only script is the boot, exactly as the layout emits it. */
async function land(page: Page, url: string, opts: { referrer?: string } = {}): Promise<Seen> {
  const seen: Seen = { meta: false, google: false };
  await page.route('https://connect.facebook.net/**', (r) => {
    if (r.request().url().includes('fbevents')) seen.meta = true;
    return r.fulfill({ contentType: 'text/javascript', body: '' });
  });
  await page.route('https://www.googletagmanager.com/**', (r) => {
    seen.google = true;
    return r.fulfill({ contentType: 'text/javascript', body: '' });
  });
  await page.route(`${LIVE}/tag-boot.js`, (r) => r.fulfill({ contentType: 'text/javascript', body: BOOT }));
  await page.route(`${LIVE}/**`, (r) => {
    if (r.request().url().endsWith('/tag-boot.js')) return r.fallback();
    return r.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><html><head><title>Create a free account | MajorCycle</title>' +
        '<script async src="/tag-boot.js"></script></head><body><main>sign up</main></body></html>',
    });
  });
  await page.goto(url, opts.referrer ? { referer: opts.referrer } : {});
  // The boot runs synchronously once its file arrives; give the injected requests a moment.
  await page.waitForFunction(() => document.readyState === 'complete');
  await page.waitForTimeout(300);
  return seen;
}

/** What each tag was asked to send, read off the queues the stubs never drained. */
async function queued(page: Page) {
  return page.evaluate(() => {
    const w = window as unknown as { fbq?: { queue?: unknown[][] }; dataLayer?: ArrayLike<unknown>[] };
    return {
      meta: (w.fbq?.queue ?? []).map((a) => Array.from(a).slice(0, 2).join(' ')),
      google: (w.dataLayer ?? []).map((a) => String(Array.from(a)[0])),
    };
  });
}

test.describe('the head tag boot — the compiled file, on the live hostname', () => {
  test('an ad click starts Meta at once, and Meta gets exactly one PageView', async ({ page }) => {
    const seen = await land(page, AD_LANDING);
    expect(seen.meta, 'the pixel script was requested').toBe(true);
    const q = await queued(page);
    expect(q.meta, 'the pixel was initialised and a PageView queued').toEqual(
      expect.arrayContaining([`init ${FAKE_PIXEL}`, 'track PageView']),
    );
    expect(q.meta.filter((e) => e === 'track PageView'), 'exactly one PageView').toHaveLength(1);
    expect(q.meta[0], 'automatic page scraping is off before init').toBe('set autoConfig');
  });

  // A DECISION, measured (lib/tagBoot.ts): starting Google's ~160 KB too made the sign-up
  // form come alive ~2 s later on a slow phone. Google stays with React, after `load`.
  test('the click id is saved in <head>, before Meta\'s script has arrived', async ({ page }) => {
    // The stubbed fbevents.js never runs, which is a reader who taps on before it lands.
    await land(page, AD_LANDING);
    const kept = (await page.context().cookies(LIVE)).find((c) => c.name === '_mc_fbc');
    expect(kept?.value).toMatch(/^fb\.1\.\d{13}\.IwAR0abc$/);
    expect(kept!.expires - Date.now() / 1000).toBeGreaterThan(80 * 86_400);
  });

  test('no click id, a dirty address, or an opt-out saves nothing', async ({ page }) => {
    for (const url of [`${LIVE}/signup?utm_source=meta`, `${AD_LANDING}&token_hash=x`, `${AD_LANDING}#analytics-off`]) {
      await land(page, url);
      expect((await page.context().cookies(LIVE)).map((c) => c.name), url).not.toContain('_mc_fbc');
    }
  });

  // 2026-12-23: one key we did not know (Meta adds some of its own) switched the pixel off
  // on the landing page and lost the click id, on the visit the owner had paid for.
  test('an unknown key on an ad click is taken off, and the visit still counts', async ({ page }) => {
    for (const extra of ['utm_id=1202608', 'mibextid=Zif', 'brid=abc&campaign_id=9']) {
      await page.context().clearCookies();
      const seen = await land(page, `${AD_LANDING}&${extra}`);
      expect(seen.meta, extra).toBe(true);
      expect((await queued(page)).meta, extra).toContain('track PageView');
      expect((await page.context().cookies(LIVE)).map((c) => c.name), extra).toContain('_mc_fbc');
      const left = new URL(page.url()).searchParams;
      expect([...left.keys()].sort(), 'only the keys we know are left').toEqual(
        ['fbclid', 'utm_campaign', 'utm_content', 'utm_medium', 'utm_source'],
      );
    }
  });

  test('CONTROL: an unknown key with no ad behind it still stops both tags', async ({ page }) => {
    expect(await land(page, `${LIVE}/signup?utm_id=1`)).toEqual({ meta: false, google: false });
    expect(page.url(), 'and the address is not touched').toContain('utm_id=1');
  });

  test('a secret on an ad address is never tidied away and sent', async ({ page }) => {
    for (const key of ['token_hash', 'code', 'access_token', 'session_id']) {
      const seen = await land(page, `${AD_LANDING}&utm_id=1&${key}=x`);
      expect(seen, key).toEqual({ meta: false, google: false });
      expect(page.url(), key).toContain(`${key}=x`);
    }
  });

  test("Meta's own redirect page as the referrer does not hide the visit", async ({ page }) => {
    const seen = await land(page, AD_LANDING, { referrer: 'https://l.facebook.com/l.php?u=x&h=y' });
    expect(seen.meta).toBe(true);
    expect(await land(page, AD_LANDING, { referrer: 'https://facebook.com.evil.test/?code=y' }), 'CONTROL: a look-alike host')
      .toEqual({ meta: false, google: false });
  });

  test('it does NOT start Google — that would slow the page down for every visitor', async ({ page }) => {
    const seen = await land(page, AD_LANDING);
    expect(seen.google, 'gtag.js requested by the head boot').toBe(false);
    expect((await queued(page)).google, 'nothing queued for Google').toEqual([]);
  });

  test('an address carrying anything else (a token) starts NEITHER tag', async ({ page }) => {
    const seen = await land(page, `${LIVE}/auth/confirm?token_hash=secret123`);
    expect(seen).toEqual({ meta: false, google: false });
  });

  test('a dirty REFERRER starts neither tag either', async ({ page }) => {
    const seen = await land(page, `${LIVE}/signup`, { referrer: 'https://www.majorcycle.com/reset?code=abc' });
    expect(seen).toEqual({ meta: false, google: false });
  });

  test('the owner\'s opt-out stops both', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.setItem('mc:analytics-off', '1'));
    const seen = await land(page, AD_LANDING);
    expect(seen).toEqual({ meta: false, google: false });
  });

  test('#analytics-off in the address opts out on the spot', async ({ page }) => {
    const seen = await land(page, `${AD_LANDING}#analytics-off`);
    expect(seen).toEqual({ meta: false, google: false });
  });

  test.describe('a European time zone', () => {
    test.use({ timezoneId: 'Europe/Berlin' });
    test('never gets the Meta pixel', async ({ page }) => {
      const seen = await land(page, AD_LANDING);
      expect(seen).toEqual({ meta: false, google: false });
    });
  });

  test.describe('CONTROL — the Philippines', () => {
    test.use({ timezoneId: 'Asia/Manila' });
    test('gets both, so the Berlin result above is the gate and not a broken stub', async ({ page }) => {
      const seen = await land(page, AD_LANDING);
      expect(seen).toEqual({ meta: true, google: false });
    });
  });
});

test.describe('how the site serves it', () => {
  test('a signed-out visitor gets the FILE, not a bounce to /login', async ({ request }) => {
    // The proxy gates every path not excluded by its matcher; a redirect here would mean
    // no ad visitor ever starts a tag. Built by `pnpm build:tag-boot` before the server.
    const res = await request.get('/tag-boot.js', { maxRedirects: 0 });
    test.skip(res.status() === 404, 'public/tag-boot.js not built for this server (run pnpm build:tag-boot)');
    expect(res.status(), 'served directly, not redirected').toBe(200);
    expect(res.headers()['content-type']).toMatch(/javascript/);
  });

  // ⚠️ Not "before the app's chunks": React writes a preinit'd script AFTER Next's own
  // async chunk tags. That order does not matter — every tag in <head> is discovered
  // in the same parse — so what is asserted is that it IS in <head>, async, and asks
  // for high priority, which is what puts a 3 KB file ahead of ~300 KB of app code.
  test('the page carries it in <head>, async, at high priority', async ({ request }) => {
    const probe = await request.get('/tag-boot.js', { maxRedirects: 0 });
    test.skip(probe.status() === 404, 'public/tag-boot.js not built for this server');
    for (const path of ['/', '/signup', '/login', '/pricing']) {
      const html = await (await request.get(path)).text();
      const head = html.slice(0, html.indexOf('</head>'));
      const tag = head.match(/<script[^>]*src="\/tag-boot\.js"[^>]*>/)?.[0];
      expect(tag, `${path}: tag boot in <head>`).toBeTruthy();
      expect(tag, `${path}: async`).toMatch(/\basync\b/);
      expect(tag, `${path}: high priority`).toMatch(/fetchPriority="high"/i);
      expect(html.match(/src="\/tag-boot\.js"/g), `${path}: exactly once`).toHaveLength(1);
    }
  });

  test('the paid report bundle is NOT freed by the same exclusion', async ({ request }) => {
    const res = await request.get('/report-bundle/report.js', { maxRedirects: 0 });
    expect(res.status(), 'still behind the proxy for a signed-out visitor').not.toBe(200);
  });
});
