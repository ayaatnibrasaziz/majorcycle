import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

import {
  GA_BUILT_IN_PARAMS,
  GA_CSP,
  GA_CUSTOM_DIMENSIONS,
  GA_CUSTOM_METRICS,
  planStateSlug,
  analyticsEnabledFor,
  cleanLocation,
  cleanReferrer,
  isShareableAddress,
} from '../lib/analytics';
import { contentSecurityPolicy } from '../lib/csp';

/**
 * Google Analytics (lib/analytics.ts): what Google may see, and where it may run.
 *
 * The first three tests are pure — the real functions, no browser — so they run on
 * a fork with no secrets. The last loads a real page on the dev server and asserts
 * that NOTHING is fetched from Google there, because localhost is not the live host.
 */

test.describe('analytics — what leaves the browser', () => {
  test('a page address keeps its path and campaign tags, and nothing else', () => {
    expect(
      cleanLocation('https://www.majorcycle.com/login?next=%2Faccount&error=expired#x'),
    ).toBe('https://www.majorcycle.com/login');
    expect(
      cleanLocation('https://www.majorcycle.com/stocks/au/BHP?preset=long&session_id=cs_live_x'),
    ).toBe('https://www.majorcycle.com/stocks/au/BHP?preset=long');
    // The return from Stripe: the setting that counts a trial survives, the session id never.
    expect(
      cleanLocation('https://www.majorcycle.com/account?checkout=success&session_id=cs_live_x'),
    ).toBe('https://www.majorcycle.com/account?checkout=success');
    // Control: the tags that say where a visit came from DO survive, or the owner
    // could not tell a Reddit visit from a YouTube one — and a cleaner that simply
    // dropped every query would pass the two lines above.
    expect(
      cleanLocation(
        'https://www.majorcycle.com/?utm_source=reddit&utm_medium=social&token=abc&utm_campaign=asx',
      ),
    ).toBe('https://www.majorcycle.com/?utm_source=reddit&utm_medium=social&utm_campaign=asx');
    expect(cleanLocation('not a url')).toBe('');
  });

  test('a referrer keeps only its origin and path', () => {
    expect(cleanReferrer('https://www.reddit.com/r/ASX/comments/abc/?share_id=xyz')).toBe(
      'https://www.reddit.com/r/ASX/comments/abc/',
    );
    expect(cleanReferrer('')).toBe('');
  });

  test('the tag may only START on an address with nothing private in it', () => {
    // Shareable: a bare page, campaign tags, an in-page anchor, no referrer at all.
    for (const ok of [
      'https://www.majorcycle.com/learn',
      'https://www.majorcycle.com/?utm_source=reddit&utm_campaign=asx',
      'https://www.majorcycle.com/stocks/us/AAPL#sec-thesis',
      '',
      'https://www.reddit.com/',
      // Present at start-up but blanked by the property's redaction list (lib/analytics.ts).
      'https://www.majorcycle.com/login?next=%2Faccount',
      'https://www.majorcycle.com/login?error=auth_callback_failed',
      'https://www.majorcycle.com/account?checkout=success',
      'https://www.majorcycle.com/stocks/au/BHP?preset=long',
    ]) {
      expect(isShareableAddress(ok), ok).toBe(true);
    }
    // Not: anything else in the query, a token in the fragment, junk.
    for (const bad of [
      'https://www.majorcycle.com/?utm_source=reddit&token=abc',
      'https://www.majorcycle.com/account?checkout=success&session_id=cs_live_x',
      'https://www.majorcycle.com/auth/confirm?token_hash=abc&type=recovery',
      'https://www.majorcycle.com/auth/callback#access_token=abc&type=recovery',
      'not a url',
    ]) {
      expect(isShareableAddress(bad), bad).toBe(false);
    }
  });

  test('it runs on the live host only', () => {
    expect(analyticsEnabledFor('www.majorcycle.com')).toBe(true);
    expect(analyticsEnabledFor('majorcycle.com')).toBe(true);
    for (const host of ['localhost', '127.0.0.1', 'majorcycle-git-feat-x.vercel.app', 'evil.com']) {
      expect(analyticsEnabledFor(host), host).toBe(false);
    }
  });

  test("Google's origins are in the policy when passed, and absent when not", () => {
    const args = {
      nonce: 'n',
      dev: false,
      supabaseUrl: 'https://example.supabase.co',
      siteOrigin: 'https://www.majorcycle.com',
    };
    const on = contentSecurityPolicy({ ...args, analytics: GA_CSP });
    const off = contentSecurityPolicy(args);
    const dir = (p: string, name: string) => p.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';

    // Only the gtag path, never the whole Tag Manager host: `gtm.js?id=GTM-anyone`
    // would run code its container's owner wrote (lib/analytics.ts, GA_CSP).
    expect(dir(on, 'script-src')).toContain('https://www.googletagmanager.com/gtag/');
    expect(dir(on, 'script-src')).not.toContain('*.googletagmanager.com');
    expect(dir(on, 'connect-src')).toContain('https://*.google-analytics.com');
    expect(dir(on, 'connect-src')).toContain('https://*.analytics.google.com');
    expect(dir(on, 'img-src')).toContain('https://*.google-analytics.com');
    // Control: switched off, the policy is byte-identical to the one without the feature.
    expect(off).not.toContain('google-analytics');
    expect(off).not.toContain('googletagmanager');
  });
});

