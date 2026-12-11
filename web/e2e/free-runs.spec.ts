import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

import {
  FREE_RUN_HEADER,
  FREE_RUN_WINDOW_MINUTES,
  FREE_SCREENER_RUNS,
  freeRunTicketValid,
  freeRunsLeft,
  looksLikeTicket,
  mayUseFreeRuns,
} from '@/lib/freeRuns';
import { HAVE_SERVICE_ROLE, createThrowawayUser, type ThrowawayUser } from './lib/throwawayUser';
import { captureEvents } from './lib/captureEvents';
import { signInAs } from './lib/session';
import { pickMagnificentSeven, runButton } from './lib/screener';

/**
 * Three free screener runs for a free account (owner, 2026-12-04; lib/freeRuns.ts).
 *
 * What would go wrong silently:
 *   • the browser could mint its own screens (the count must live in the database, and
 *     the proxy must accept only a ticket the database issued, to THIS reader, recently);
 *   • the number on screen and the number enforced could drift apart (11c-v);
 *   • "let free readers in" could be satisfied by letting EVERYONE in — so every refusal
 *     below sits next to a control that the real path still works.
 */

const ANALYZE = '/api/analyze-dev';
const BODY = { tickers: ['AAPL'], preset: 'medium' };

test.describe('the rule', () => {
  test('the number on screen is the number the database enforces', () => {
    const sql = readFileSync(
      join(__dirname, '..', '..', 'supabase', 'migrations', '20261204000000_free_screener_runs.sql'),
      'utf8',
    );
    const m = /if v_used >= (\d+) then/.exec(sql);
    expect(m, 'the migration states its limit').not.toBeNull();
    expect(Number(m![1])).toBe(FREE_SCREENER_RUNS);
  });

  test('a ticket is good for its window and no longer', () => {
    const now = Date.parse('2026-12-04T10:00:00Z');
    const ago = (min: number) => new Date(now - min * 60_000).toISOString();
    expect(freeRunTicketValid(ago(0), now)).toBe(true);
    expect(freeRunTicketValid(ago(FREE_RUN_WINDOW_MINUTES - 1), now)).toBe(true);
    expect(freeRunTicketValid(ago(FREE_RUN_WINDOW_MINUTES + 1), now)).toBe(false);
    expect(freeRunTicketValid(ago(-30), now), 'a date in the future').toBe(false);
    expect(freeRunTicketValid(null, now)).toBe(false);
    expect(freeRunTicketValid('not a date', now)).toBe(false);
  });

  test('who may use them, and how many are left', () => {
    const base = { entitled: false, billingBlocked: false, profileUnreadable: false };
    expect(mayUseFreeRuns(base), 'a new account, or a past plan or trial').toBe(true);
    expect(mayUseFreeRuns({ ...base, entitled: true })).toBe(false);
    expect(mayUseFreeRuns({ ...base, billingBlocked: true }), 'a dispute lock').toBe(false);
    expect(mayUseFreeRuns({ ...base, profileUnreadable: true }), 'fail closed').toBe(false);
    expect(freeRunsLeft(0)).toBe(FREE_SCREENER_RUNS);
    expect(freeRunsLeft(FREE_SCREENER_RUNS + 5)).toBe(0);
    expect(looksLikeTicket('6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f')).toBe(true);
    expect(looksLikeTicket("x' or 1=1")).toBe(false);
    expect(looksLikeTicket(null)).toBe(false);
  });
});

