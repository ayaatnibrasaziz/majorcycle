import { test, expect, type APIRequestContext } from '@playwright/test';
import Stripe from 'stripe';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';

/**
 * F3 Stripe webhook — contract tests (plan §14). No network to Stripe: each event
 * JSON is signed with the webhook secret via `generateTestHeaderString`, POSTed to
 * /api/stripe/webhook, and the resulting `profiles` row is asserted with the
 * service-role client. Covers the event→DB mapping, idempotency (same id twice ⇒
 * one effect), and bad-signature rejection. Runs only when the Stripe + Supabase
 * service creds are present (skips cleanly otherwise, like the auth/account suites).
 *
 * Creates its OWN throwaway auth user + profiles row in beforeAll and deletes it in
 * afterAll, so it never touches the shared login account — the account and webhook
 * suites can run fully in parallel without contending on one row. Billing columns
 * are service-role-only, so only this admin client (never a browser) writes them.
 */

const WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET;
const SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;

const BILLING_COLUMNS =
  'subscription_status, subscription_plan, subscription_currency, ' +
  'stripe_subscription_id, stripe_customer_id, cancel_at_period_end, ' +
  'trial_ends_at, current_period_end, grace_until, trial_reminder_sent, billing_blocked, ' +
  'next_charge_amount, next_charge_currency';

// Only used offline for generateTestHeaderString (signs with the webhook secret,
// never calls the API), so the API key value is irrelevant — any non-empty string.
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY ?? 'unused-offline-signing');

const RUN = Date.now();
const CUSTOMER = `cus_e2e_${RUN}`;
const SUB = `sub_e2e_${RUN}`;
const nowSec = Math.floor(RUN / 1000);
const trialEnd = nowSec + 7 * 24 * 60 * 60;
const periodEnd = nowSec + 30 * 24 * 60 * 60;

// The throwaway user's email + its Step-7 tombstone hash (sha256 of lower+trim,
// matching web/lib/trialGuard.ts hashEmail — recomputed here to avoid an app import).
const EMAIL = `stripe-webhook-e2e-${RUN}@example.com`;
const EMAIL_HASH = createHash('sha256').update(EMAIL.trim().toLowerCase()).digest('hex');

let admin: SupabaseClient;
let userId: string;

function makeEvent(type: string, object: unknown) {
  return {
    id: `evt_e2e_${RUN}_${Math.random().toString(36).slice(2)}`,
    object: 'event',
    api_version: '2026-06-24.dahlia',
    created: nowSec,
    type,
    data: { object },
  };
}

function signedHeaders(payload: string): Record<string, string> {
  return {
    'content-type': 'application/json',
    'stripe-signature': stripe.webhooks.generateTestHeaderString({
      payload,
      secret: WEBHOOK_SECRET!,
    }),
  };
}

async function post(request: APIRequestContext, event: object) {
  const payload = JSON.stringify(event);
  return request.post('/api/stripe/webhook', {
    headers: signedHeaders(payload),
    data: payload,
  });
}

async function profile() {
  const { data } = await admin
    .from('profiles')
    .select(BILLING_COLUMNS)
    .eq('id', userId)
    .single();
  return data as unknown as Record<string, unknown>;
}

/**
 * The profile ONCE `subscription_status` reaches what the event should have made it.
 *
 * ⚠️ WHY POLL. The route answers 200 when it has accepted the event; the row is written
 * a moment later. Reading immediately therefore reads the PREVIOUS test's value, and on
 * 2026-09-21 that is exactly what happened in CI — `subscription.deleted → canceled`
 * read "active", the value the invoice test left behind, and passed on retry. Nothing
 * about billing changed that day; the suite simply got busier (Layer H5 added 175 tests),
 * which is what a read-after-write race waits for.
 *
 * Bounded at 10s and it still FAILS if the write never lands or lands wrong, so this
 * waits for the outcome rather than excusing it.
 */
