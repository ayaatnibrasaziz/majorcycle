'use server';

import { POST_AUTH_HOME } from '@/lib/url';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import type Stripe from 'stripe';

import { reportIssue } from '@/lib/observability';
import { createServerSupabaseClient, createAdminClient } from '@/lib/supabase/server';
import { getStripe } from '@/lib/stripe';
import { syncSubscription } from '@/lib/billing/sync';
import { sendDeletionScheduledEmail } from '@/lib/email/accountEmails';
import { sendReferralEmail } from '@/lib/email/referralEmails';
import { cleanReferralInput } from '@/lib/referralInput';
import { sendTrialEndingEmail } from '@/lib/email/billingEmails';
import {
  DELETION_CANCEL_METADATA_KEY,
  deletionSubscriptionKind,
} from '@/lib/deletionSubscription';
import {
  ACCOUNT_DELETION_GRACE_DAYS,
  DELETION_NOTICE_COOKIE,
  deletionNoticeCookieOptions,
} from '@/lib/account';

/**
 * Stripe fires the one-time `trial_will_end` reminder ~3 days before a trial ends, and
 * our webhook suppresses it while a trial is scheduled to cancel (a cancelling user
 * shouldn't be told "you'll be charged"). So if a user cancels then reactivates INSIDE
 * that last-3-days window, the signal has already passed and won't fire again — leaving
 * them with no heads-up before the first charge. Reactivation covers that gap (below).
 */
const TRIAL_REMINDER_LEAD_DAYS = 3;

/** Refer-a-friend limits (F2 Part C). */
const REFERRALS_PER_DAY = 10;
const REFERRAL_DEDUPE_DAYS = 30;

/**
 * Subscription states that pin the account's country (Stripe fixes the billing
 * currency per subscription — F3). While in one of these, country can't change.
 * Mirrors the same set in the account page (server is the authority).
 */
const COUNTRY_LOCK_STATES = new Set(['active', 'trialing', 'past_due']);

/**
 * Subscription states that have a LIVE Stripe subscription — so delete/reactivate
 * should act on it (schedule/clear the period-end cancel). Same set as the country
 * lock: a live sub is exactly what pins the billing currency (and thus the country).
 */
const LIVE_SUBSCRIPTION_STATES = COUNTRY_LOCK_STATES;

/**
 * Save the signed-in user's profile (display name, and country when not locked).
 *
 * A server action, deliberately — the earlier client-side write raced its own auth
 * hydration: a cold browser Supabase client could fire the UPDATE before the session
 * loaded, so RLS matched zero rows and PostgREST returned NO error (a silent non-save
 * shown as a false "Saved"). Here the cookie-bound client is already authenticated
 * (the middleware validated the session for this request), so the write always runs
 * as the user. The country lock is re-derived server-side (never trust the client),
 * and only writable columns are touched (billing columns are client-immutable anyway).
 */
export async function updateProfile(input: {
  displayName: string;
  country: string;
}): Promise<{ ok: boolean; error?: string }> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };

  const { data: current } = await supabase
    .from('profiles')
    .select('subscription_status')
    .eq('id', user.id)
    .single();
  const countryLocked = COUNTRY_LOCK_STATES.has(current?.subscription_status ?? '');

  const patch: { display_name: string | null; country?: string | null } = {
    display_name: input.displayName.trim().slice(0, 80) || null,
  };
  if (!countryLocked) patch.country = input.country.trim() || null;

  const { error } = await supabase
    .from('profiles')
    .update(patch)
    .eq('id', user.id);
  if (error) {
    reportIssue('updateProfile: update failed', { cause: error, tags: { userId: user.id } });
    return { ok: false, error: 'Could not save your changes. Please try again.' };
  }
  // Invalidate the cached /account render so a later back-navigation (e.g. after
  // visiting /pricing) re-fetches the saved values instead of showing the stale
  // pre-save snapshot from the client Router Cache.
  revalidatePath('/account');
  return { ok: true };
}

/**
 * Schedule the signed-in user's account for deletion (soft-delete + 30-day grace).
 * Sets `deletion_scheduled_at` via the service role (users can't write that column),
 * emails the branded "deletion scheduled" notice, then signs the user out so the
 * account is inaccessible during the grace window. Idempotent: re-requesting while
 * already scheduled doesn't reset the clock or re-send. The purge cron does the
 * permanent delete once the date passes; signing back in + reactivating cancels it.
 */
