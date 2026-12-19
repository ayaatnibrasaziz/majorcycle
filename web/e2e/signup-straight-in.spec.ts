/**
 * Sign-up without the email step (owner, 2026-12-19).
 *
 * The confirmation link lost about 4 in 10 email sign-ups (7 of 18 since 2 Dec never
 * clicked it; every Google sign-up got in). Supabase's "Confirm email" is now OFF, so a
 * sign-up answers WITH a session and the form takes the reader straight in.
 *
 * The form must stay right whichever way that setting is, because it is a switch in a
 * dashboard and not in this repo:
 *   - a session          → straight to `next` (the Screener by default)
 *   - no session          → "Check your email" (kept, so switching it back on is safe)
 *   - an empty identity list, OR a `user_already_exists` error
 *                         → "You already have an account" (both settings' answer)
 *   - any other error     → its plain-words message, and the form still works
 *
 * The stubs below are our reading of Supabase's replies; the last block asks the REAL
 * Supabase which setting is on and checks the matching behaviour, so the code and the
 * dashboard cannot disagree in silence.
 */
import { randomUUID } from 'node:crypto';

import { createClient } from '@supabase/supabase-js';
import { expect, test, type Page } from '@playwright/test';

import { signUpErrorIsExistingAccount } from '@/lib/authErrors';
import { POST_AUTH_HOME } from '@/lib/url';
import { passCaptchaForTests } from './lib/captcha';
import { HAVE_SERVICE_ROLE } from './lib/throwawayUser';

test.describe('the rule: which sign-up ERRORS mean "this address has an account"', () => {
  test('the code is the contract, and the wording is the fallback', () => {
    // Supabase's real answer with "Confirm email" off (verbatim).
    expect(signUpErrorIsExistingAccount({ code: 'user_already_exists', message: 'User already registered' })).toBe(true);
    expect(signUpErrorIsExistingAccount({ code: 'email_exists', message: 'x' })).toBe(true);
    // An older server sends no code.
    expect(signUpErrorIsExistingAccount({ message: 'User already registered' })).toBe(true);
    expect(signUpErrorIsExistingAccount({ message: 'A user with this email address has already been registered' })).toBe(true);
    // Controls: every other refusal must NOT be read as "exists".
    for (const err of [
      { code: 'weak_password', message: 'Password should be at least 8 characters.' },
      { code: 'over_email_send_rate_limit', message: 'email rate limit exceeded' },
      { code: 'captcha_failed', message: 'captcha protection: request disallowed' },
      { code: 'validation_failed', message: 'Unable to validate email address: invalid format' },
      { code: 'signup_disabled', message: 'Signups not allowed for this instance' },
      { message: '' },
    ]) {
      expect(signUpErrorIsExistingAccount(err), err.message).toBe(false);
    }
    expect(signUpErrorIsExistingAccount(null)).toBe(false);
    expect(signUpErrorIsExistingAccount(undefined)).toBe(false);
  });
});

const NEW_IDENTITY = [{ id: '00000000-0000-0000-0000-000000000000', provider: 'email', identity_data: {} }];

/** A sign-up reply WITH a session: what Supabase sends while "Confirm email" is off. */
function sessionReply(email: string) {
  const now = Math.floor(Date.now() / 1000);
  return {
    access_token: 'stub-access-token',
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: now + 3600,
    refresh_token: 'stub-refresh-token',
    user: {
      id: '00000000-0000-0000-0000-000000000000',
      aud: 'authenticated',
      role: 'authenticated',
      email,
      email_confirmed_at: new Date().toISOString(),
      app_metadata: { provider: 'email', providers: ['email'] },
      user_metadata: {},
      identities: NEW_IDENTITY,
    },
  };
}

/**
 * Events must survive the page CHANGING, so they go to the test process as they
 * happen (captureEvents keeps them in the page, which is gone after the redirect).
 */
async function recordEvents(page: Page) {
  const seen: Array<[string, Record<string, unknown>]> = [];
  await page.exposeBinding('__recordEvent', (_src, name: string, params: Record<string, unknown>) => {
    seen.push([name, params]);
  });
  await page.addInitScript(() => {
    const w = window as unknown as { gtag: (...a: unknown[]) => void; __recordEvent: (...a: unknown[]) => void };
    w.gtag = (...a: unknown[]) => {
      if (a[0] === 'event') w.__recordEvent(a[1], a[2] ?? {});
    };
  });
  return seen;
}

/** Answer the page the form sends us to, so no proxy or server decides the outcome. */
async function catchLanding(page: Page) {
  const landed: string[] = [];
  await page.route(
    (url) => ['localhost', '127.0.0.1'].includes(url.hostname) && url.pathname !== '/signup',
    (route) => {
      if (route.request().resourceType() !== 'document') return route.fallback();
      landed.push(new URL(route.request().url()).pathname + new URL(route.request().url()).search);
      return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><h1>landed</h1>' });
    },
  );
  return landed;
}

