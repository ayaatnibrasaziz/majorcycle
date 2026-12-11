import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import list from '../lib/tor-exits.json';
import { PROXY_FREE_SOURCES } from '@/lib/pagePolicy';
import { SESSION_COOKIE } from '@/components/landing/SignedInRedirect';

/**
 * The pages that skip `proxy.ts` and are served straight from the CDN (owner,
 * 2026-12-04 — lib/pagePolicy.ts says why). Three things can go wrong, and none of them
 * shows on screen:
 *   1. the matcher and the list drift, so a page loses its policy (excluded from the
 *      proxy, not given a header) or keeps paying for the trip to Virginia;
 *   2. a page skips the proxy but carries a different policy from the rest of the site;
 *   3. a page that MUST keep the gatekeeper (sign-in, pricing, the product) loses it.
 */

const TOR_IP = list.addresses[0]!;

/** The matcher, read from the source: Next reads it as a literal, so it cannot be imported. */
function proxyMatcher(): RegExp {
  const src = readFileSync(join(__dirname, '..', 'proxy.ts'), 'utf8');
  const m = /matcher:\s*\[[\s\S]*?\n\s*'(\/\(\(\?![^']+)'/.exec(src);
  if (!m) throw new Error('could not find the matcher in proxy.ts');
  // The source holds `\\.` (an escaped backslash inside a string literal); the regex wants `\.`.
  return new RegExp('^' + m[1]!.split('\\\\').join('\\') + '$');
}

/** A real path for each header `source`: `:path*` → a made-up page under it. */
const realPaths = PROXY_FREE_SOURCES.flatMap(({ source }) =>
  source.endsWith('/:path*') ? [source.replace('/:path*', '/some-page')] : [source],
);

test.describe('which pages skip the gatekeeper', () => {
  test('every proxy-free page is excluded from the matcher', () => {
    const re = proxyMatcher();
    for (const path of realPaths) expect(re.test(path), path).toBe(false);
    // Trailing slashes are the same page.
    for (const path of ['/learn/', '/terms/', '/articles/']) expect(re.test(path), path).toBe(false);
  });

  test('CONTROL — every page that needs the gatekeeper still goes through it', () => {
    const re = proxyMatcher();
    for (const path of [
      '/login', '/signup', '/reset-password', '/pricing', '/contact', '/deletion-requested',
      '/account', '/stocks', '/stocks/us/AAPL', '/run', '/results', '/request',
      '/api/analyze', '/api/cycle', '/api/search', '/sitemap.xml', '/robots.txt',
      // Look-alikes: a prefix is not a page.
      '/learning', '/articlesx', '/terms-of-sale', '/privacy-x',
    ]) {
      expect(re.test(path), path).toBe(true);
    }
  });

  test('the session-cookie test sees a session and nothing else', () => {
    expect(SESSION_COOKIE.test('sb-abcd-auth-token=x')).toBe(true);
    expect(SESSION_COOKIE.test('a=1; sb-abcd-auth-token.0=x; b=2')).toBe(true);
    expect(SESSION_COOKIE.test('sb-abcd-auth-token-code-verifier=x')).toBe(false);
    expect(SESSION_COOKIE.test('mc_ref=1; _ga=GA1')).toBe(false);
    expect(SESSION_COOKIE.test('')).toBe(false);
  });
});

test.describe('on the wire', () => {
  test('a proxy-free page carries the SAME policy as a page that goes through the proxy', async ({
    request,
  }) => {
    // /contact is prerendered too but keeps the proxy, so it is the reference: the
    // same function builds both, and the two must not differ by a character.
    const reference = (await request.get('/contact')).headers()['content-security-policy'];
    expect(reference, 'the reference page has a policy').toBeTruthy();
    for (const path of ['/', '/learn', '/terms', '/privacy', '/disclaimer']) {
      const csp = (await request.get(path)).headers()['content-security-policy'];
      expect(csp, path).toBe(reference);
    }
  });

  test('a proxy-free page really skips it: a Tor address still gets the page', async ({ request }) => {
    // The Tor block lives only in the proxy, so a 200 here is the proof the proxy did
    // not run. Giving it up on these read-only pages was the owner's decision.
    for (const path of ['/', '/learn']) {
      const res = await request.get(path, { headers: { 'x-forwarded-for': TOR_IP }, maxRedirects: 0 });
      expect(res.status(), path).toBe(200);
    }
    // CONTROL — the sign-up page still refuses it.
    const signup = await request.get('/signup', { headers: { 'x-forwarded-for': TOR_IP }, maxRedirects: 0 });
    expect(signup.status()).toBe(403);
  });
});

test.describe('a signed-in reader never sees the landing page (owner, 2026-12-05)', () => {
  // The app's own JavaScript is BLOCKED in both tests, so React never starts: the only
  // thing left that can move the reader is the early script in the page itself.
  const blockAppJs = (page: import('@playwright/test').Page) =>
    page.route('**/_next/static/chunks/**', (route) => route.abort());

  test('with a session cookie, / leaves before React has started', async ({ page, context, baseURL }) => {
    const violations: string[] = [];
    page.on('console', (m) => {
      if (/Content Security Policy/i.test(m.text())) violations.push(m.text());
    });
    await blockAppJs(page);
    // An invented session: the Screener then sends it on to sign in, which is fine — the
    // point is that it left `/` without React.
    await context.addCookies([{ name: 'sb-test-auth-token', value: 'x', url: baseURL! }]);
    await page.goto('/', { waitUntil: 'commit' });
    await page.waitForURL((u) => u.pathname !== '/', { timeout: 15_000 });
    expect(['/run', '/login']).toContain(new URL(page.url()).pathname);
    expect(violations, 'the inline script must be allowed by the page policy').toEqual([]);
  });

  test('CONTROL — with no session, / stays and shows the landing page', async ({ page }) => {
    await blockAppJs(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(1500);
    expect(new URL(page.url()).pathname).toBe('/');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).visibility)).toBe('visible');
  });
});