export async function requestAccountDeletion(formData: FormData): Promise<void> {
  // Device IANA timezone captured in the browser at submit time (hidden field), so
  // the "deletion scheduled" email shows the date in the user's own zone. May be
  // absent (no JS) — the email then falls back to the runtime zone.
  const rawZone = formData.get('timeZone');
  const timeZone = typeof rawZone === 'string' && rawZone ? rawZone : null;

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const { data: profile } = await admin
    .from('profiles')
    .select(
      'email, display_name, subscription_status, deletion_scheduled_at, stripe_subscription_id, billing_blocked, current_period_end, cancel_at_period_end'
    )
    .eq('id', user.id)
    .single();

  // Only schedule (and email) if not already scheduled — keeps it idempotent.
  if (!profile?.deletion_scheduled_at) {
    const deletionDate = new Date(
      Date.now() + ACCOUNT_DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000
    );

    const { error } = await admin
      .from('profiles')
      // The welcome email, if still owed, goes with the account (lib/email/welcomeQueue.ts).
      .update({ deletion_scheduled_at: deletionDate.toISOString(), welcome_email_due_at: null })
      .eq('id', user.id);
    if (error) {
      // ALERT: the reader pressed delete and was told it failed. Under #23/#24 an
      // account deletion is a compliance obligation with a clock on it, and a
      // customer who believes they have deleted an account and has not is the worst
      // version of this failing.
      reportIssue('requestAccountDeletion: failed to set deletion_scheduled_at', {
        cause: error,
        level: 'alert',
        tags: { userId: user.id },
      });
      redirect('/account?error=delete');
    }

    // Schedule the Stripe subscription to stop at the end of the current period —
    // trial and paid alike. A trialing sub cancels at trial end with NO charge; a paid
    // sub stays valid through the period the user already paid for, then stops (never
    // paused, never extended — no delete-and-restore loophole to gain time). We only
    // ever schedule (never immediate-cancel) here; the 30-day purge hard-cancels as a
    // backstop. Best-effort: a Stripe hiccup must not block the user's deletion.
    //
    // ⚠️ Only when it is not ALREADY set not to renew — a customer who cancelled in the
    // billing portal first. The marker says this "don't renew" is OURS, so reactivating
    // undoes only what deletion did (lib/deletionSubscription.ts).
    //
    // ⚠️ A FAILED payment (`past_due`) is cancelled outright instead. Left to run out, the
    // provider keeps retrying the unpaid invoice for weeks and could charge a customer who
    // has deleted their account and cannot use it. Cancelling stops collection of that
    // invoice; reactivating brings the account back on the free plan, which is what the
    // delete card and the email say (lib/deletionSubscription.ts, 'payment_failed').
    const pastDue = profile?.subscription_status === 'past_due';
    if (
      profile?.stripe_subscription_id &&
      LIVE_SUBSCRIPTION_STATES.has(profile?.subscription_status ?? '') &&
      (pastDue || !profile?.cancel_at_period_end)
    ) {
      try {
        if (pastDue) {
          await getStripe().subscriptions.cancel(profile.stripe_subscription_id);
        } else {
          await getStripe().subscriptions.update(profile.stripe_subscription_id, {
            cancel_at_period_end: true,
            metadata: { [DELETION_CANCEL_METADATA_KEY]: '1' },
          });
        }
      } catch (err) {
        // ALERT: best-effort by design — the deletion proceeds — which means a
        // subscription can keep BILLING an account scheduled for purge, and nothing
        // downstream notices.
        reportIssue('requestAccountDeletion: could not schedule subscription cancel', {
          cause: err,
          level: 'alert',
          tags: { userId: user.id, subscriptionId: profile.stripe_subscription_id },
        });
      }
    }

    const email = profile?.email ?? user.email ?? '';
    if (email) {
      await sendDeletionScheduledEmail({
        to: email,
        name: profile?.display_name ?? null,
        deletionDate,
        subscription: deletionSubscriptionKind(profile ?? { subscription_status: null }, deletionDate),
        periodEnd: profile?.current_period_end ? new Date(profile.current_period_end) : null,
        timeZone,
      });
    }
  }

  // Deactivate: end the session so the account can't be used during the grace
  // window. A returning user signs back in and is funnelled to /reactivate.
  // scope: 'global' here is deliberate — a deletion request should end the
  // account's sessions on EVERY device, not just the one that requested it
  // (unlike the normal Sign-out button, which is local — see auth/signout).
  await supabase.auth.signOut({ scope: 'global' });

  // Mark THIS browser as the one that just did it, so the confirmation page can
  // tell this reader from a stranger who typed the URL (see DELETION_NOTICE_COOKIE).
  // Set AFTER the sign-out, because signOut writes its own cookie mutations and
  // this must not be caught up in them; set BEFORE redirect(), which throws.
  //
  // ⚠️ Idempotency note: the marker is written on EVERY call, including the
  // already-scheduled path that skips the email. That is correct — someone who
  // re-submits is still entitled to see the confirmation.
  (await cookies()).set(DELETION_NOTICE_COOKIE, '1', deletionNoticeCookieOptions());

  redirect('/deletion-requested');
}

