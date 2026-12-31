import { test, expect } from '@playwright/test';
import { signInThroughTheForm as signIn } from './lib/session';
import { passCaptchaForTests } from './lib/captcha';
import { PW_RECOVERY_COOKIE } from '@/lib/authRecovery';

// Once Supabase enforces the human check, a test's form submission must carry
// admin credentials to be let through — see e2e/lib/captcha.ts.
test.beforeEach(async ({ page }) => {
  await passCaptchaForTests(page);
});

/**
 * Auth + routing regression suite.
 *
 * Encodes the security guarantees hardened in F0.5/F0.6 so they can't silently
 * regress: middleware gating of protected routes, public-path access, security
 * headers, the auth-aware 404, and the recovery-confinement invariants (incl. the
 * F0.6 fix — a stale recovery marker must NOT be able to trap a session).
 *
 * The credential-free tests always run. The authenticated matrix (bottom) runs
 * only when E2E_EMAIL + E2E_PASSWORD are set, so CI can exercise the full flow
 * with a dedicated test account without hard-coding secrets.
 */

const PROTECTED_ROUTES = ['/results', '/run', '/stocks', '/request', '/watchlist', '/account'];
const BUILT_PUBLIC_PAGES = [
  '/login',
  '/signup',
  '/reset-password',
  '/disclaimer',
  '/terms',
  '/privacy',
  '/contact',
  '/learn',
  '/articles',
];