test.describe('a free account, end to end', () => {
  test.skip(!HAVE_SERVICE_ROLE, 'needs SUPABASE_SERVICE_ROLE_KEY to make throwaway accounts');
  test.describe.configure({ mode: 'serial' });

  let reader: ThrowawayUser;
  let stranger: ThrowawayUser;
  let unlucky: ThrowawayUser;
  let held: ThrowawayUser;

  test.beforeAll(async () => {
    reader = await createThrowawayUser('freeruns');
    stranger = await createThrowawayUser('freeruns-other');
    unlucky = await createThrowawayUser('freeruns-failed');
    held = await createThrowawayUser('freeruns-held', {
      subscription_status: 'active',
      billing_blocked: true,
    });
  });
  test.afterAll(async () => {
    await reader?.remove();
    await stranger?.remove();
    await unlucky?.remove();
    await held?.remove();
  });

  test('the card offers the screener, the screen runs, and one free screen is used', async ({
    page,
  }) => {
    test.setTimeout(420_000);
    const events = await captureEvents(page);
    await signInAs(page, reader.email, reader.password);
    // Sign-in lands on the Screener; the "New here?" card is on Stocks.
    await page.goto('/stocks');

    const card = page.getByTestId('start-here');
    await expect(card.getByRole('link', { name: /try it free/i })).toHaveAttribute('href', '/run');

    // The menu LINKS to the Screener for every reader (simplify plan, Stage 1).
    const nav = page.getByRole('navigation', { name: 'Main' }).first();
    await expect(nav.getByRole('link', { name: 'Screener' })).toHaveAttribute('href', '/run');

    await page.goto('/run');
    await expect(page.locator('[data-free-runs]')).toHaveAttribute('data-free-runs', '3');
    // Under the button: what a tap will use, before it is used.
    await expect(page.locator('[data-free-note]')).toContainText(`Uses 1 of your ${FREE_SCREENER_RUNS} free screens`);
    await pickMagnificentSeven(page);
    await runButton(page).click();
    await expect(page.locator('[data-free-runs]')).toHaveAttribute('data-free-runs', '2');
    await expect(
      page.getByRole('button', { name: /view (full|partial) results/i }),
      'the free screen never finished',
    ).toBeVisible({ timeout: 300_000 });

    const { count } = await reader.admin
      .from('free_screener_runs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', reader.id);
    expect(count).toBe(1);

    // What analytics heard (lib/analytics.ts, 2026-12-05): the basket picked, a FREE run
    // built from it with two left, and how it ended. Counts and labels only.
    const sent = await events();
    const one = (name: string) => sent.filter(([n]) => n === name).map(([, p]) => p);
    expect(one('select_basket')).toContainEqual({ basket: 'mag7' });
    expect(one('run_screen')).toEqual([
      { tickers: 7, preset: 'medium', built_from: 'basket_mag7', free: true, free_left: 2, reused: false, source: 'direct' },
    ]);
    const [finished] = one('screen_finished');
    expect(finished).toMatchObject({ outcome: 'complete', tickers: 7, free: true, preset: 'medium' });
    expect(finished!['results']).toBeGreaterThan(0);
    expect(JSON.stringify(sent), 'no ticker list reaches analytics').not.toContain('"AAPL"');

    // The results page is open to a reader who has used a free screen.
    await page.goto('/results');
    // ⚠️ Since the simplify plan's Stage 3 a refused /results REDIRECTS to /run rather
    // than showing a lock, so "no lock text" would pass on a refusal too. Assert the
    // page stayed, and that it is the results page.
    await expect(page).toHaveURL(/\/results$/);
    await expect(page.locator('[data-results-list], .results-empty').first()).toBeVisible({ timeout: 30_000 });
  });

  test('the gate takes only a ticket the database issued to THIS reader, recently', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await signInAs(page, reader.email, reader.password);
    const post = (ticket?: string) =>
      page.request.post(ANALYZE, {
        data: BODY,
        headers: ticket ? { [FREE_RUN_HEADER]: ticket } : {},
        maxRedirects: 0,
      });

    expect((await post()).status(), 'no ticket').toBe(402);
    expect((await post('6f1c2b8e-1d2a-4c3b-9e8f-0a1b2c3d4e5f')).status(), 'a made-up ticket').toBe(402);

    const insert = async (userId: string, startedAt: string) => {
      const { data, error } = await reader.admin
        .from('free_screener_runs')
        .insert({ user_id: userId, ticker_count: 1, started_at: startedAt })
        .select('id')
        .single();
      if (error) throw new Error(error.message);
      return data.id as string;
    };
    const now = new Date().toISOString();
    const someoneElses = await insert(stranger.id, now);
    expect((await post(someoneElses)).status(), "another reader's ticket").toBe(402);
    const stale = await insert(reader.id, new Date(Date.now() - 2 * FREE_RUN_WINDOW_MINUTES * 60_000).toISOString());
    expect((await post(stale)).status(), 'a ticket past its window').toBe(402);

    // CONTROL: the reader's own fresh ticket passes.
    const fresh = await insert(reader.id, now);
    expect((await post(fresh)).status(), "the reader's own ticket").toBe(200);
  });

  test('the database refuses a fourth, and the lock returns', async ({ page }) => {
    // The reader now holds 3 rows of their own (1 real run + 2 inserted above): all used.
    await signInAs(page, reader.email, reader.password);

    // Ask the database AS the reader. A password grant from here is refused (Supabase's
    // human check is on), so reuse the session the browser already holds: Supabase's
    // cookie is `base64-` + the session JSON, possibly split into `.0`, `.1` chunks.
    const cookies = (await page.context().cookies())
      .filter((c) => /^sb-.+-auth-token(\.\d+)?$/.test(c.name))
      .sort((x, y) => x.name.localeCompare(y.name));
    const raw = cookies.map((c) => c.value).join('');
    const session = JSON.parse(Buffer.from(raw.replace(/^base64-/, ''), 'base64url').toString('utf8'));
    const { createClient } = await import('@supabase/supabase-js');
    const client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${session.access_token}` } },
      },
    );
    const { data, error } = await client.rpc('start_free_screener_run', { p_ticker_count: 7 });
    expect(error).toBeNull();
    expect(data, 'a fourth free screen').toBeNull();

    // The newest of them started moments ago, so it may still be running: /run stays
    // the screener (a lock mid-run would hide "View results"), with nothing left to run.
    await page.goto('/run');
    await expect(page.locator('[data-free-runs="0"]')).toBeVisible();
    // Nothing left to run: the button is the way to subscribe, and says so above it.
    await expect(page.locator('[data-no-free-screens]')).toBeVisible();
    await expect(page.getByRole('button', { name: /^Run Analysis/ })).toHaveCount(0);

    // Once every screen is past its window, the lock returns.
    const { error: ageError } = await reader.admin
      .from('free_screener_runs')
      .update({ started_at: new Date(Date.now() - 2 * FREE_RUN_WINDOW_MINUTES * 60_000).toISOString() })
      .eq('user_id', reader.id);
    expect(ageError).toBeNull();
    const events = await captureEvents(page);
    await page.goto('/run');
    await expect(page.getByText(`You have used your ${FREE_SCREENER_RUNS} free screens`)).toBeVisible();
    await expect
      .poll(async () => (await events()).filter(([n]) => n === 'view_paywall').map(([, p]) => p))
      .toContainEqual({ feature: 'Run Analysis', location: 'page', reason: 'no_subscription', free_used: 3 });
    // The Screener tab still opens the page, which says why and what to do.
    const nav = page.getByRole('navigation', { name: 'Main' }).first();
    await expect(nav.getByRole('link', { name: 'Screener' })).toHaveAttribute('href', '/run');
    // The setup stays (simplify plan, Stage 2: nothing premium is on it), and the one
    // button opens the subscribe window instead of running.
    await expect(page.getByRole('button', { name: /^Run Analysis/ })).toHaveCount(0);
    await runButton(page).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    // So does "Re-run" on their last screen: it answered with NOTHING until 2026-12-11,
    // because the run it starts refuses quietly with no screens left.
    const rerun = page.locator('[data-last-analysis]').getByRole('button', { name: 'Re-run' });
    await expect(rerun).toBeVisible({ timeout: 30_000 });
    await rerun.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    // Their results stay theirs.
    await page.goto('/results');
    // ⚠️ Since the simplify plan's Stage 3 a refused /results REDIRECTS to /run rather
    // than showing a lock, so "no lock text" would pass on a refusal too. Assert the
    // page stayed, and that it is the results page.
    await expect(page).toHaveURL(/\/results$/);
    await expect(page.locator('[data-results-list], .results-empty').first()).toBeVisible({ timeout: 30_000 });
    // And the card falls back to the worked example.
    await page.goto('/stocks');
    const showMe = page.getByTestId('start-here').getByRole('button', { name: /^Show me/ });
    await expect(showMe).toBeVisible({ timeout: 30_000 });
    await showMe.click();
    await expect(page.getByRole('dialog').getByTestId('upgrade-example')).toHaveAttribute(
      'data-example',
      'overall',
    );
  });

  test('a free screen that produced NOTHING is not counted against the reader', async ({ page }) => {
    test.setTimeout(420_000);
    const events = await captureEvents(page);
    await signInAs(page, unlucky.email, unlucky.password);
    const count = async () =>
      (
        await unlucky.admin
          .from('free_screener_runs')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', unlucky.id)
      ).count;

    // Every request of the first screen fails.
    await page.route(`**${ANALYZE}`, (route) => route.fulfill({ status: 500, body: '{}' }));
    await page.goto('/run');
    await pickMagnificentSeven(page);
    await runButton(page).click();
    await expect(page.getByText(/this run does not use another/i)).toBeVisible({ timeout: 300_000 });
    expect(await count(), 'the failed screen took one ticket').toBe(1);
    await expect(page.locator('[data-free-runs]')).toHaveAttribute('data-free-runs', '2');

    // The next one works, on the SAME ticket: still one row, and the spare is gone.
    await page.unroute(`**${ANALYZE}`);
    // A screen that scored nothing says so ABOVE the button, which stays to run again.
    await expect(page.getByText('No stocks could be analysed')).toBeVisible();
    await runButton(page).click();
    await expect(
      page.getByRole('button', { name: /view (full|partial) results/i }),
    ).toBeVisible({ timeout: 300_000 });
    expect(await count(), 'the retry must not take a second ticket').toBe(1);
    await expect(page.locator('[data-free-runs]')).toHaveAttribute('data-free-runs', '2');

    // Analytics saw the empty screen, the ticket kept, and the retry REUSING it.
    const sent = await events();
    const one = (name: string) => sent.filter(([n]) => n === name).map(([, p]) => p);
    expect(one('screen_finished').map((p) => p['outcome'])).toEqual(['empty', 'complete']);
    expect(one('free_screen')).toEqual([{ step: 'kept_for_next' }]);
    expect(one('run_screen').map((p) => [p['free_left'], p['reused']])).toEqual([
      [2, false],
      [2, true],
    ]);
  });

  test('an account on hold for a disputed payment gets no card and no free screens', async ({ page }) => {
    await signInAs(page, held.email, held.password);
    await page.goto('/stocks');
    await expect(page.locator('main')).toBeVisible();
    await expect(page.getByText(/your account is on hold/i).first()).toBeVisible();
    await expect(page.getByTestId('start-here')).toHaveCount(0);
    await page.goto('/run');
    await expect(page.locator('[data-free-runs]')).toHaveCount(0);
    await expect(page.locator('[data-run-dock]')).toHaveCount(0);
  });

  test('an anonymous caller cannot start one at all', async () => {
    const { createClient } = await import('@supabase/supabase-js');
    const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
      auth: { persistSession: false },
    });
    const { error } = await anon.rpc('start_free_screener_run', { p_ticker_count: 1 });
    expect(error?.message ?? '').toMatch(/permission denied/i);
  });
});