/**
 * Cancel a scheduled deletion for the signed-in user (reactivation). Clears
 * `deletion_scheduled_at` via the service role and returns them to the app.
 */
export async function reactivateAccount(): Promise<void> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();

  // Read the sub state BEFORE clearing the flag, so we know whether there's still a
  // live subscription to un-cancel (plus the fields the trial-reminder gap-fill needs).
  const { data: profile } = await admin
    .from('profiles')
    .select(
      'email, display_name, stripe_subscription_id, subscription_status, subscription_currency, subscription_plan, trial_ends_at, trial_reminder_sent, next_charge_amount, next_charge_currency, next_charge_plan'
    )
    .eq('id', user.id)
    .single();

  const { error } = await admin
    .from('profiles')
    .update({ deletion_scheduled_at: null })
    .eq('id', user.id);
  if (error) {
    reportIssue('reactivateAccount: failed to clear deletion_scheduled_at', {
      cause: error,
      level: 'alert',
      tags: { userId: user.id },
    });
    redirect('/reactivate?error=1');
  }

  // If the subscription is still live (it didn't lapse during the grace window), clear
  // the scheduled cancel so it renews/converts normally again. If it already canceled
  // (status canceled / no sub id) there's nothing to undo — the user simply returns as
  // a lapsed free user. Best-effort: the deletion flag is already cleared above, so a
  // Stripe hiccup still reactivates the account (the cancel is recoverable via the
  // portal).
  //
  // ⚠️ Only a "don't renew" that DELETION set is undone (its metadata marker). Until
  // 2026-10-03 this un-cancelled unconditionally, so a customer who had cancelled in the
  // portal and then deleted found their subscription renewing — and charging — again
  // the moment they signed back in. It was recorded here as an "accepted tradeoff".
  let subReactivated = false;
  let reactivated: Stripe.Subscription | null = null;
  if (
    profile?.stripe_subscription_id &&
    LIVE_SUBSCRIPTION_STATES.has(profile?.subscription_status ?? '')
  ) {
    try {
      const stripe = getStripe();
      const sub = await stripe.subscriptions.retrieve(profile.stripe_subscription_id);
      if (sub.metadata?.[DELETION_CANCEL_METADATA_KEY] === '1') {
        reactivated = await stripe.subscriptions.update(profile.stripe_subscription_id, {
          cancel_at_period_end: false,
          // An empty string removes the key.
          metadata: { [DELETION_CANCEL_METADATA_KEY]: '' },
        });
        subReactivated = true;
      }
    } catch (err) {
      reportIssue('reactivateAccount: could not clear subscription cancel', {
        cause: err,
        tags: { userId: user.id, subscriptionId: profile.stripe_subscription_id },
      });
    }
  }

  // Record Stripe's answer NOW rather than waiting for its webhook (2026-10-12). The
  // redirect below lands before `subscription.updated` arrives, so for a few seconds the
  // sidebar and the Account card still said "Cancelling" to someone who had just pressed
  // Reactivate — measured on a test-clock subscription. Same full overwrite the webhook
  // does (lib/billing/sync.ts), so the event arriving after is a no-op; the checkout
  // landing page reconciles the same way (lib/billing/reconcileCheckout.ts).
  if (reactivated) {
    try {
      await syncSubscription(admin, reactivated);
    } catch (err) {
      reportIssue('reactivateAccount: could not record the reactivated subscription', {
        cause: err,
        level: 'warning',
        tags: { userId: user.id, subscriptionId: reactivated.id },
      });
    }
  }

  // Trial-reminder gap-fill: if we just brought a TRIALING sub back to life inside the
  // last 3 days of its trial, Stripe's one-time `trial_will_end` reminder has already
  // passed (it's suppressed while a trial is scheduled to cancel) and won't fire again —
  // so send the branded reminder now, so the user still gets a heads-up before the first
  // charge. Only when: we actually un-cancelled the sub (else it won't convert — no charge
  // to warn about), it's still trialing, the reminder wasn't already sent, and we're inside
  // the window (earlier reactivations don't need this — the normal event fires again once
  // the cancel is cleared). Mark sent FIRST so the (now un-cancelled) event can't double up;
  // best-effort — never block reactivation. Idempotency-keyed so a double reactivation
  // within 24h can't send twice.
  const trialEndMs = profile?.trial_ends_at ? new Date(profile.trial_ends_at).getTime() : null;
  const withinWindow =
    trialEndMs != null &&
    trialEndMs - Date.now() <= TRIAL_REMINDER_LEAD_DAYS * 24 * 60 * 60 * 1000;
  if (
    subReactivated &&
    profile?.subscription_status === 'trialing' &&
    profile?.trial_reminder_sent !== 'trial_will_end' &&
    withinWindow &&
    profile?.email
  ) {
    await admin
      .from('profiles')
      .update({ trial_reminder_sent: 'trial_will_end' })
      .eq('id', user.id);
    await sendTrialEndingEmail({
      to: profile.email,
      name: profile.display_name ?? null,
      // Stripe's figure where it is already stored. Right after un-cancelling it may not
      // be yet (the sync that stores it is a webhook away), and the email then says
      // "your regular subscription rate" rather than quoting our own table.
      charge:
        profile.next_charge_amount != null && profile.next_charge_currency
          ? { amount: profile.next_charge_amount, currency: profile.next_charge_currency }
          : null,
      plan: profile.next_charge_plan ?? profile.subscription_plan,
      idempotencyKey: `reactivate-trial-reminder:${user.id}:${trialEndMs}`,
    });
  }

  redirect(POST_AUTH_HOME);
}

