/**
 * The "Check your email" screen after an email sign-up (owner-approved design,
 * 2026-12-03 — reference/qa-philippines/design-2026-12-03.html, panel 3b).
 *
 * Two halves:
 *   1. PURE — `inboxFor` maps an address to its provider's inbox, or to NOTHING when we
 *      cannot know it. The negatives matter as much as the positives: a button to the
 *      wrong inbox is worse than none.
 *   2. BROWSER — the screen itself, with Supabase's sign-up and resend endpoints
 *      STUBBED (the real ones send mail): the inbox button, the help every address
 *      gets, the 60-second resend wait, a refused resend, and fixing a typo.
 */
import { expect, test, type Page } from '@playwright/test';

import { RESEND_COOLDOWN_S, SENDER_DOMAIN, elsewhereFolders, inboxFor, inboxProvider } from '@/lib/emailInbox';
import { signUpFoundExistingAccount } from '@/lib/authErrors';

import { passCaptchaForTests } from './lib/captcha';
import { captureEvents } from './lib/captureEvents';
import { HAVE_SERVICE_ROLE, createThrowawayUser, type ThrowawayUser } from './lib/throwawayUser';

test.describe('which inbox an address belongs to', () => {
  test('the big providers get their own inbox', () => {
    const cases: Array<[string, string]> = [
      ['maria@gmail.com', 'Open Gmail'],
      ['Maria@GMail.com', 'Open Gmail'],
      ['maria@googlemail.com', 'Open Gmail'],
      ['maria@yahoo.com', 'Open Yahoo Mail'],
      ['maria@yahoo.com.ph', 'Open Yahoo Mail'],
      ['maria@yahoo.co.uk', 'Open Yahoo Mail'],
      ['maria@ymail.com', 'Open Yahoo Mail'],
      ['maria@outlook.com', 'Open Outlook'],
      ['maria@hotmail.com', 'Open Outlook'],
      ['maria@hotmail.co.uk', 'Open Outlook'],
      ['maria@live.com', 'Open Outlook'],
      ['maria@msn.com', 'Open Outlook'],
      ['maria@icloud.com', 'Open iCloud Mail'],
      ['maria@me.com', 'Open iCloud Mail'],
      ['maria@proton.me', 'Open Proton Mail'],
      ['maria@pm.me', 'Open Proton Mail'],
    ];
    for (const [addr, label] of cases) {
      const inbox = inboxFor(addr);
      expect(inbox?.label, addr).toBe(label);
      expect(inbox!.url, addr).toMatch(/^https:\/\//);
    }
    // Gmail's link searches for OUR email, wherever Gmail filed it.
    expect(inboxFor('maria@gmail.com')!.url).toContain(`from%3A${SENDER_DOMAIN}`);
  });

  test('anything we cannot be sure of gets NO button', () => {
    for (const addr of [
      'maria@acmecorp.ph', // a work address
      'maria@up.edu.ph', // a school
      'maria@notgmail.com', // a look-alike
      'maria@gmail.com.evil.io', // gmail.com is not the domain here
      'maria@yahoo.example.org', // nor is yahoo
      'maria@mail.yahoo', // no country ending
      'maria@live.example.com',
      'no-at-sign',
      '@gmail.com',
      '',
    ]) {
      expect(inboxFor(addr), addr).toBeNull();
    }
  });

  test('Analytics hears the provider’s short name, never the address', () => {
    expect(inboxProvider('maria@gmail.com')).toBe('gmail');
    expect(inboxProvider('maria@yahoo.com.ph')).toBe('yahoo');
    expect(inboxProvider('maria@acmecorp.ph')).toBe('other');
    for (const a of ['maria@gmail.com', 'maria@acmecorp.ph', 'x@pm.me']) {
      expect(inboxProvider(a)).not.toContain('@');
      expect(inboxProvider(a)).not.toContain('maria');
    }
  });

  test('where else to look is named the way each provider names it', () => {
    expect(elsewhereFolders(inboxFor('a@gmail.com'))).toBe('Spam or Promotions');
    expect(elsewhereFolders(inboxFor('a@yahoo.com'))).toBe('Spam');
    expect(elsewhereFolders(inboxFor('a@outlook.com'))).toBe('Spam or Junk');
    expect(elsewhereFolders(null)).toBe('Spam or Junk');
  });
});

/** Stub sign-up (confirmation-required shape) and count + answer resends. */
async function stubAuth(page: Page, resend: { status: number; body: object }) {
  const resends: Array<Record<string, unknown>> = [];
  await page.route('**/auth/v1/signup*', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        id: '00000000-0000-0000-0000-000000000000',
        aud: 'authenticated',
        role: '',
        email: 'x',
        confirmation_sent_at: new Date().toISOString(),
        app_metadata: {},
        user_metadata: {},
        identities: [
          // A NEW account carries its email identity. An EMPTY list is Supabase's
          // "this address already has an account" answer (signUpFoundExistingAccount).
          { id: '00000000-0000-0000-0000-000000000000', provider: 'email', identity_data: {} },
        ],
      }),
    }),
  );
  await page.route('**/auth/v1/resend*', (route) => {
    resends.push(route.request().postDataJSON() as Record<string, unknown>);
    return route.fulfill({ status: resend.status, contentType: 'application/json', body: JSON.stringify(resend.body) });
  });
  return resends;
}