async function profileWhen(status: string) {
  await expect
    .poll(async () => (await profile())['subscription_status'], {
      message: `the webhook never left subscription_status at "${status}"`,
      timeout: 10_000,
    })
    .toBe(status);
  return profile();
}

function subObject(overrides: Record<string, unknown> = {}) {
  return {
    id: SUB,
    object: 'subscription',
    status: 'trialing',
    currency: 'aud',
    cancel_at_period_end: false,
    trial_end: trialEnd,
    customer: CUSTOMER,
    metadata: { user_id: userId },
    items: {
      data: [
        {
          current_period_end: trialEnd,
          price: { lookup_key: 'majorcycle_monthly' },
        },
      ],
    },
    ...overrides,
  };
}

function invoiceObject(overrides: Record<string, unknown> = {}) {
  return {
    id: `in_e2e_${RUN}_${Math.random().toString(36).slice(2)}`,
    object: 'invoice',
    customer: CUSTOMER,
    // Default to a renewal so the dunning tests are dunned. A first-invoice failure
    // (billing_reason 'subscription_create') is skipped by the handler — tested separately.
    billing_reason: 'subscription_cycle',
    parent: {
      subscription_details: { subscription: SUB, metadata: { user_id: userId } },
    },
    ...overrides,
  };
}

