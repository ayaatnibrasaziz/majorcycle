-- The welcome email's own due date (2026-12-23).
--
-- It used to be handed to Resend a day ahead (`scheduled_at`). A reader who then deleted
-- their account still got "How to beat the market" the next day, and our site's Resend key
-- is send-only, so the site could not take the email back. Now nothing leaves until the
-- daily cron (web/app/api/cron/purge-accounts) finds the account still there.
--
-- NULL = nothing to send: already sent, deleted, or an account from before this column
-- (those were scheduled at Resend the old way, so they must never be filled in here).
-- Service-role only: `authenticated` has per-column UPDATE on profiles and is not granted it.

alter table public.profiles add column if not exists welcome_email_due_at timestamptz;

comment on column public.profiles.welcome_email_due_at is
  'When the one welcome email may go out (web/lib/email/welcomeQueue.ts). Set at the first acknowledgement in production, cleared when it is sent or when deletion is requested. NULL = nothing to send.';