test("the owner's 'don't count this browser' switch is remembered, and can be undone", async ({ page }) => {
  // The tag itself never runs here (localhost); what this proves is the SWITCH — that
  // the link stores the choice the install reads (lib/analytics.ts, OPT_OUT_KEY). Proven
  // on the wire under the live hostname on 2026-11-16: tag 0, messages 0 after the switch.
  await page.goto('/#analytics-off');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mc:analytics-off'))).toBe('1');
  await page.goto('/learn'); // a later visit, no hash: the choice persists
  expect(await page.evaluate(() => localStorage.getItem('mc:analytics-off'))).toBe('1');
  await page.goto('/#analytics-on');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('mc:analytics-off'))).toBeNull();
});

test('nothing is fetched from Google off the live host', async ({ page }) => {
  const google: string[] = [];
  page.on('request', (r) => {
    if (/googletagmanager\.com|google-analytics\.com/.test(r.url())) google.push(r.url());
  });
  await page.goto('/');
  await page.waitForLoadState('load');
  // Past the idle callback the tag would be installed in.
  await page.waitForTimeout(1500);
  // Positive control: the page really ran its scripts (the film wires itself up).
  await expect(page.locator('[data-film]')).toBeVisible();
  expect(await page.evaluate(() => typeof (window as { gtag?: unknown }).gtag)).toBe('undefined');
  expect(google).toEqual([]);
});

/**
 * Every key a `track()` call sends must be one Google can REPORT: registered as a custom
 * dimension or metric (lib/analytics.ts — and `ga_insights.py config` checks Google holds
 * them), or one of Google's own. Found 2026-12-05: eight parameters added the day before
 * (`step`, `provider`, `free`…) were reaching Google and appearing in no report.
 */
test('every parameter sent to Google is one its reports can show', () => {
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.tsx?$/.test(name)) files.push(p);
    }
  };
  for (const d of ['app', 'components', 'lib']) walk(d);
  const known = new Set<string>([...GA_CUSTOM_DIMENSIONS, ...GA_CUSTOM_METRICS, ...GA_BUILT_IN_PARAMS]);
  const sent = new Map<string, string>();
  for (const f of files) {
    // Comments stripped, so a sentence documenting a parameter cannot count as sending it.
    const src = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    for (const m of src.matchAll(/\btrack\(\s*'[a-z_]+'\s*,\s*\{/g)) {
      // The object literal, braces balanced.
      let depth = 0;
      let end = m.index! + m[0].length - 1;
      for (; end < src.length; end++) {
        if (src[end] === '{') depth++;
        else if (src[end] === '}' && --depth === 0) break;
      }
      const body = src.slice(m.index! + m[0].length - 1, end + 1);
      for (const k of body.matchAll(/([{,]\s*)([a-z_]+)\s*(?=[:,}])/g)) sent.set(k[2]!, f);
    }
  }
  // Control: the scanner must SEE the parameters it exists to check, or it passes on nothing.
  for (const k of ['outcome', 'built_from', 'free_used', 'step', 'search_term']) {
    expect(sent.has(k), `scanner found ${k}`).toBe(true);
  }
  const unregistered = [...sent].filter(([k]) => !known.has(k)).map(([k, f]) => `${k} (${f})`);
  expect(unregistered, 'register these in GA Admin, then list them in lib/analytics.ts').toEqual([]);
});

test('a plan state reaches Google as the sidebar label, slugged', () => {
  expect(planStateSlug('Trial active')).toBe('trial_active');
  expect(planStateSlug('No plan')).toBe('no_plan');
  // The free plan's label is now "Free"; its slug must not change with it.
  expect(planStateSlug('Free')).toBe('no_plan');
  expect(planStateSlug('Access paused')).toBe('access_paused');
  expect(planStateSlug('On hold')).toBe('on_hold');
});