test.describe.serial('stripe webhook contract', () => {
  test.skip(
    !WEBHOOK_SECRET || !SERVICE_KEY || !SUPABASE_URL,
    'set STRIPE_WEBHOOK_SECRET + Supabase service creds to run',
  );

  test.beforeAll(async () => {
    admin = createClient(SUPABASE_URL!, SERVICE_KEY!, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    // Dedicated throwaway account for this run only — never the shared login user.
    // @example.com is reserved + non-deliverable, and admin.createUser sends no
    // email (email_confirm: true), so this has no outside side-effects.
    const { data: created, error } = await admin.auth.admin.createUser({
      email: EMAIL,
      email_confirm: true,
      password: `E2e!webhook-${RUN}`,
    });
    if (error || !created?.user) {
      throw new Error(`could not create webhook test user: ${error?.message}`);
    }
    userId = created.user.id;
    // The on_auth_user_created trigger creates the profiles row; upsert defensively
    // so it is guaranteed present regardless of trigger timing.
    await admin.from('profiles').upsert({ id: userId, email: EMAIL }, { onConflict: 'id' });
  });

  test.afterAll(async () => {
    // Drop our event rows, then delete the throwaway user — the profiles row goes
    // with it via ON DELETE CASCADE, leaving zero residue.
    if (admin && userId) {
      await admin.from('stripe_events').delete().like('id', `evt_e2e_${RUN}_%`);
      // ⚠️ Retried and checked: on 19 Dec 2026 this delete failed in silence while the
      // database was slow, and the row it left read like a real customer's used trial.
      // Nothing sweeps it later, because a hash cannot be matched to a deleted account.
      await expect(async () => {
        const { error } = await admin.from('trial_tombstones').delete().eq('email_hash', EMAIL_HASH);
        expect(error).toBeNull();
      }).toPass({ timeout: 30_000 });
      await admin.auth.admin.deleteUser(userId);
    }
  });

  test('rejects a bad signature with 400', async ({ request }) => {
    const payload = JSON.stringify(makeEvent('customer.subscription.created', subObject()));
    const res = await request.post('/api/stripe/webhook', {
      headers: { 'content-type': 'application/json', 'stripe-signature': 't=1,v1=deadbeef' },
      data: payload,
    });
    expect(res.status()).toBe(400);
  });

  test('subscription.created → trialing sync', async ({ request }) => {
    const event = makeEvent('customer.subscription.created', subObject());
    const res = await post(request, event);
    expect(res.ok()).toBeTruthy();

    const p = await profile();
    expect(p['subscription_status']).toBe('trialing');
    expect(p['subscription_plan']).toBe('monthly');
    expect(p['subscription_currency']).toBe('aud');
    expect(p['stripe_subscription_id']).toBe(SUB);
    expect(p['stripe_customer_id']).toBe(CUSTOMER);
    expect(p['cancel_at_period_end']).toBe(false);
    expect(p['trial_ends_at']).not.toBeNull();
    expect(p['current_period_end']).not.toBeNull();

    // The event was recorded in the idempotency ledger.
    const { data: rows } = await admin
      .from('stripe_events')
      .select('id')
      .eq('id', event.id);
    expect(rows?.length).toBe(1);
  });

  test('trialing sync writes the email trial-tombstone (Step 7)', async () => {
    // The prior test left the sub trialing → syncSubscription should have recorded a
    // trial_tombstones row for this email's hash, so a re-signup with the same address
    // (even after account deletion) can't farm a second free trial.
    const { data: rows } = await admin
      .from('trial_tombstones')
      .select('id')
      .eq('email_hash', EMAIL_HASH);
    expect(rows?.length ?? 0).toBeGreaterThanOrEqual(1);
  });

  test("a trial's paid $0 invoice must NOT downgrade trialing → active", async ({
    request,
  }) => {
    // Regression: a 7-day trial's $0 invoice is marked paid the instant the trial
    // starts, firing invoice.paid/payment_succeeded alongside subscription.created.
    // The invoice handler must clear grace but leave 'trialing' intact (only
    // customer.subscription.* sets status). The prior test left status 'trialing'.
    const event = makeEvent('invoice.paid', invoiceObject());
    expect((await post(request, event)).ok()).toBeTruthy();

    const p = await profile();
    expect(p['subscription_status']).toBe('trialing'); // NOT 'active'
    expect(p['grace_until']).toBeNull();
  });

  test('same event id twice ⇒ one effect (idempotent)', async ({ request }) => {
    const event = makeEvent('customer.subscription.updated', subObject({ status: 'active', trial_end: null }));
    const first = await post(request, event);
    expect(first.ok()).toBeTruthy();
    expect((await first.json()).duplicate).toBeUndefined();

    const second = await post(request, event); // identical id
    expect(second.ok()).toBeTruthy();
    expect((await second.json()).duplicate).toBe(true);

    const { data: rows } = await admin
      .from('stripe_events')
      .select('id')
      .eq('id', event.id);
    expect(rows?.length).toBe(1);
  });

  test('subscription.updated → active + cancel_at_period_end', async ({ request }) => {
    const event = makeEvent(
      'customer.subscription.updated',
      subObject({
        status: 'active',
        trial_end: null,
        cancel_at_period_end: true,
        items: {
          data: [
            { current_period_end: periodEnd, price: { lookup_key: 'majorcycle_monthly' } },
          ],
        },
      }),
    );
    expect((await post(request, event)).ok()).toBeTruthy();

    const p = await profile();
    expect(p['subscription_status']).toBe('active');
    expect(p['cancel_at_period_end']).toBe(true);
    expect(p['grace_until']).toBeNull();
  });

  test('subscription.updated with cancel_at (dahlia) → scheduled cancel + ledger enriched', async ({
    request,
  }) => {
    // In API 2026-06-24.dahlia a cancel-at-period-end sets `cancel_at` and leaves the
    // legacy `cancel_at_period_end` boolean FALSE. The handler must derive the flag
    // from cancel_at (Step 6 fix A). Same event also proves Part G (ledger enrichment).
    const event = makeEvent(
      'customer.subscription.updated',
      subObject({
        status: 'active',
        trial_end: null,
        cancel_at_period_end: false, // deprecated boolean stays false…
        cancel_at: periodEnd, // …but cancel_at is the real signal
        items: {
          data: [
            { current_period_end: periodEnd, price: { lookup_key: 'majorcycle_monthly' } },
          ],
        },
      }),
    );
    expect((await post(request, event)).ok()).toBeTruthy();

    const p = await profile();
    expect(p['cancel_at_period_end']).toBe(true); // derived from cancel_at, not the boolean

    // Part G: the idempotency-ledger row is stamped with who/what it resolved to.
    const { data: row } = await admin
      .from('stripe_events')
      .select('user_id, stripe_customer_id, stripe_subscription_id')
      .eq('id', event.id)
      .single();
    expect(row?.user_id).toBe(userId);
    expect(row?.stripe_customer_id).toBe(CUSTOMER);
    expect(row?.stripe_subscription_id).toBe(SUB);
  });

  test('invoice.payment_failed → past_due + grace window', async ({ request }) => {
    const event = makeEvent('invoice.payment_failed', invoiceObject());
    expect((await post(request, event)).ok()).toBeTruthy();

    const p = await profile();
    expect(p['subscription_status']).toBe('past_due');
    expect(p['grace_until']).not.toBeNull();
    // ~3 days out.
    const graceMs = new Date(p['grace_until'] as string).getTime() - Date.now();
    expect(graceMs).toBeGreaterThan(2.8 * 24 * 60 * 60 * 1000);
    expect(graceMs).toBeLessThan(3.2 * 24 * 60 * 60 * 1000);
  });

  test('invoice.payment_succeeded → active + grace cleared', async ({ request }) => {
    const event = makeEvent('invoice.payment_succeeded', invoiceObject());
    expect((await post(request, event)).ok()).toBeTruthy();

    const p = await profileWhen('active');
    expect(p['grace_until']).toBeNull();
  });

  test('subscription.deleted → canceled + cleared', async ({ request }) => {
    const event = makeEvent('customer.subscription.deleted', subObject({ status: 'canceled' }));
    expect((await post(request, event)).ok()).toBeTruthy();

    const p = await profileWhen('canceled');
    expect(p['stripe_subscription_id']).toBeNull();
    expect(p['trial_ends_at']).toBeNull();
    expect(p['cancel_at_period_end']).toBe(false);
  });

  test('a stale subscription.deleted for a superseded sub does not clobber the current one', async ({
    request,
  }) => {
    // The user has a NEW live subscription on file; an OLD sub's deletion arrives out of
    // order (Stripe doesn't guarantee delivery order). It must NOT lapse the account.
    const current = `sub_current_${RUN}`;
    await admin
      .from('profiles')
      .update({ subscription_status: 'active', stripe_subscription_id: current, cancel_at_period_end: false })
      .eq('id', userId);

    // Deletion of a DIFFERENT (old) sub id → guarded no-op, account stays active.
    const stale = makeEvent(
      'customer.subscription.deleted',
      subObject({ id: `sub_old_${RUN}`, status: 'canceled' }),
    );
    expect((await post(request, stale)).ok()).toBeTruthy();
    let p = await profile();
    expect(p['subscription_status']).toBe('active');
    expect(p['stripe_subscription_id']).toBe(current);

    // Deletion of the CURRENT sub id → lapses correctly.
    const real = makeEvent(
      'customer.subscription.deleted',
      subObject({ id: current, status: 'canceled' }),
    );
    expect((await post(request, real)).ok()).toBeTruthy();
    p = await profile();
    expect(p['subscription_status']).toBe('canceled');
    expect(p['stripe_subscription_id']).toBeNull();
  });

  // ── The duplicate-subscription guard's FAIL-SAFE half (Session 2, finding B) ───
  // `rejectDuplicateSubscription` cancels an incoming subscription when the one already
  // on file is confirmed live — and it confirms that by RETRIEVING it from Stripe, because
  // our own column can name a sub that is already dead (webhook order isn't guaranteed).
  //
  // These fixtures use synthetic `sub_*` ids that Stripe has never heard of, so the
  // retrieve fails. That is precisely the case this test pins: when the incumbent cannot
  // be verified, the guard must FALL THROUGH and write normally — never cancel on a guess.
  // Cancelling a real subscription in error is far worse than the duplicate it prevents.
  //
  // The positive half (a genuinely live incumbent ⇒ the incoming duplicate is cancelled and
  // the profile keeps the original) cannot be expressed here — it needs real subscriptions.
  // It was proven against the Stripe sandbox on 2026-07-30 with two live subs on one
  // customer: the duplicate came back `canceled` and the profile stayed on the first, while
  // a re-subscribe after a genuine cancellation was still accepted. See roadmap.
  test('an unverifiable incumbent must not cancel anything — the guard falls through', async ({
    request,
  }) => {
    const incumbent = `sub_unverifiable_${RUN}`;
    await admin
      .from('profiles')
      .update({ subscription_status: 'active', stripe_subscription_id: incumbent })
      .eq('id', userId);

    const incoming = makeEvent(
      'customer.subscription.created',
      subObject({ id: `sub_incoming_${RUN}`, status: 'active', trial_end: null }),
    );
    expect((await post(request, incoming)).ok()).toBeTruthy();

    const p = await profile();
    expect(
      p['stripe_subscription_id'],
      'an incumbent we cannot confirm must not block the write',
    ).toBe(`sub_incoming_${RUN}`);
    expect(p['subscription_status']).toBe('active');
  });

  test('checkout.session.completed → links the Stripe customer', async ({ request }) => {
    // First clear the customer link so we can prove the handler sets it.
    await admin.from('profiles').update({ stripe_customer_id: null }).eq('id', userId);
    const session = {
      id: `cs_e2e_${RUN}`,
      object: 'checkout.session',
      client_reference_id: userId,
      customer: CUSTOMER,
      subscription: SUB,
    };
    expect((await post(request, makeEvent('checkout.session.completed', session))).ok()).toBeTruthy();

    const p = await profile();
    expect(p['stripe_customer_id']).toBe(CUSTOMER);
  });

  // ---- Step 8: trial reminder, dunning, recovery (each sets its own preconditions) ----

  test('trial_will_end → marks trial_reminder_sent, idempotent on redelivery', async ({ request }) => {
    await admin
      .from('profiles')
      .update({
        subscription_status: 'trialing',
        subscription_currency: 'aud',
        subscription_plan: 'monthly',
        trial_reminder_sent: null,
      })
      .eq('id', userId);
    const first = makeEvent('customer.subscription.trial_will_end', subObject({ trial_end: trialEnd }));
    expect((await post(request, first)).ok()).toBeTruthy();
    expect((await profile())['trial_reminder_sent']).toBe('trial_will_end');
    // A redelivery (fresh event id) is a clean no-op — still marked once, no crash.
    const again = makeEvent('customer.subscription.trial_will_end', subObject({ trial_end: trialEnd }));
    expect((await post(request, again)).ok()).toBeTruthy();
    expect((await profile())['trial_reminder_sent']).toBe('trial_will_end');
  });

  test('trial_will_end with a scheduled cancel → no reminder (user is not charged)', async ({ request }) => {
    await admin.from('profiles').update({ trial_reminder_sent: null }).eq('id', userId);
    const event = makeEvent(
      'customer.subscription.trial_will_end',
      subObject({ trial_end: trialEnd, cancel_at: periodEnd }),
    );
    expect((await post(request, event)).ok()).toBeTruthy();
    expect((await profile())['trial_reminder_sent']).toBeNull();
  });

  test('payment_failed on the signup invoice (subscription_create) is not dunned', async ({ request }) => {
    await admin
      .from('profiles')
      .update({ subscription_status: 'trialing', grace_until: null })
      .eq('id', userId);
    const event = makeEvent(
      'invoice.payment_failed',
      invoiceObject({ billing_reason: 'subscription_create' }),
    );
    expect((await post(request, event)).ok()).toBeTruthy();
    const p = await profile();
    expect(p['subscription_status']).toBe('trialing'); // not forced past_due
    expect(p['grace_until']).toBeNull(); // no grace, no email
  });

  test('renewal failure anchors grace once; a second failure does not reset it', async ({ request }) => {
    await admin
      .from('profiles')
      .update({ subscription_status: 'active', grace_until: null, stripe_subscription_id: SUB })
      .eq('id', userId);
    expect((await post(request, makeEvent('invoice.payment_failed', invoiceObject()))).ok()).toBeTruthy();
    const firstGrace = (await profile())['grace_until'] as string | null;
    expect(firstGrace).not.toBeNull();
    // A later Smart-Retry failure while grace is already set → grace unchanged.
    expect((await post(request, makeEvent('invoice.payment_failed', invoiceObject()))).ok()).toBeTruthy();
    expect((await profile())['grace_until']).toBe(firstGrace);
  });

  test('invoice.payment_action_required (3-D Secure renewal) duns like a failure', async ({ request }) => {
    await admin
      .from('profiles')
      .update({ subscription_status: 'active', grace_until: null, stripe_subscription_id: SUB })
      .eq('id', userId);
    // A renewal that needs off-session authentication → same nudge as a decline.
    const event = makeEvent('invoice.payment_action_required', invoiceObject());
    expect((await post(request, event)).ok()).toBeTruthy();
    const p = await profile();
    expect(p['subscription_status']).toBe('past_due');
    expect(p['grace_until']).not.toBeNull();
  });

  test('a failure for a superseded/old sub does not touch the current account', async ({ request }) => {
    // Current sub on file (SUB) is healthy; a failure arrives out of order for a DIFFERENT
    // (old) sub. The guard must leave the current account untouched — no past_due, no dunning.
    await admin
      .from('profiles')
      .update({ subscription_status: 'active', grace_until: null, stripe_subscription_id: SUB })
      .eq('id', userId);
    const stale = makeEvent(
      'invoice.payment_failed',
      invoiceObject({
        parent: { subscription_details: { subscription: `sub_old_${RUN}`, metadata: { user_id: userId } } },
      }),
    );
    expect((await post(request, stale)).ok()).toBeTruthy();
    const p = await profileWhen('active');
    expect(p['grace_until']).toBeNull();
  });

  test('subscription.updated→past_due before payment_failed still anchors grace', async ({ request }) => {
    await admin
      .from('profiles')
      .update({ subscription_status: 'active', grace_until: null })
      .eq('id', userId);
    // The subscription event lands first and sets past_due — but must NOT touch grace.
    const subEvt = makeEvent(
      'customer.subscription.updated',
      subObject({ status: 'past_due', trial_end: null }),
    );
    expect((await post(request, subEvt)).ok()).toBeTruthy();
    const p = await profile();
    expect(p['subscription_status']).toBe('past_due');
    expect(p['grace_until']).toBeNull(); // sync never sets grace (single-owner marker)
    // Then the invoice failure anchors grace — proving the anchor is grace-null, not status.
    expect((await post(request, makeEvent('invoice.payment_failed', invoiceObject()))).ok()).toBeTruthy();
    expect((await profile())['grace_until']).not.toBeNull();
  });

  test('payment_succeeded recovers past_due→active + clears grace; a plain renewal is a no-op', async ({ request }) => {
    await admin
      .from('profiles')
      .update({
        subscription_status: 'past_due',
        grace_until: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        stripe_subscription_id: SUB,
      })
      .eq('id', userId);
    expect((await post(request, makeEvent('invoice.payment_succeeded', invoiceObject()))).ok()).toBeTruthy();
    let p = await profile();
    expect(p['subscription_status']).toBe('active');
    expect(p['grace_until']).toBeNull();
    // A normal renewal (already active, no grace) must not re-trigger the recovery path.
    await admin
      .from('profiles')
      .update({ subscription_status: 'active', grace_until: null })
      .eq('id', userId);
    expect((await post(request, makeEvent('invoice.payment_succeeded', invoiceObject()))).ok()).toBeTruthy();
    p = await profile();
    expect(p['subscription_status']).toBe('active');
    expect(p['grace_until']).toBeNull();
  });

  // Last test — mutates the shared row to a non-trial state, so it must run after all
  // others. A repeat customer (trial already used) subscribes straight to `active`, not
  // `trialing`: subscription.created must still sync cleanly and must NOT take the
  // "trial started" welcome branch (that email is only for a genuine trial start; the
  // repeat customer gets Stripe's payment receipt instead). We assert the sync landed and
  // the handler acked — the welcome guard is the `status === 'trialing'` check.
  test('subscription.created for a non-trial (repeat) customer syncs active, no welcome branch', async ({ request }) => {
    const event = makeEvent(
      'customer.subscription.created',
      subObject({ status: 'active', trial_end: null }),
    );
    expect((await post(request, event)).ok()).toBeTruthy();
    const p = await profile();
    expect(p['subscription_status']).toBe('active');
    expect(p['stripe_subscription_id']).toBe(SUB);
    expect(p['trial_ends_at']).toBeNull();
  });

  /**
   * The amount the account card shows (2026-10-03). Stripe is asked for a preview of
   * the next invoice; this run's fake subscription id cannot be previewed (and the
   * TEST key may not preview at all), so the sync falls back to the price on the
   * subscription itself — which is what these assert. lib/billing/nextCharge.ts.
   */
  test('the next charge is stored on a sync, kept as the FAILED amount while past_due, cleared on cancel', async ({ request }) => {
    const priced = (over: Record<string, unknown> = {}) =>
      subObject({
        status: 'active',
        trial_end: null,
        items: {
          data: [
            {
              current_period_end: periodEnd,
              quantity: 1,
              price: { id: 'price_e2e_fake', lookup_key: 'majorcycle_monthly', currency: 'aud', unit_amount: 1900 },
            },
          ],
        },
        ...over,
      });
    const nextCharge = async () => {
      const p = await profile();
      return [p['next_charge_amount'], p['next_charge_currency']];
    };

    expect((await post(request, makeEvent('customer.subscription.updated', priced()))).ok()).toBeTruthy();
    await expect.poll(nextCharge, { timeout: 15_000 }).toEqual([1900, 'aud']);

    // Cancelling: nothing more will be charged.
    expect((await post(request, makeEvent('customer.subscription.updated', priced({ cancel_at: periodEnd })))).ok()).toBeTruthy();
    await expect.poll(nextCharge, { timeout: 15_000 }).toEqual([null, null]);

    // A failed renewal stores the amount that FAILED…
    await admin.from('profiles').update({ subscription_status: 'active', grace_until: null }).eq('id', userId);
    expect(
      (await post(request, makeEvent('invoice.payment_failed', invoiceObject({ amount_due: 2000, currency: 'aud' })))).ok(),
    ).toBeTruthy();
    await expect.poll(nextCharge, { timeout: 15_000 }).toEqual([2000, 'aud']);
    // …and a subscription.updated while past_due does not replace it with the next period's.
    expect((await post(request, makeEvent('customer.subscription.updated', priced({ status: 'past_due' })))).ok()).toBeTruthy();
    await expect.poll(async () => (await profile())['subscription_status'], { timeout: 15_000 }).toBe('past_due');
    expect(await nextCharge()).toEqual([2000, 'aud']);

    // Gone for good: cleared.
    expect((await post(request, makeEvent('customer.subscription.deleted', subObject({ status: 'canceled' })))).ok()).toBeTruthy();
    await expect.poll(nextCharge, { timeout: 15_000 }).toEqual([null, null]);
  });
});