async function fillAndSubmit(page: Page, email: string) {
  await page.fill('input#email', email);
  await page.fill('input#password', 'a-long-enough-password');
  await page.getByRole('button', { name: /create free account/i }).click();
}

test.describe('"Confirm email" OFF: a sign-up with a session goes straight in', () => {
  for (const [label, path, expected] of [
    ['no ?next= → the Screener', '/signup', POST_AUTH_HOME],
    ['from "Start 7-day free trial" → step 2 on Account', '/signup?next=%2Faccount', '/account'],
    ['a stock link → that stock', '/signup?next=%2Fstocks%2Fus%2FAAPL', '/stocks/us/AAPL'],
    ['a hostile ?next= → the Screener, never the other site', '/signup?next=https%3A%2F%2Fevil.example', POST_AUTH_HOME],
  ] as const) {
    test(label, async ({ page }) => {
      const events = await recordEvents(page);
      let recoveryDone = 0;
      await page.route('**/auth/v1/signup*', (route) =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionReply('maria@gmail.com')) }),
      );
      await page.route('**/auth/recovery-done', (route) => {
        recoveryDone += 1;
        return route.fulfill({ status: 204, body: '' });
      });
      await page.goto(path);
      const landed = await catchLanding(page);
      await fillAndSubmit(page, 'maria@gmail.com');

      await expect.poll(() => landed, { message: 'the form must leave for `next`' }).toEqual([expected]);
      await expect(page.getByRole('heading', { name: 'landed' })).toBeVisible();
      expect(recoveryDone, 'a stale recovery marker is cleared, as on sign-in').toBe(1);
      expect(events.filter(([n]) => n === 'sign_up' || n === 'check_email')).toEqual([['sign_up', { method: 'email' }]]);
      expect(JSON.stringify(events)).not.toContain('maria');
    });
  }

  test('the button stays busy while the page changes, so nobody presses it twice', async ({ page }) => {
    let calls = 0;
    await page.route('**/auth/v1/signup*', (route) => {
      calls += 1;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(sessionReply('m@gmail.com')) });
    });
    // Hold the landing so the "leaving" moment can be looked at.
    let release!: () => void;
    const held = new Promise<void>((r) => (release = r));
    await page.route('**/auth/recovery-done', async (route) => {
      await held;
      return route.fulfill({ status: 204, body: '' });
    });
    await page.goto('/signup');
    await catchLanding(page);
    await fillAndSubmit(page, 'm@gmail.com');
    const button = page.getByRole('button', { name: /creating account/i });
    await expect(button).toBeDisabled();
    await expect(page.getByRole('heading', { name: /check your email/i })).toHaveCount(0);
    release();
    await expect(page.getByRole('heading', { name: 'landed' })).toBeVisible();
    expect(calls).toBe(1);
  });
});

test.describe('"Confirm email" OFF: the other answers', () => {
  test('an address with an account (a 422 error now) gets "You already have an account"', async ({ page }) => {
    const events = await recordEvents(page);
    await page.route('**/auth/v1/signup*', (route) =>
      route.fulfill({
        status: 422,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'user_already_exists', error_code: 'user_already_exists', msg: 'User already registered' }),
      }),
    );
    await page.goto('/signup?next=%2Faccount');
    await fillAndSubmit(page, 'maria@gmail.com');

    await expect(page.getByRole('heading', { name: /you already have an account/i })).toBeVisible();
    await expect(page.getByRole('main').getByRole('alert')).toHaveCount(0);
    await expect(page.getByRole('link', { name: /sign in instead/i })).toHaveAttribute('href', '/login?next=%2Faccount');
    expect(events.filter(([n]) => n === 'sign_up')).toEqual([]);
    expect(events.filter(([n]) => n === 'form_error').map(([, p]) => p)).toEqual([{ form: 'signup', reason: 'account_exists' }]);

    // And back to the form works, with a fresh try possible.
    await page.getByRole('button', { name: /use another address/i }).click();
    await expect(page.getByRole('button', { name: /create free account/i })).toBeEnabled();
  });

  test('any other refusal stays on the form, in plain words, and can be tried again', async ({ page }) => {
    let calls = 0;
    await page.route('**/auth/v1/signup*', (route) => {
      calls += 1;
      return route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'over_request_rate_limit', msg: 'Request rate limit reached' }),
      });
    });
    await page.goto('/signup');
    await fillAndSubmit(page, 'maria@gmail.com');
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
    await expect(page.getByRole('main').getByRole('alert')).not.toContainText(/over_request_rate_limit/);
    await expect(page.getByRole('heading', { name: /you already have an account/i })).toHaveCount(0);
    await expect(page).toHaveURL(/\/signup$/);
    const button = page.getByRole('button', { name: /create free account/i });
    await expect(button).toBeEnabled();
    await page.fill('input#password', 'a-long-enough-password');
    await button.click();
    await expect.poll(() => calls).toBe(2);
  });
});

