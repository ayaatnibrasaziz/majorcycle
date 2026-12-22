import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

import { contentSecurityPolicy } from '../lib/csp';
import { TURNSTILE_ORIGIN } from '../lib/turnstile';
import { passCaptchaForTests } from './lib/captcha';
import { HAVE_E2E_CREDENTIALS, SIGN_IN_BUDGET_MS } from './lib/session';

/**
 * The human check (Cloudflare Turnstile) — 2026-09-22. Read lib/turnstile.ts first.
 *
 * ⚠️ WHAT THIS FILE CAN AND CANNOT SEE (14g). The enforcement is Supabase's and
 * uses the production secret, which no test holds; so no test here can prove a
 * bot is refused. What it proves is our half: every form that asks Supabase to
 * sign in, sign up or send a reset obtains a token and hands it over, renews it
 * after each attempt, fails visibly when Cloudflare cannot load, and that the
 * CSP admits Cloudflare on EVERY page — because a click on a link keeps the
 * policy of the page the reader started on (lib/turnstile.ts, 2026-09-25). The refusal itself was checked
 * by hand against the live project and is recorded in docs/architecture.md.
 */

const ROOT = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...sourceFiles(p));
    else if (/\.(ts|tsx)$/.test(name)) out.push(p);
  }
  return out;
}

