-- Three free screener runs for a free account (owner, 2026-12-04).
--
-- Why: nobody from the Philippines ads came back, and none of them ever ran the
-- screener, because it was entirely paid. A free account now gets THREE full screens
-- (ranked results, ratings and all) before the lock returns. Three, not "48 hours of
-- everything": a time window invites a new account every two days; three runs per
-- account, behind Turnstile and an email confirmation, does not.
--
-- How it is enforced (the client cannot be trusted with a count):
--   * public.free_screener_runs — one row per free screen STARTED.
--   * public.start_free_screener_run(ticker_count) — the ONE way to start one. Takes a
--     per-user lock, counts, refuses the fourth, and returns the new row's id.
--   * proxy.ts lets an unentitled reader's /api/analyze request through only when it
--     names one of THEIR rows started in the last FREE_RUN_WINDOW_MINUTES
--     (lib/freeRuns.ts). A screen is many requests (chunks), so the row is a ticket for
--     one run's window, not for one request.
--
-- Safety:
--   * Readers may SELECT their own rows (the page counts them). Nobody but this
--     function writes: no insert/update/delete grant to the public roles (11y).
--   * Deleted with the account (on delete cascade), like every other per-user table.

create table if not exists public.free_screener_runs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  started_at    timestamptz not null default now(),
  ticker_count  int not null check (ticker_count between 1 and 5000)
);

create index if not exists free_screener_runs_user on public.free_screener_runs (user_id, started_at desc);

alter table public.free_screener_runs enable row level security;
revoke all on public.free_screener_runs from anon, authenticated, public;
grant select on public.free_screener_runs to authenticated;

drop policy if exists "free_screener_runs: read own" on public.free_screener_runs;
create policy "free_screener_runs: read own"
  on public.free_screener_runs for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Returns the new run's id, or NULL when the three are used up.
create or replace function public.start_free_screener_run(p_ticker_count int)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_uid uuid := auth.uid();
  v_used int;
  v_id uuid;
begin
  if v_uid is null then
    raise exception 'not signed in' using errcode = '42501';
  end if;
  -- One at a time per reader, so two tabs pressing Run together cannot both take the third.
  perform pg_advisory_xact_lock(hashtextextended('free_screener_runs:' || v_uid::text, 0));
  select count(*) into v_used from public.free_screener_runs where user_id = v_uid;
  if v_used >= 3 then
    return null;
  end if;
  insert into public.free_screener_runs (user_id, ticker_count)
  values (v_uid, greatest(1, least(coalesce(p_ticker_count, 1), 5000)))
  returning id into v_id;
  return v_id;
end;
$$;

revoke all on function public.start_free_screener_run(int) from public, anon;
grant execute on function public.start_free_screener_run(int) to authenticated;
