import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { expect, test, type Page } from '@playwright/test';
import { adoptEarlyInput } from '../lib/useHydrated';
import { HAVE_E2E_CREDENTIALS, signIn } from './lib/session';
import { passCaptchaForTests } from './lib/captcha';

// Once Supabase enforces the human check, a test's form submission must carry
// admin credentials to be let through — see e2e/lib/captcha.ts.
test.beforeEach(async ({ page }) => {
  await passCaptchaForTests(page);
});

/**
 * Layer H4, 2026-09-19 — a reader on a slow connection must not lose what they typed.
 * Covers every form that takes typing (owner: all seven, one mechanism —
 * `lib/useHydrated.ts`); the set-new-password page is the one not driven here,
 * because it only renders inside a password-recovery session.
 *
 * Found by the cross-browser run: in WebKit every signed-in test failed at sign-in,
 * because WebKit's dev server hydrates slowly enough that Playwright typed into the
 * form before React owned it. Reproduced in all three engines with the scripts
 * delayed, so it was never an engine difference — WebKit just landed in a window
 * every engine has. Measured on the live `/login`: ~2.9s on slow 4G, ~6s on 3G.
 *
 * Two failures, both now asserted:
 *  1. press before the scripts arrive → native submit → the page RELOADS, typing gone;
 *  2. type early, press after → React wrote its empty state back over the boxes and
 *     sent an EMPTY email.
 *
 * ⚠️ The auth request is INTERCEPTED and answered here, never sent: this is about
 * what the form hands over, and a real sign-up would create an account per run.
 */

const TYPED = 'early-typist@example.com';
const SCRIPT_DELAY_MS = 3_000;

/** Every script arrives late — the slow phone connection, simulated. */
async function slowScripts(page: Page) {
  await page.route('**/_next/static/**/*.js', async (route) => {
    await new Promise((r) => setTimeout(r, SCRIPT_DELAY_MS));
    await route.continue();
  });
}

/** Capture what the form sends to Supabase, and answer with a refusal. */
function captureAuth(page: Page): { sent: string[] } {
  const box = { sent: [] as string[] };
  void page.route('**/auth/v1/**', async (route) => {
    const body = route.request().postData() ?? '';
    try {
      box.sent.push((JSON.parse(body) as { email?: string }).email ?? '');
    } catch {
      box.sent.push('');
    }
    await route.fulfill({
      status: 400,
      contentType: 'application/json',
      body: JSON.stringify({ code: 400, error_code: 'probe', msg: 'Invalid login credentials' }),
    });
  });
  return box;
}

for (const form of [
  { path: '/login', button: /^sign in$/i, password: 'not-a-real-password' as string | null },
  { path: '/signup', button: /^create free account$/i, password: 'not-a-real-password-1' },
  { path: '/reset-password', button: /^send reset link$/i, password: null },
]) {
  test.describe(`${form.path} on a slow connection`, () => {
    test('the button cannot be pressed before the page is ready', async ({ page }) => {
      await slowScripts(page);
      await page.goto(form.path, { waitUntil: 'domcontentloaded' });
      // The form is on screen, the scripts are not — the window a reader can land in.
      await expect(page.locator('input#email')).toBeVisible();
      await expect(
        page.getByRole('button', { name: form.button }),
        'the submit button is live before React owns the form — a press here reloads the page and wipes what was typed',
      ).toBeDisabled();
      // CONTROL: it does become pressable, or "disabled" would pass by breaking the form.
      await expect(page.getByRole('button', { name: form.button })).toBeEnabled({
        timeout: 30_000,
      });
    });

    test('what was typed before the page was ready is what gets sent', async ({ page }) => {
      await slowScripts(page);
      const auth = captureAuth(page);
      await page.goto(form.path, { waitUntil: 'domcontentloaded' });
      await page.fill('input#email', TYPED);
      if (form.password) await page.fill('input#password', form.password);

      const button = page.getByRole('button', { name: form.button });
      await expect(button).toBeEnabled({ timeout: 30_000 });
      await button.click();

      await expect.poll(() => auth.sent.length, { message: 'the form never sent anything' }).toBeGreaterThan(0);
      expect(auth.sent[0], 'the form sent something other than what the reader typed').toBe(TYPED);
      // And the boxes still show it — the old defect emptied them in front of the reader.
      await expect(page.locator('input#email')).toHaveValue(TYPED);
    });
  });
}

