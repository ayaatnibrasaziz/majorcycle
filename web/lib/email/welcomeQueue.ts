import type { SupabaseClient } from '@supabase/supabase-js';

import { WELCOME_DELAY_HOURS, sendWelcomeEmail, welcomeEmailAllowed } from '@/lib/email/welcomeEmail';
import { reportIssue } from '@/lib/observability';

/**
 * Who gets the one welcome email, and when.
 *
 * The first acknowledgement marks the account as owed one; the daily cron
 * (app/api/cron/purge-accounts) sends it. It is NOT handed to Resend a day ahead: on
 * 2026-12-22 a reader deleted their account four minutes after joining and the email was
 * still due the next day, and our Resend key is send-only, so the site could not cancel it
 * (measured: 401 restricted_api_key). Asking at send time needs no wider key.
 */
export const WELCOME_BATCH = 200;
/** After a long cron outage a welcome is stale, so it is dropped rather than sent late. */
export const WELCOME_STALE_DAYS = 4;

const HOUR = 3_600_000;

/** Mark this account as owed the welcome email. Never throws: a reader is never held up by it. */
export async function queueWelcomeEmail(
  admin: SupabaseClient,
  opts: { userId: string; to: string; now?: Date },
): Promise<boolean> {
  // Production only, as the sender is: a local or preview sign-up shares the real
  // database, and the production cron would otherwise mail it.
  if (!welcomeEmailAllowed(process.env['VERCEL_ENV'], opts.to)) return false;
  const due = new Date((opts.now ?? new Date()).getTime() + WELCOME_DELAY_HOURS * HOUR);
  try {
    const { error } = await admin
      .from('profiles')
      .update({ welcome_email_due_at: due.toISOString() })
      .eq('id', opts.userId)
      .is('deletion_scheduled_at', null);
    if (error) throw error;
    return true;
  } catch (cause) {
    reportIssue('welcome-email: could not queue', { cause, tags: { userId: opts.userId } });
    return false;
  }
}

export interface WelcomeCandidate {
  id: string;
  email: string | null;
  display_name: string | null;
  welcome_email_due_at: string;
}

export function selectWelcomeDue(
  admin: SupabaseClient,
  nowIso: string,
): PromiseLike<{ data: WelcomeCandidate[] | null; error: unknown }> {
  const oldest = new Date(Date.parse(nowIso) - WELCOME_STALE_DAYS * 24 * HOUR).toISOString();
  return admin
    .from('profiles')
    .select('id, email, display_name, welcome_email_due_at')
    .lte('welcome_email_due_at', nowIso)
    .gte('welcome_email_due_at', oldest)
    .is('deletion_scheduled_at', null)
    .order('welcome_email_due_at', { ascending: true })
    .range(0, WELCOME_BATCH - 1) as unknown as PromiseLike<{
    data: WelcomeCandidate[] | null;
    error: unknown;
  }>;
}

export async function sendDueWelcomeEmails(
  admin: SupabaseClient,
  nowIso: string,
  send: typeof sendWelcomeEmail = sendWelcomeEmail,
): Promise<{ sent: number; failed: number }> {
  const { data, error } = await selectWelcomeDue(admin, nowIso);
  if (error) {
    reportIssue('welcome-email: query failed', { cause: error, level: 'alert' });
    return { sent: 0, failed: 1 };
  }
  let sent = 0;
  let failed = 0;
  for (const row of data ?? []) {
    try {
      // Claim it first. The WHERE repeats both conditions, so two runs at once send one
      // copy, and an account deleted since the read above gets none.
      const { data: claimed, error: claimError } = await admin
        .from('profiles')
        .update({ welcome_email_due_at: null })
        .eq('id', row.id)
        .not('welcome_email_due_at', 'is', null)
        .is('deletion_scheduled_at', null)
        .select('id')
        .maybeSingle();
      if (claimError) throw claimError;
      if (!claimed || !row.email) continue;
      if (await send({ to: row.email, name: row.display_name ?? null, userId: row.id })) {
        sent += 1;
        continue;
      }
      failed += 1;
      // Not sent (the sender has reported why): owed again, and tried tomorrow until stale.
      const { error: restoreError } = await admin
        .from('profiles')
        .update({ welcome_email_due_at: row.welcome_email_due_at })
        .eq('id', row.id)
        .is('deletion_scheduled_at', null);
      if (restoreError) throw restoreError;
    } catch (cause) {
      failed += 1;
      reportIssue('welcome-email: could not send', { cause, tags: { userId: row.id } });
    }
  }
  return { sent, failed };
}