async function signUp(page: Page, email: string) {
  await page.goto('/signup');
  await page.fill('input#email', email);
  await page.fill('input#password', 'a-long-enough-password');
  await page.getByRole('button', { name: /create free account/i }).click();
  await expect(page.getByRole('heading', { name: /check your email/i })).toBeVisible();
}

const resendButton = (page: Page) => page.getByRole('button', { name: /resend the email/i });

test.describe('the "Check your email" screen', () => {
  test.beforeEach(async ({ page }) => {
    await passCaptchaForTests(page);
  });

  test('a Gmail address gets a button straight to Gmail, opening in a new tab', async ({ page, context }) => {
    const events = await captureEvents(page);
    // The button really opens Gmail in a new tab; answer it locally instead.
    await context.route('https://mail.google.com/**', (r) => r.fulfill({ status: 200, body: 'inbox' }));
    await stubAuth(page, { status: 200, body: {} });
    await signUp(page, 'maria@gmail.com');
    const open = page.getByTestId('open-inbox');
    await expect(open).toBeVisible();
    await expect(open).toContainText('Open Gmail');
    await expect(open).toHaveAttribute('href', inboxFor('maria@gmail.com')!.url);
    await expect(open).toHaveAttribute('target', '_blank');
    await expect(open).toHaveAttribute('rel', /noopener/);
    await expect(page.getByText('Spam or Promotions')).toBeVisible();
    await expect(page.getByText(/Confirm your MajorCycle email/)).toBeVisible();

    const popup = context.waitForEvent('page');
    await open.click();
    await (await popup).close();
    const seen = (await events()).filter(([n]) => n === 'check_email').map(([, p]) => p);
    expect(seen).toEqual([
      { step: 'shown', provider: 'gmail' },
      { step: 'open_inbox', provider: 'gmail' },
    ]);
    // Never the address, in any event at all.
    expect(JSON.stringify(await events())).not.toContain('maria');
  });

  test('a work address gets no button, and the same help', async ({ page }) => {
    await stubAuth(page, { status: 200, body: {} });
    await signUp(page, 'maria@acmecorp.ph');
    await expect(page.getByTestId('open-inbox')).toHaveCount(0);
    await expect(page.getByText(/open your email app/i)).toBeVisible();
    await expect(page.getByText('Spam or Junk')).toBeVisible();
    await expect(resendButton(page)).toBeVisible();
    await expect(page.getByRole('button', { name: /wrong address/i })).toBeVisible();
  });

  test('resend waits a minute, then sends the SAME address and starts the wait again', async ({ page }) => {
    const events = await captureEvents(page);
    await page.clock.install();
    const resends = await stubAuth(page, { status: 200, body: {} });
    await signUp(page, 'maria@yahoo.com.ph');
    await expect(page.getByTestId('open-inbox')).toContainText('Open Yahoo Mail');

    // The email has only just gone out: Supabase would refuse a second one.
    await expect(resendButton(page)).toBeDisabled();
    await expect(resendButton(page)).toContainText(/in \d+s/);

    await page.clock.runFor((RESEND_COOLDOWN_S + 1) * 1000);
    await expect(resendButton(page)).toBeEnabled();
    await expect(resendButton(page)).toHaveText('Resend the email');

    await resendButton(page).click();
    await expect(page.getByText(/sent again/i)).toBeVisible();
    expect(resends).toHaveLength(1);
    expect(resends[0]).toMatchObject({ type: 'signup', email: 'maria@yahoo.com.ph' });
    // And it cannot be pressed again straight away.
    await expect(resendButton(page)).toBeDisabled();
    const steps = (await events()).filter(([n]) => n === 'check_email').map(([, p]) => p['step']);
    expect(steps).toEqual(['shown', 'resend']);
  });

  test('a refused resend says why in plain words, not Supabase’s', async ({ page }) => {
    await page.clock.install();
    await stubAuth(page, {
      status: 429,
      body: {
        code: 429,
        error_code: 'over_email_send_rate_limit',
        msg: 'For security purposes, you can only request this after 42 seconds.',
      },
    });
    await signUp(page, 'maria@gmail.com');
    await page.clock.runFor((RESEND_COOLDOWN_S + 1) * 1000);
    await resendButton(page).click();
    const err = page.locator('[aria-live="polite"]').filter({ hasText: /./ }).last();
    await expect(err).toBeVisible();
    await expect(err).not.toContainText('For security purposes');
    await expect(page.getByText(/sent again/i)).toHaveCount(0);
  });

  test('"Wrong address?" goes back to the form with the address kept and the button working', async ({ page }) => {
    await stubAuth(page, { status: 200, body: {} });
    const events = await captureEvents(page);
    await signUp(page, 'maria@gmial.com');
    await page.getByRole('button', { name: /wrong address/i }).click();
    // A typo'd domain is "other", and the step is recorded.
    expect((await events()).filter(([n]) => n === 'check_email').map(([, p]) => p)).toEqual([
      { step: 'shown', provider: 'other' },
      { step: 'change_address', provider: 'other' },
    ]);
    await expect(page.locator('input#email')).toHaveValue('maria@gmial.com');
    await expect(page.locator('input#password')).toHaveValue('');
    // Control: the submit button is live again, not stuck "creating".
    await page.fill('input#email', 'maria@gmail.com');
    await page.fill('input#password', 'a-long-enough-password');
    await expect(page.getByRole('button', { name: /create free account/i })).toBeEnabled();
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.getByText('maria@gmail.com')).toBeVisible();
  });
});