/**
 * H4 audit, 2026-09-19 — the two gaps the first pass left, both in `ProfileForm`.
 *
 * (i) Its Save button relied on `!dirty` alone, and with a suggested country the form
 * is dirty in the SERVER html — every new reader on the live site — so Save was live
 * before the page was ready. The browser test above could not see it: the E2E account
 * has a saved country. So this reads the SOURCE, and it is derived rather than listed:
 * every component that handles its own submit must hold its button on `useHydrated`,
 * including the next one written. (A form posting to a server `action=` is exempt —
 * it works before hydration, which is what React's progressive enhancement is for.)
 */
test('every form that submits in the browser waits for the page to be ready', () => {
  const root = join(__dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.tsx')) files.push(p);
    }
  };
  walk(join(root, 'app'));
  walk(join(root, 'components'));
  // Comments stripped: a sentence explaining the fix must not satisfy the guard (11c-iv).
  const code = (p: string) =>
    readFileSync(p, 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*\/\/.*$/gm, '');

  const forms = files.filter((p) => /onSubmit=/.test(code(p)) && !p.includes('dev-fixtures'));
  expect(forms.length, 'found no forms at all — the walk is broken').toBeGreaterThanOrEqual(7);
  const unguarded = forms
    .filter((p) => !/useHydrated\(\)/.test(code(p)) || !/disabled=\{[^}]*!hydrated/.test(code(p)))
    // The one other safe shape: a form that also carries a SERVER action works before the
    // scripts, so an early press is sent rather than lost (the welcome window; its own test,
    // e2e/welcome-window.spec.ts, presses it with JavaScript off).
    .filter((p) => {
      const action = /const \[\w+, (\w+)\] = useActionState\(/.exec(code(p))?.[1];
      return !(action && code(p).includes(`action={${action}}`));
    })
    .map((p) => relative(root, p));
  expect(unguarded, 'a form whose submit button is live before React owns the page').toEqual([]);
});

/**
 * 2026-10-11 — the same defect in a SEARCH box, which the forms rule above cannot see
 * (a live search has no submit). The cross-browser run caught `/request`: "PLSE" typed
 * before hydration sat in the box and no search ever ran. So every text box whose value
 * React controls must adopt early typing, derived from the source like the rule above.
 * Exempt: read-only boxes (nobody types there), and boxes that only exist after a click,
 * by which time React owns the page — named, and the exemption must still match.
 */
test('every text box React controls keeps what was typed before the page was ready', () => {
  const root = join(__dirname, '..');
  const files: string[] = [];
  const walk = (dir: string) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (p.endsWith('.tsx') && !p.includes('dev-fixtures')) files.push(p);
    }
  };
  walk(join(root, 'app'));
  walk(join(root, 'components'));
  // Rendered only once the reader has pressed "+ Add filter".
  const AFTER_A_CLICK = ['components/results/AdvancedFilters.tsx'];

  const boxes: { at: string; ok: boolean }[] = [];
  for (const p of files) {
    const src = readFileSync(p, 'utf8');
    for (const m of src.matchAll(/<(input|Input|textarea)\b[\s\S]*?\/>/g)) {
      const el = m[0];
      if (!/\bvalue=\{/.test(el) || /\breadOnly\b/.test(el)) continue;
      if (/type="(checkbox|radio|file|hidden|range|number)"/.test(el)) continue;
      const rel = relative(root, p).replace(/\\/g, '/');
      const line = src.slice(0, m.index).split('\n').length;
      boxes.push({ at: `${rel}:${line}`, ok: /adoptEarlyInput\(/.test(el) || AFTER_A_CLICK.includes(rel) });
    }
  }
  expect(boxes.length, 'found no text boxes — the walk is broken').toBeGreaterThanOrEqual(15);
  expect(boxes.filter((b) => !b.ok).map((b) => b.at)).toEqual([]);
  for (const f of AFTER_A_CLICK) {
    expect(boxes.some((b) => b.at.startsWith(`${f}:`)), `${f} is exempt but holds no text box`).toBe(true);
  }
});

