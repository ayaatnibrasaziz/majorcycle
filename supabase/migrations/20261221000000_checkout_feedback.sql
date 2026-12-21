-- Why a reader left Stripe's payment page without finishing (owner, 2026-12-21).
--
-- Why: eleven people from the Philippines ads opened the payment page and none finished it,
-- and nothing recorded what stopped them. When they come back, the app asks once, in one
-- tap (components/account/CheckoutQuestion.tsx).
--
-- One row per ACCOUNT, holding the latest answer, so nobody can fill the table by tapping.
-- `reason` is always one of the ids in web/lib/checkoutFeedback.ts, never typed text.
-- Also sent to Google Analytics, but blockers drop that copy; this one is the count to trust.
create table if not exists public.checkout_feedback (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  reason      text not null check (reason ~ '^[a-z_]{2,40}$'),
  country     text check (country ~ '^[A-Z]{2}$'),
  answered_at timestamptz not null default now()
);

comment on table public.checkout_feedback is
  'One tap per account: why they left the payment page (web/lib/checkoutFeedback.ts). Written only by /api/checkout-feedback (service role).';

-- Server-only: no policy, and no grant to either public role (CLAUDE.md 11y, audit F-026).
alter table public.checkout_feedback enable row level security;
revoke all on public.checkout_feedback from public, anon, authenticated;