/**
 * An address that ALREADY has an account (owner, 2026-12-04: "fix it"). Supabase
 * answers success with an empty identity list and sends nothing, so "Check your email"
 * would promise an email that never comes.
 */
test.describe('signing up with an address that already has an account', () => {
  test('the rule: only an EMPTY identity list means "exists"', () => {
    expect(signUpFoundExistingAccount({ identities: [] })).toBe(true);
    expect(signUpFoundExistingAccount({ identities: [{ provider: 'email' }] })).toBe(false);
    // Cannot tell → the ordinary screen, never a claim about the address.
    expect(signUpFoundExistingAccount({})).toBe(false);
    expect(signUpFoundExistingAccount({ identities: null })).toBe(false);
    expect(signUpFoundExistingAccount(null)).toBe(false);
    expect(signUpFoundExistingAccount(undefined)).toBe(false);
  });

  test('says so, sends no "sign_up", and offers sign-in and a reset', async ({ page }) => {
    await passCaptchaForTests(page);
    const events = await captureEvents(page);
    await page.route('**/auth/v1/signup*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: '00000000-0000-0000-0000-000000000000',
          aud: 'authenticated',
          role: '',
          email: 'maria@gmail.com',
          app_metadata: {},
          user_metadata: {},
          identities: [],
        }),
      }),
    );
    await page.goto('/signup?next=%2Fstocks%2Fus%2FAAPL');
    await page.fill('input#email', 'maria@gmail.com');
    await page.fill('input#password', 'a-long-enough-password');
    await page.getByRole('button', { name: /create free account/i }).click();

    await expect(page.getByRole('heading', { name: /you already have an account/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /check your email/i })).toHaveCount(0);
    await expect(page.getByTestId('account-exists')).toContainText('maria@gmail.com');
    await expect(page.getByRole('link', { name: /sign in instead/i })).toHaveAttribute(
      'href',
      '/login?next=%2Fstocks%2Fus%2FAAPL',
    );
    await expect(page.getByRole('link', { name: /reset it/i })).toHaveAttribute('href', '/reset-password');

    const seen = await events();
    expect(seen.filter(([n]) => n === 'sign_up' || n === 'check_email')).toEqual([]);
    expect(seen.filter(([n]) => n === 'form_error').map(([, p]) => p)).toEqual([
      { form: 'signup', reason: 'account_exists' },
    ]);
    expect(JSON.stringify(seen)).not.toContain('maria');

    // A different address goes back to the form, email still there to correct.
    await page.getByRole('button', { name: /use another address/i }).click();
    await expect(page.locator('input#email')).toHaveValue('maria@gmail.com');
    await expect(page.locator('input#password')).toHaveValue('');
  });
});

/** The same, against the REAL Supabase: the stub above is only our guess at its reply. */
test.describe('against the real Supabase', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'needs the service-role key to make a throwaway account');
  let user: ThrowawayUser;
  test.beforeAll(async () => {
    user = await createThrowawayUser('exists');
  });
  test.afterAll(async () => {
    await user?.remove();
  });

  test('an existing confirmed account gets "already have an account", not "check your email"', async ({ page }) => {
    await passCaptchaForTests(page);
    await page.goto('/signup');
    await page.fill('input#email', user.email);
    await page.fill('input#password', 'a-different-long-password');
    await page.getByRole('button', { name: /create free account/i }).click();
    await expect(page.getByRole('heading', { name: /you already have an account/i })).toBeVisible({ timeout: 30_000 });
  });
});