/**
 * Refer-a-friend (F2 Part C). Sends a one-off branded invite from the signed-in
 * member to a friend's email and records a row (for the rate-limit + audit).
 * Guards, in order: honeypot, auth, email validity, required referrer name, no
 * self-referral, ≤10/day, and no re-inviting the same address within 30 days.
 * The email is sent first and only a *successful* send is recorded, so a delivery
 * failure never burns the rate-limit or blocks a retry.
 */
export async function sendReferral(input: {
  friendEmail: string;
  referrerName: string;
  message: string;
  /** Honeypot — a hidden field real users never fill. */
  website: string;
}): Promise<{ ok: boolean; error?: string }> {
  // Bots fill the hidden field. Report success without doing anything so we
  // don't teach the bot how to evade the trap.
  if (input.website?.trim()) return { ok: true };

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: 'Please sign in again.' };

  const friendEmail = input.friendEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(friendEmail)) {
    return { ok: false, error: 'Enter a valid email address.' };
  }
  // Name and note are checked by ONE rule (lib/referralInput.ts, beta review D-17):
  // the name looks like a name and the note holds no link or address, because this
  // email goes out from our address with the name in its subject. Control characters
  // are stripped there too (audit 5A-143, the contact form's twin — 11c-iv).
  const cleaned = cleanReferralInput(input.referrerName, input.message);
  if (!cleaned.ok) return { ok: false, error: cleaned.error };
  const referrerName = cleaned.name;
  const message = cleaned.note;

  if (user.email && friendEmail === user.email.toLowerCase()) {
    return { ok: false, error: "That's your own email — invite a friend instead." };
  }

  // Rate-limit: at most REFERRALS_PER_DAY sent in the last 24h.
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { count, error: countErr } = await supabase
    .from('referrals')
    .select('id', { count: 'exact', head: true })
    .eq('referrer_id', user.id)
    .gte('created_at', since);
  if (countErr) {
    reportIssue('sendReferral: rate-limit query failed', { cause: countErr });
    return { ok: false, error: 'Could not send the invite. Please try again.' };
  }
  if ((count ?? 0) >= REFERRALS_PER_DAY) {
    return {
      ok: false,
      error: `You can send up to ${REFERRALS_PER_DAY} invites a day. Please try again tomorrow.`,
    };
  }

  // Don't let the same friend be re-invited within the dedupe window.
  const dupeSince = new Date(
    Date.now() - REFERRAL_DEDUPE_DAYS * 24 * 60 * 60 * 1000
  ).toISOString();
  const { data: dupe } = await supabase
    .from('referrals')
    .select('id')
    .eq('referrer_id', user.id)
    .eq('friend_email', friendEmail)
    .gte('created_at', dupeSince)
    .limit(1)
    .maybeSingle();
  if (dupe) {
    return { ok: false, error: "You've already invited this person recently." };
  }

  // Send first — only a successful send is recorded.
  const sent = await sendReferralEmail({
    to: friendEmail,
    referrerName,
    message: message || null,
  });
  if (!sent) {
    return { ok: false, error: 'Could not send the invite right now. Please try again later.' };
  }

  const { error: insErr } = await supabase.from('referrals').insert({
    referrer_id: user.id,
    friend_email: friendEmail,
    message: message || null,
  });
  if (insErr) {
    // The email already went out; log but don't fail the user's action.
    // The email already went out and the row did not land, so this invite is not
    // counted against the daily cap — the rate limit has a hole exactly as wide as
    // this failure's frequency, which is why it is worth seeing rather than shrugging at.
    reportIssue('sendReferral: insert failed after send', {
      cause: insErr,
      tags: { userId: user.id },
    });
  }

  return { ok: true };
}