/** Strip comments so a sentence documenting the rule cannot satisfy it (11c-iv). */
function code(file: string): string {
  return readFileSync(file, 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

const CAPTCHA_CALLS = /\.auth\.(signUp|signInWithPassword|resetPasswordForEmail|signInWithOtp|resend)\(/;

/** The first check has passed: Cloudflare writes the token into its own hidden field. */
async function checkPassed(page: Page): Promise<void> {
  await expect(page.locator('input[name="cf-turnstile-response"]').first()).toHaveValue(/.+/, { timeout: 30_000 });
}

test.describe('every captcha-checked auth call carries a token', () => {
  const callers = ['app', 'components', 'lib']
    .flatMap((d) => sourceFiles(join(ROOT, d)))
    .filter((f) => CAPTCHA_CALLS.test(code(f)));

  test('the sweep found the forms', () => {
    // CONTROL: a scan that finds nothing passes every assertion below.
    expect(callers.map((f) => relative(ROOT, f).replace(/\\/g, '/')).sort()).toEqual([
      'app/(public)/login/LoginForm.tsx',
      'app/(public)/reset-password/ResetPasswordForm.tsx',
      'app/(public)/signup/SignupForm.tsx',
      'components/account/PasswordForm.tsx',
    ]);
  });

  for (const file of callers) {
    const name = relative(ROOT, file).replace(/\\/g, '/');
    test(`${name} obtains, sends and renews the token`, () => {
      const src = code(file);
      expect(src, 'mounts the check').toMatch(/useCaptcha\(/);
      // Two ways to hold a token: wait for it on press (`take()`, the three public forms),
      // or keep the button off until it exists (`/account`).
      const takes = /const checked = await captcha\.take\(\);\s*if \(!checked\) \{/.test(src);
      expect(name.startsWith('components/') || takes, 'a public form waits for the check on press').toBe(true);
      expect(src, 'passes the token to Supabase').toMatch(
        takes ? /\.\.\.checked,|options: checked,/ : /\.\.\.captcha\.options|options:\s*captcha\.options/,
      );
      expect(src, 'renews it after the attempt — a token is single-use').toMatch(/captcha\.renew\(\)/);
      expect(src, 'the button is off when there can be no token').toMatch(takes ? /captcha\.failed/ : /!captcha\.ready/);
      if (takes) expect(src, 'and says so while it waits').toMatch(/captcha\.waiting \? CHECKING_LABEL/);
      expect(src, 'draws the widget').toMatch(/\{captcha\.widget\}/);
    });
  }
});

test.describe('the CSP admits Cloudflare on every page while the check is on', () => {
  const base = {
    nonce: 'n',
    dev: false,
    supabaseUrl: 'https://x.supabase.co',
    siteOrigin: 'https://www.majorcycle.com',
  };
  const directive = (p: string, d: string) =>
    p.split(';').map((s) => s.trim()).find((s) => s.startsWith(`${d} `)) ?? '';

  test('named in script-src and frame-src, and nowhere else', () => {
    const p = contentSecurityPolicy({ ...base, turnstileOrigin: TURNSTILE_ORIGIN });
    expect(directive(p, 'script-src')).toContain(TURNSTILE_ORIGIN);
    expect(directive(p, 'frame-src')).toContain(TURNSTILE_ORIGIN);
    expect(directive(p, 'frame-src')).toContain('https://accounts.google.com');
    for (const d of ['connect-src', 'img-src', 'style-src', 'form-action']) {
      expect(directive(p, d), `${d} gained Cloudflare`).not.toContain(TURNSTILE_ORIGIN);
    }
  });

  test('CONTROL — without it the policy is byte-identical to before', () => {
    expect(contentSecurityPolicy({ ...base, turnstileOrigin: null })).toBe(contentSecurityPolicy(base));
    expect(contentSecurityPolicy(base)).not.toContain('cloudflare');
  });

  // ⚠️ This asserted the OPPOSITE for /pricing until 2026-09-25 — "/login carries
  // it, /pricing does not" — and so certified the defect the owner then met on the
  // live site: the guard pinned the very scoping that breaks a click-through.
  // Prerendered and per-request pages both, since either can link to a form.
  for (const path of ['/', '/pricing', '/learn', '/articles', '/login']) {
    test(`on the wire: ${path} carries it`, async ({ request }) => {
      const csp = (await request.get(path)).headers()['content-security-policy'] ?? '';
      expect(csp, 'a policy was sent').toContain('script-src');
      expect(directive(csp, 'script-src')).toContain(TURNSTILE_ORIGIN);
      expect(directive(csp, 'frame-src')).toContain(TURNSTILE_ORIGIN);
    });
  }
});

test.describe('the widget, in a browser, with the always-pass test key', () => {
  test.skip(!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, 'set NEXT_PUBLIC_TURNSTILE_SITE_KEY (the test key) to run');

  test('the sign-in button waits for a token, then unlocks — with no CSP refusal', async ({ page }) => {
    const refused: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) refused.push(m.text());
    });
    // ⚠️ Not the widget's iframe: Turnstile draws it inside a CLOSED shadow root,
    // which no locator can enter — a count of 0 there says nothing. The script
    // arriving from Cloudflare and the button unlocking (which needs a token from
    // its callback) are the two observable halves.
    const fromCloudflare = page.waitForResponse(
      (r) => r.url().startsWith(`${TURNSTILE_ORIGIN}/turnstile/`) && r.ok(),
      { timeout: 30_000 },
    );
    await page.goto('/login');
    await fromCloudflare;
    await expect(page.getByRole('button', { name: /^sign in$/i })).toBeEnabled({ timeout: 30_000 });
    expect(refused, 'the CSP refused something on /login').toEqual([]);
  });

  // 2026-12-02: the check is the heaviest thing on /signup (~1.7 MB live) and used to
  // start at hydration, competing with the page itself on a slow phone. It now waits
  // for `load` — or for the reader to touch the form, whichever is first.
  test('the check waits for the PAGE: Cloudflare is not asked for anything before load', async ({ page }) => {
    // Hold the fonts back so `load` lands well AFTER hydration, as it does on a slow
    // phone. Without this, hydration already follows `load` on a fast machine and a
    // check started at hydration would pass too — proven by sabotage, 2026-12-02.
    await page.route('**/fonts/*.woff2', async (route) => {
      await new Promise((r) => setTimeout(r, 5000));
      await route.continue();
    });
    await page.goto('/signup', { waitUntil: 'commit' });
    await expect(page.getByRole('button', { name: /^create free account$/i })).toBeEnabled({ timeout: 30_000 });
    await checkPassed(page);
    // ⚠️ Read the timings only once `load` has really happened: before it,
    // `loadEventStart` is 0 and every request compares as "after load" — which is how
    // the first version of this test passed the sabotage.
    await page.waitForFunction(() => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
      return !!nav && nav.loadEventStart > 0;
    });
    const t = await page.evaluate((origin) => {
      const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      const cf = performance
        .getEntriesByType('resource')
        .filter((e) => e.name.startsWith(origin))
        .map((e) => e.startTime);
      return { loadStart: nav.loadEventStart, first: cf.length ? Math.min(...cf) : null };
    }, TURNSTILE_ORIGIN);
    // CONTROL: the check did run, or "nothing before load" would pass vacuously.
    expect(t.first, 'Cloudflare was never asked at all').not.toBeNull();
    expect(t.first!, 'the check started before the page had loaded').toBeGreaterThanOrEqual(t.loadStart);
  });

  test('a reader who touches the form brings the check forward', () => {
    // A tap, a key, a focused box or a password manager's fill must each start it, so
    // the button is unlocked by the time anyone has typed an email and a password.
    const src = code(join(ROOT, 'components', 'Turnstile.tsx'));
    for (const ev of ['pointerdown', 'keydown', 'focusin', 'input']) {
      expect(src, `${ev} does not start the check`).toContain(`'${ev}'`);
    }
    expect(src, 'the widget no longer waits for whenArmed()').toMatch(/whenArmed\(\)\s*\.then\(loadTurnstile\)/);
    expect(src, 'a busy page could postpone the check forever').toMatch(/timeout:\s*1000/);
  });

  test('reached by CLICKING a link, the form still gets its check — the 2026-09-25 defect', async ({ page }) => {
    // The owner's report, verbatim in shape: land on the home page, press "Sign in",
    // and the form said "We couldn't run our quick security check" with Sign In
    // disabled — until a reload. Every other test here uses page.goto('/login'), a
    // FULL load that fetches /login's own policy, so none of them could see it.
    const refused: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' && /Content Security Policy/i.test(m.text())) refused.push(m.text());
    });
    await page.goto('/');
    await page.getByRole('banner').getByRole('link', { name: /^sign in$/i }).first().click();
    await page.waitForURL(/\/login/);
    // ⚠️ CONTROL: the navigation must have been CLIENT-SIDE, or this is just the
    // full-load test again and passes on the broken policy. The document's own
    // navigation entry still names the page it was loaded as.
    expect(
      await page.evaluate(() => new URL(performance.getEntriesByType('navigation')[0]!.name).pathname),
      'the click did a full page load, so this proves nothing about a soft navigation',
    ).toBe('/');
    await checkPassed(page);
    await expect(page.getByRole('button', { name: /^sign in$/i })).toBeEnabled({ timeout: 30_000 });
    await expect(page.getByText(/couldn.t run our quick security check/i)).toHaveCount(0);
    expect(refused, 'the CSP refused Cloudflare after a click-through').toEqual([]);
  });

  test('a reader who presses before the check is done is told, and the form finishes by itself', async ({ page }) => {
    // 2026-12-22: the button stayed grey until the check passed and never said why.
    await passCaptchaForTests(page);
    let release = () => {};
    const gate = new Promise<void>((r) => (release = r));
    await page.route(`${TURNSTILE_ORIGIN}/turnstile/**`, async (route) => {
      await gate;
      await route.fallback();
    });
    const sent: string[] = [];
    page.on('request', (r) => {
      if (/\/auth\/v1\/token/.test(r.url()) && r.method() === 'POST') {
        sent.push(JSON.parse(r.postData() ?? '{}')?.gotrue_meta_security?.captcha_token ?? '');
      }
    });
    await page.goto('/login');
    const button = page.getByRole('button', { name: /^sign in$/i });
    await expect(button).toBeEnabled({ timeout: 30_000 });
    await page.fill('input#email', 'nobody-turnstile@example.com');
    await page.fill('input#password', 'definitely-not-the-password');
    await button.click();
    const waiting = page.getByRole('button', { name: /checking you.re human/i });
    await expect(waiting).toBeVisible();
    await expect(waiting).toBeDisabled();
    // Nothing leaves without a token.
    await page.waitForTimeout(500);
    expect(sent).toEqual([]);
    release();
    await expect.poll(() => sent.length, { timeout: 30_000 }).toBe(1);
    expect(sent[0]!.length, 'the attempt carried a token').toBeGreaterThan(0);
  });

  test('after a failed attempt the form gets a FRESH check and can be retried', async ({ page }) => {
    await passCaptchaForTests(page);
    const sent: string[] = [];
    page.on('request', (r) => {
      if (/\/auth\/v1\/token/.test(r.url()) && r.method() === 'POST') {
        sent.push(JSON.parse(r.postData() ?? '{}')?.gotrue_meta_security?.captcha_token ?? '');
      }
    });
    // Each widget render asks Cloudflare for a new challenge. ⚠️ This, not the token,
    // is the evidence of renewal: the always-pass test key hands out the SAME dummy
    // token every time, so comparing tokens cannot tell a fresh one from a reused
    // one — and a deliberate break (renew() deleted) passed a token-only version.
    let challenges = 0;
    page.on('request', (r) => {
      if (r.url().includes('/cdn-cgi/challenge-platform/')) challenges += 1;
    });
    await page.goto('/login');
    const button = page.getByRole('button', { name: /^sign in$/i });
    await checkPassed(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    const before = challenges;
    expect(before, 'the first check never reached Cloudflare').toBeGreaterThan(0);
    await page.fill('input#email', 'nobody-turnstile@example.com');
    await page.fill('input#password', 'definitely-not-the-password');
    await button.click();
    await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toContainText(/doesn't match our records/, { timeout: 30_000 });
    // Renewed: a NEW check ran after the spent token, and the form is usable again.
    await expect.poll(() => challenges, { timeout: 30_000, message: 'no fresh check after the attempt' }).toBeGreaterThan(before);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    await button.click();
    await expect.poll(() => sent.length, { timeout: 30_000 }).toBe(2);
    expect(sent.every((t) => t.length > 0), 'every attempt carried a token').toBe(true);
  });

  test('a SUCCESSFUL sign-in starts no fresh check — the box the owner saw', async ({ page }) => {
    // 2026-09-25: the owner signed in (incognito), the button went to "loading",
    // and a Cloudflare box appeared that needed nothing and then vanished as the
    // next page arrived. The form was renewing the check after EVERY attempt, so a
    // fresh challenge ran while the reader was already leaving — and in a private
    // window Cloudflare, knowing less, may draw that one on screen.
    test.skip(!HAVE_E2E_CREDENTIALS, 'set E2E_EMAIL / E2E_PASSWORD to run');
    await passCaptchaForTests(page);
    let challenges = 0;
    page.on('request', (r) => {
      if (r.url().includes('/cdn-cgi/challenge-platform/')) challenges += 1;
    });
    await page.goto('/login');
    const button = page.getByRole('button', { name: /^sign in$/i });
    await checkPassed(page);
    await expect(button).toBeEnabled({ timeout: 30_000 });
    const before = challenges;
    // CONTROL: the counter must be able to see a check at all, or "no new one"
    // is true of a page that never ran any.
    expect(before, 'the first check never reached Cloudflare').toBeGreaterThan(0);
    await page.fill('input#email', process.env['E2E_EMAIL']!);
    await page.fill('input#password', process.env['E2E_PASSWORD']!);
    await button.click();
    await page.waitForURL((url) => !url.pathname.startsWith('/login'), { timeout: SIGN_IN_BUDGET_MS });
    expect(challenges, 'a fresh check ran after a sign-in that had already worked').toBe(before);
  });

  test('if Cloudflare cannot load, the reader is TOLD, and the form does not pretend', async ({ page }) => {
    await page.route(`${TURNSTILE_ORIGIN}/**`, (route) => route.abort());
    await page.goto('/login');
    await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toContainText(/security check/i, { timeout: 30_000 });
    await expect(page.getByRole('button', { name: /^sign in$/i })).toBeDisabled();
  });
});