/**
 * The owner's decision (2026-12-19) is that Supabase's "Confirm email" stays OFF. It is a
 * switch in a dashboard, not in this repo, so the real checks begin by asserting it: if
 * someone turns it back on, this goes red and says why, instead of the checks below
 * failing in ways that point elsewhere (or sending real confirmation emails to addresses
 * that cannot receive them).
 */
async function expectEmailStepOff(): Promise<void> {
  expect(
    await realAutoconfirm(),
    'Supabase → Authentication → Sign In / Providers → "Confirm email" must be OFF (owner, 2026-12-19)',
  ).toBe(true);
}

/** Is "Confirm email" off on the REAL project? Asked of Supabase, never assumed. */
async function realAutoconfirm(): Promise<boolean> {
  const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
    headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! },
  });
  if (!res.ok) throw new Error(`auth settings: ${res.status}`);
  return Boolean(((await res.json()) as { mailer_autoconfirm?: boolean }).mailer_autoconfirm);
}

test.describe('against the REAL Supabase', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'needs the service-role key to clean up the accounts it makes');
  const admin = () =>
    createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
  const made: string[] = [];
  test.afterAll(async () => {
    const a = admin();
    for (const email of made) {
      const { data } = await a.from('profiles').select('id').eq('email', email).maybeSingle();
      const id = (data as { id?: string } | null)?.id;
      if (id) await a.auth.admin.deleteUser(id);
    }
  });

  test('a new address through the form: straight into the app, or "Check your email" — whichever the setting says', async ({ page }) => {
    await expectEmailStepOff();
    const email = `signup-e2e-${randomUUID().slice(0, 12)}@example.com`;
    made.push(email);
    await passCaptchaForTests(page);
    await page.goto('/signup');
    await page.fill('input#email', email);
    await page.fill('input#password', `E2e!signup-${randomUUID().slice(0, 8)}`);
    await page.getByRole('button', { name: /create free account/i }).click();

    await expect(page).toHaveURL(POST_AUTH_HOME, { timeout: 45_000 });
    // A real session on a brand-new account: the first-login window, not a sign-in page.
    await expect(page.getByRole('heading', { name: /welcome to majorcycle/i })).toBeVisible({ timeout: 30_000 });
    const { data } = await admin().from('profiles').select('acknowledged_disclaimer_at').eq('email', email).single();
    expect((data as { acknowledged_disclaimer_at: string | null }).acknowledged_disclaimer_at).toBeNull();
  });

  test('an account made before the switch, never confirmed, is told how to get in', async ({ page }) => {
    await expectEmailStepOff();
    const email = `unconfirmed-e2e-${randomUUID().slice(0, 12)}@example.com`;
    const password = `E2e!unconf-${randomUUID().slice(0, 8)}`;
    made.push(email);
    // Admin-made with email_confirm false: the state of the 7 who never clicked their
    // link. No email is sent by an admin create.
    const { error } = await admin().auth.admin.createUser({ email, password, email_confirm: false });
    expect(error).toBeNull();
    // Supabase still refuses it with the switch off (measured 2026-12-19: 400
    // email_not_confirmed), so the sign-in page must say what DOES work, not promise a link.
    await passCaptchaForTests(page);
    await page.goto('/login');
    await page.fill('input#email', email);
    await page.fill('input#password', password);
    await page.getByRole('button', { name: /^sign in$/i }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText(/sign up again with the same email/i, { timeout: 30_000 });
    await expect(page.getByRole('main').getByRole('alert')).not.toContainText(/inbox/i);
  });

  test('one of them signing UP again with the same address is not left stuck', async ({ page }) => {
    await expectEmailStepOff();
    const email = `resignup-e2e-${randomUUID().slice(0, 12)}@example.com`;
    made.push(email);
    const { error } = await admin().auth.admin.createUser({ email, password: `E2e!old-${randomUUID().slice(0, 8)}`, email_confirm: false });
    expect(error).toBeNull();
    await passCaptchaForTests(page);
    await page.goto('/signup');
    await page.fill('input#email', email);
    await page.fill('input#password', `E2e!new-${randomUUID().slice(0, 8)}`);
    await page.getByRole('button', { name: /create free account/i }).click();
    // What the sign-in message tells them to do, and it must work: Supabase signs them in
    // with the new password and marks the address confirmed (measured 2026-12-19).
    await expect(page).toHaveURL(POST_AUTH_HOME, { timeout: 45_000 });
    await expect(page.getByRole('heading', { name: /welcome to majorcycle/i })).toBeVisible({ timeout: 30_000 });
    const { data: users } = await admin().from('profiles').select('id').eq('email', email).single();
    const { data: u } = await admin().auth.admin.getUserById((users as { id: string }).id);
    expect(u.user?.email_confirmed_at, 'signing up again confirms the address').toBeTruthy();
  });
});