/**
 * (ii) A `<select>` whose state has no matching option shows its first option and reads
 * `''`, and adopting that blank lit Save on an untouched page and would have erased the
 * saved country (checkout saves the edge country as-is; `XK` is not in `COUNTRIES`).
 * Driven in a real browser element, with the two controls that keep the fix honest.
 */
test('a dropdown that cannot show the saved value is not the reader typing', async ({ page }) => {
  await page.setContent(`
    <select id="s"><option value="">Select…</option><option value="AU">AU</option><option value="FR">FR</option></select>
    <input id="i" />`);
  const adoptSrc = adoptEarlyInput.toString();
  const run = (id: string, state: string, box: string) =>
    page.evaluate(
      ({ src, id, state, box }) => {
        const adopt = new Function(`return (${src})`)() as typeof adoptEarlyInput;
        const el = document.getElementById(id) as HTMLInputElement | HTMLSelectElement;
        el.value = box;
        const seen: string[] = [];
        adopt(state, (v) => seen.push(v))(el);
        return seen;
      },
      { src: adoptSrc, id, state, box },
    );

  // The defect: saved "XK", the dropdown can only show "" — nothing may be adopted.
  expect(await run('s', 'XK', 'XK'), 'an off-list saved country was replaced by a blank').toEqual([]);
  // CONTROL: a real pick made before hydration is still adopted.
  expect(await run('s', 'AU', 'FR')).toEqual(['FR']);
  // CONTROL: typing into a text box is still adopted.
  expect(await run('i', '', 'typed@example.com')).toEqual(['typed@example.com']);
  // CONTROL: box and state agree → nothing happens (the after-hydration case).
  expect(await run('s', 'AU', 'AU')).toEqual([]);
});

test.describe('/account on a slow connection', () => {
  test.skip(!HAVE_E2E_CREDENTIALS, 'set E2E_EMAIL + E2E_PASSWORD to run');

  test('a name typed before the page is ready is kept, and the other buttons wait', async ({ page }) => {
    test.setTimeout(120_000);
    await signIn(page);
    await slowScripts(page);
    await page.goto('/account', { waitUntil: 'domcontentloaded' });

    // The Profile row is a native <details> (simplify plan, Stage 4), so it opens with
    // no JavaScript — which is exactly the moment this test is about.
    await page.locator('#profile > summary').click({ timeout: 30_000 });
    const name = page.locator('input#displayName');
    await expect(name).toBeVisible({ timeout: 30_000 });
    // Before React owns the page: the buttons that SEND must not be pressable. They sit
    // in closed rows of the list, so they are looked up with the hidden ones included.
    const sendInvite = page.getByRole('button', { name: /^send invite$/i, includeHidden: true });
    await expect(sendInvite).toBeDisabled();
    await expect(page.getByRole('button', { name: /update password|change password/i, includeHidden: true })).toBeDisabled();

    const typed = `Early ${Date.now() % 100000}`;
    await name.fill(typed);

    // Once ready, the form must KNOW about the typing: "Save changes" becomes
    // pressable only when React's state differs from what is saved — which is
    // exactly what was lost before (the box showed the name, the form did not).
    await expect(sendInvite).toBeEnabled({ timeout: 30_000 });
    await expect(
      page.getByRole('button', { name: /^save changes$/i }),
      'the name typed before the page was ready never reached the form',
    ).toBeEnabled();
    await expect(name).toHaveValue(typed);
  });
});