test.describe('unauthenticated gating', () => {
  for (const route of PROTECTED_ROUTES) {
    test(`redirects ${route} to /login with next param`, async ({ page }) => {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login\?next=/);
    });
  }

  test('gates /account/update-password (not a public path)', async ({ page }) => {
    await page.goto('/account/update-password');
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('public pages render', () => {
  for (const route of BUILT_PUBLIC_PAGES) {
    test(`${route} returns 200`, async ({ page }) => {
      const res = await page.goto(route);
      expect(res?.status(), `${route} status`).toBe(200);
    });
  }

  test('login page has the expected controls', async ({ page }) => {
    await page.goto('/login');
    await expect(page.locator('input#email')).toBeVisible();
    await expect(page.locator('input#password')).toBeVisible();
    await expect(page.getByRole('link', { name: /forgot password/i })).toBeVisible();
    // Signup creates a FREE account; the trial starts at checkout where the card is
    // taken (F3 Step 10). The CTA says so rather than promising a trial it can't give.
    // Since Stage 7 that offer is the header's, not a second line under the card.
    await expect(page.getByRole('banner').locator('a[href="/signup"]').filter({ visible: true })).toHaveCount(1);
  });
});

test.describe('security headers', () => {
  test('/login carries the hardening headers', async ({ page }) => {
    const res = await page.goto('/login');
    const h = res!.headers();
    expect(h['x-frame-options']).toBe('DENY');
    expect(h['x-content-type-options']).toBe('nosniff');
    expect(h['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(h['permissions-policy']).toBeTruthy();
    // Enforcing since 2026-08-23; it reported and blocked nothing before that.
    // The policy itself is `csp.spec.ts`'s subject — asserted here only so this
    // list of "the hardening headers" stays complete.
    expect(h['content-security-policy']).toContain("default-src 'self'");
    expect(h['content-security-policy-report-only']).toBeUndefined();
  });
});

test.describe('security.txt (RFC 9116)', () => {
  test('is publicly reachable as text/plain', async ({ request }) => {
    const res = await request.get('/.well-known/security.txt');
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toContain('text/plain');
    expect(await res.text()).toContain('Contact:');
  });
});

test.describe('auth-aware 404', () => {
  test('an arbitrary unknown (non-public) path redirects a logged-out user to /login', async ({
    page,
  }) => {
    // The auth gate runs before rendering, so unknown gated paths never reach the
    // 404 page for a logged-out visitor — they are sent to sign-in.
    await page.goto('/this-route-does-not-exist-xyz');
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test('a bad URL under a PUBLIC prefix renders the 404 with one way out', async ({ page }) => {
    // `/login/...` is treated as public, so middleware lets it through and Next
    // renders the not-found.
    //
    // ⚠️ The page is deliberately SESSION-UNAWARE as of 2026-08-18. It used to
    // read the session so it could say "Back to Browse" or "Back to sign in", and
    // that one read made every public page on the site render on demand — the root
    // not-found boundary is in every route's tree. The escape hatch is now a single
    // link to `/`, which is correct for both readers because the middleware already
    // owns that decision (see the next test).
    await page.goto('/login/__no_such_page__');
    const out = page.getByRole('link', { name: /back to majorcycle/i });
    await expect(out).toBeVisible();
    await expect(out).toHaveAttribute('href', '/');
    // CONTROL: the session-reading version is gone for good. If someone
    // reintroduces it to personalise the label, the public site quietly stops
    // being prerendered and nothing else goes red.
    await expect(page.getByRole('link', { name: /back to browse/i })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /back to sign in/i })).toHaveCount(0);
  });

  test('and that one link still lands a signed-out reader somewhere useful', async ({ page }) => {
    // The half that makes the single link safe: `/` must actually serve the
    // landing page to a reader with no session, rather than bouncing them. (The
    // signed-in half — `/` → /stocks via SIGNED_OUT_ONLY_PATHS — is covered by
    // the signed-in redirect tests, which have a real session to do it with.)
    await page.goto('/login/__no_such_page__');
    await page.getByRole('link', { name: /back to majorcycle/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('header a[href="/signup"]').filter({ visible: true })).toHaveCount(1);
  });
});

test.describe('the deletion confirmation is for one reader only', () => {
  /**
   * `/deletion-requested` says "your account is now scheduled for permanent
   * deletion" — true of exactly one person at one moment. It is public (the
   * deletion flow signs you out globally, so it cannot read a session) and until
   * Layer G it had no gate at all: any stranger typing the URL was told their
   * account was being deleted.
   *
   * The marker is set by `requestAccountDeletion` right before it redirects.
   * These tests drive the GATE; the setter is exercised by the real flow.
   */
  const MARKER = {
    name: 'mc_deletion_notice',
    value: '1',
    domain: 'localhost',
    // Path-scoped exactly as the server sets it — a mismatch here would make the
    // test pass against a cookie the real browser would never send.
    path: '/deletion-requested',
  };

  test('a stranger with no marker is sent to /login', async ({ page }) => {
    await page.goto('/deletion-requested');
    await expect(page).toHaveURL(/\/login/);
  });

  test('the browser that just deleted sees the confirmation', async ({ context, page }) => {
    await context.addCookies([MARKER]);
    const res = await page.goto('/deletion-requested');
    expect(res?.status()).toBe(200);
    await expect(page).toHaveURL(/\/deletion-requested/);
    // The control: assert the PAGE, not just the status. A 200 on a redirected
    // shell would otherwise read as a pass.
    await expect(
      page.getByRole('heading', { name: /account deletion scheduled/i }),
    ).toBeVisible();
  });

  test('the marker survives a refresh — it is time-boxed, not one-shot', async ({
    context,
    page,
  }) => {
    // A one-shot marker would bounce anyone who simply refreshed the page they
    // had just been sent to, which is worse than the problem it solves.
    await context.addCookies([MARKER]);
    await page.goto('/deletion-requested');
    await page.reload();
    await expect(page).toHaveURL(/\/deletion-requested/);
  });

  test('the marker is not a key to anything else', async ({ context, page }) => {
    // It unlocks one static page and grants nothing. If it ever starts standing
    // in for a session, this turns red.
    await context.addCookies([{ ...MARKER, path: '/' }]);
    for (const route of ['/stocks', '/account', '/results']) {
      await page.goto(route);
      await expect(page, `${route} must still require a session`).toHaveURL(
        /\/login\?next=/,
      );
    }
  });
});

test.describe('recovery-confinement invariants (F0.6)', () => {
  test('a stale recovery marker WITHOUT a session cannot confine — logged-out user still goes to /login, not update-password', async ({
    context,
    page,
  }) => {
    // Simulate a leftover marker in the browser with no Supabase session.
    await context.addCookies([
      {
        name: 'mc_pw_recovery',
        value: '00000000-0000-0000-0000-000000000000',
        domain: 'localhost',
        path: '/',
      },
    ]);
    await page.goto('/results');
    // No session → the auth gate wins; the confinement redirect must NOT fire.
    await expect(page).toHaveURL(/\/login/);
    await expect(page).not.toHaveURL(/update-password/);
  });
});

// ── Authenticated matrix — only with a dedicated test account ────────────────
const EMAIL = process.env.E2E_EMAIL;
const PASSWORD = process.env.E2E_PASSWORD;

test.describe('authenticated flows', () => {
  test.skip(!EMAIL || !PASSWORD, 'set E2E_EMAIL + E2E_PASSWORD to run');

  /**
   * Sign in and land wherever `next` says. Shared by the tests below.
   *
   * ⚠️ The wait is load-bearing, not tidiness. LoginForm finishes with a HARD
   * `window.location.assign(next)` (deliberately — a client transition can race
   * the freshly-set auth cookies). A caller that navigates straight afterwards
   * is racing that assign, and the caller's own `goto` gets discarded: the first
   * version of this helper returned immediately and the update-password test
   * landed on /stocks looking for a heading that was never going to be there.
   */

  test('a ?next= destination survives sign-in', async ({ page }) => {
    // The trial funnel depends on this: /pricing sends a signed-out reader to
    // /signup?next=/account and /login carries the same parameter, so a reader
    // who bounced off a gated page must land back on it rather than on /stocks.
    // Claimed as suite-covered by the Layer G plan; it was not.
    await signIn(page, { next: '/account' });
    await expect(page).toHaveURL(/\/account/);
  });

  test('an off-site ?next= cannot redirect a freshly authenticated session', async ({ page }) => {
    // safeNextPath's rejection table is pinned in auth-contracts.spec.ts. This is
    // the one that matters in practice: the guard runs on a value that is about
    // to be handed to window.location.assign WITH a live session in the jar.
    await signIn(page, { next: 'https://evil.example/harvest' });
    await expect(page).toHaveURL(/\/run/);
    expect(page.url()).not.toContain('evil.example');
  });

  test('a GET cannot sign you out, and cannot clear the recovery marker', async ({ page }) => {
    // Both routes are POST-only precisely so a link, an <img>, or a speculative
    // prefetch cannot fire them. Signed OUT the proxy answers first (covered in
    // auth-forms.spec.ts); this is the half where there is a session to lose.
    await signIn(page);
    await expect(page).toHaveURL(/\/run/);

    for (const route of ['/auth/signout', '/auth/recovery-done']) {
      const res = await page.request.get(route, { maxRedirects: 0 });
      expect(res.status(), `GET ${route} must not be handled`).toBe(405);
    }

    // The session is intact — asserting the outcome, not the status code alone.
    await page.goto('/account');
    await expect(page).toHaveURL(/\/account/);
  });

  test('the password-set form validates locally and never sends a bad update', async ({ page }) => {
    // Both checks run BEFORE supabase.auth.updateUser, so this can be driven on
    // the real test account without ever changing its password — which the
    // request counter below proves rather than assumes.
    await signIn(page);
    await page.goto('/account/update-password');
    await expect(page.getByRole('heading', { name: /set a new password/i })).toBeVisible();

    // Count only WRITES to the user endpoint: aborting reads would break the
    // session refresh and fail the test for an unrelated reason.
    let writes = 0;
    await page.route('**/auth/v1/user*', async (route) => {
      if (route.request().method() === 'GET') return route.continue();
      writes += 1;
      await route.abort();
    });

    // Mismatch — the pair is checked, not just each field.
    await page.fill('input#password', 'a-long-enough-password');
    await page.fill('input#confirm', 'a-different-password');
    await page.getByRole('button', { name: /update password/i }).click();
    await expect(page.locator('form [role="alert"]')).toHaveText(/do not match/i);

    // Too short, with the browser's own validation switched off so the JS check
    // is the one under test. Set as a property, not by stripping React's
    // minlength attribute — that would log a hydration mismatch and could be
    // undone by the next render.
    await page.locator('form').first().evaluate((f: HTMLFormElement) => {
      f.noValidate = true;
    });
    await page.fill('input#password', 'short12');
    await page.fill('input#confirm', 'short12');
    await page.getByRole('button', { name: /update password/i }).click();
    await expect(page.locator('form [role="alert"]')).toHaveText(/at least 8 characters/i);

    expect(writes, 'no password change may have been attempted').toBe(0);

    // A reader who came here from /account to CHANGE their password goes back to it.
    // "Cancel" signed them out too until 2026-10-03 (beta review A-34).
    const back = page.getByRole('link', { name: /cancel and return to your account/i });
    await expect(back).toBeVisible();
    await expect(back).toHaveAttribute('href', '/account');
    await expect(page.locator('form[action="/auth/signout"]')).toHaveCount(0);

    // A RESET-LINK session (the recovery marker) is confined to this page, so its
    // escape hatch must be a real POST to /auth/signout — it has no other way off.
    // The marker's value is irrelevant; the page asks only whether it is present.
    await page.context().addCookies([
      { name: PW_RECOVERY_COOKIE, value: '1', url: page.url() },
    ]);
    await page.reload();
    const escape = page.getByRole('button', { name: /cancel and return to sign in/i });
    await expect(escape).toBeVisible();
    const form = page.locator('form[action="/auth/signout"]');
    await expect(form).toHaveAttribute('method', /post/i);
    await expect(page.getByRole('link', { name: /return to your account/i })).toHaveCount(0);
  });

  test('email login → the Screener, sign-out → /login, re-gate works', async ({ page }) => {
    await page.goto('/login');
    await page.fill('input#email', EMAIL!);
    await page.fill('input#password', PASSWORD!);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    // Post-auth home is the Screener (simplify plan, Stage 1). See POST_AUTH_HOME.
    await expect(page).toHaveURL(/\/run/);

    // A fresh login must have cleared any recovery marker (F0.6 self-heal).
    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === 'mc_pw_recovery')).toBeUndefined();

    // First-login onboarding/disclaimer modal (decision #23) overlays the app for a
    // brand-new test account. While it's open Radix marks the rest of the page
    // aria-hidden, so the sidebar (incl. Sign out) is unreachable until it's
    // dismissed. It's a hydrated client component (Radix checkbox + a state-gated
    // Continue button), so on a dev server the first interaction can land before
    // hydration — poll the (idempotent) check until it actually enables Continue.
    const dialog = page.getByRole('dialog', { name: /welcome to majorcycle/i });
    // The server renders EITHER the modal alone or the app shell's <main>
    // (`(app)/layout.tsx`), so wait for whichever arrived rather than sleeping 8s to
    // prove the modal is absent — which is what an acknowledged account always paid.
    await expect(dialog.or(page.locator('main#main-content'))).toBeVisible({ timeout: 30_000 });
    if (await dialog.isVisible().catch(() => false)) {
      const ack = page.getByRole('checkbox', { name: /i understand and acknowledge/i });
      const proceed = page.getByRole('button', { name: /continue to majorcycle/i });
      await expect(async () => {
        await ack.check(); // idempotent — safe to retry until hydration lands
        await expect(proceed).toBeEnabled({ timeout: 1000 });
      }).toPass({ timeout: 15000 });
      await proceed.click();
      await expect(dialog).toBeHidden();
    }

    // Account hub renders for a logged-in user (F2). Assert the page and its
    // core cards mount — the profile heading, subscription card, and either the
    // password form or the Google-only notice (both render a "Password" heading).
    await page.goto('/account');
    await expect(page).toHaveURL(/\/account/);
    // The visible page title lives in the app Header (topbar); the page's own h1
    // is sr-only for the document outline, so assert it's attached, not visible.
    await expect(page.getByRole('heading', { name: /^account$/i })).toBeAttached();
    // The plan card and the one list (simplify plan, Stage 4): Profile and Password
    // are rows that open in place.
    await expect(page.getByRole('heading', { name: /^your plan$/i })).toBeVisible();
    await expect(page.locator('#profile > summary')).toBeVisible();
    await expect(page.locator('#password > summary')).toBeVisible();

    // Pages whose content is only TRUE for a signed-out reader must bounce a
    // signed-in one (proxy.ts, SIGNED_OUT_ONLY_PATHS). /deletion-requested is the
    // one that motivated the rule and the reason this loop exists rather than a
    // single assertion: it states "your account is now scheduled for permanent
    // deletion" unconditionally, so before the guard a user who deleted, reactivated
    // and pressed Back was told their account was still going away. Found on the live
    // site during the Layer F audit (F-A4-c) — reading the code had not caught it,
    // because the bug was a guard that wasn't there.
    // `/` is in the list although the gatekeeper no longer sees it: its redirect now
    // runs on the page itself (SignedInRedirect), and it must still land here.
    for (const route of ['/', '/login', '/signup', '/deletion-requested']) {
      await page.goto(route);
      await expect(page, `${route} must not render to a signed-in reader`).toHaveURL(
        /\/run/
      );
    }

    // Ordering, stated as a test rather than as a comment beside the code: the
    // new deletion-marker gate sits AFTER the signed-out-only bounce, so holding
    // the marker can never let a signed-in reader onto that page. If the two
    // checks are ever reordered, this is what says so.
    await page.context().addCookies([
      { name: 'mc_deletion_notice', value: '1', domain: 'localhost', path: '/deletion-requested' },
    ]);
    await page.goto('/deletion-requested');
    await expect(
      page,
      'a signed-in reader holding the marker must still go to the post-auth home',
    ).toHaveURL(/\/run/);

    // Sign out lives on the Account page (simplify plan, Stage 1: Account is a tab).
    // Activate by keyboard: the control is still a native form POST, so this works
    // pre-hydration and mirrors a keyboard user.
    await page.goto('/account');
    // Its name carries the address it signs out of ("Sign out · Signed in as …").
    const signOut = page.getByRole('button', { name: /^sign out/i });
    await signOut.press('Enter');
    await expect(page).toHaveURL(/\/login/);

    // Session gone → protected route re-gates.
    await page.goto('/results');
    await expect(page).toHaveURL(/\/login\?next=/);
  });
});
