-- The Watchlist (owner-approved design v3, 2026-12-31): a saved list of stocks, and for
-- each one how far it has fallen or risen, how often that happened before, and how long
-- it took to get back.
--
-- Two tables, both server-only (RLS on, no policy, no grant to anon/authenticated, audit
-- F-026). Every read and write goes through the functions below, called by our server
-- with the signed-in reader's own id.
--
--   watchlist_items  one row per reader and stock, in the reader's order.
--   watch_stats      the RESULT of measuring a stock's whole price history
--                    (web/lib/watchlist/moves.ts), kept so opening a list of 50 stocks
--                    reads 50 small rows instead of 50 histories of ~200 KB each. A copy
--                    is used only while its `version` matches the price pack's, which a
--                    trigger bumps on every price write, so an old copy is never shown.
--                    `calc` is the version of the measuring code. Facts about past
--                    prices only: no score, rating or label is stored here (rule 15).

create table if not exists public.watchlist_items (
  user_id   uuid not null references auth.users (id) on delete cascade,
  ticker    text not null references public.stocks (ticker) on update cascade on delete cascade,
  position  int  not null,
  added_at  timestamptz not null default now(),
  primary key (user_id, ticker)
);
comment on table public.watchlist_items is
  'The stocks a reader follows, in their order. Written only through watchlist_add / _remove / _order (service role).';
create index if not exists watchlist_items_ticker on public.watchlist_items (ticker);

create table if not exists public.watch_stats (
  ticker      text primary key references public.stocks (ticker) on update cascade on delete cascade,
  version     bigint not null,
  calc        int    not null,
  summary     jsonb  not null,
  detail      jsonb  not null,
  computed_at timestamptz not null default now()
);
comment on table public.watch_stats is
  'Measured past falls and rises per stock (web/lib/watchlist/moves.ts). Used only while version = price_bars_cycle_pack.version and calc matches the code.';

alter table public.watchlist_items enable row level security;
alter table public.watch_stats enable row level security;
revoke all on public.watchlist_items from public, anon, authenticated;
revoke all on public.watch_stats from public, anon, authenticated;

-- A reader's list. `summary` is NULL when it has to be measured again.
create or replace function public.get_watchlist(p_user uuid, p_calc int)
returns table (ticker text, name text, market text, currency text, is_active boolean, version bigint, summary jsonb)
language sql stable security definer set search_path = public, pg_temp
as $$
  select i.ticker, s.name, s.market, s.currency, coalesce(s.is_active, true), coalesce(p.version, 0),
         case when w.version = coalesce(p.version, 0) and w.calc = p_calc then w.summary end
    from public.watchlist_items i
    join public.stocks s on s.ticker = i.ticker
    left join public.price_bars_cycle_pack p on p.ticker = i.ticker
    left join public.watch_stats w on w.ticker = i.ticker
   where i.user_id = p_user
   order by i.position, i.added_at, i.ticker;
$$;

-- One stock on the reader's own list. No row = not on their list.
create or replace function public.get_watch_detail(p_user uuid, p_ticker text, p_calc int)
returns table (version bigint, detail jsonb)
language sql stable security definer set search_path = public, pg_temp
as $$
  select coalesce(p.version, 0),
         case when w.version = coalesce(p.version, 0) and w.calc = p_calc then w.detail end
    from public.watchlist_items i
    left join public.price_bars_cycle_pack p on p.ticker = i.ticker
    left join public.watch_stats w on w.ticker = i.ticker
   where i.user_id = p_user and i.ticker = p_ticker;
$$;

-- 'added' | 'already' | 'full' | 'unknown'. p_before puts it above that stock (undoing a
-- removal); otherwise it goes last. One change at a time per reader, so two tabs cannot
-- both take the last place.
create or replace function public.watchlist_add(p_user uuid, p_ticker text, p_limit int, p_before text default null)
returns text
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_pos int;
begin
  perform pg_advisory_xact_lock(hashtextextended('watchlist:' || p_user::text, 0));
  if not exists (select 1 from public.stocks where ticker = p_ticker and market <> 'index') then
    return 'unknown';
  end if;
  if exists (select 1 from public.watchlist_items where user_id = p_user and ticker = p_ticker) then
    return 'already';
  end if;
  if (select count(*) from public.watchlist_items where user_id = p_user) >= p_limit then
    return 'full';
  end if;
  select position into v_pos from public.watchlist_items where user_id = p_user and ticker = p_before;
  if v_pos is null then
    select coalesce(max(position), 0) + 1 into v_pos from public.watchlist_items where user_id = p_user;
  else
    update public.watchlist_items set position = position + 1 where user_id = p_user and position >= v_pos;
  end if;
  insert into public.watchlist_items (user_id, ticker, position) values (p_user, p_ticker, v_pos);
  return 'added';
end;
$$;

create or replace function public.watchlist_remove(p_user uuid, p_ticker text)
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('watchlist:' || p_user::text, 0));
  delete from public.watchlist_items where user_id = p_user and ticker = p_ticker;
end;
$$;

-- The reader's new order. A stock not named (added in another tab meanwhile) keeps its
-- place after the named ones; a name that is not on the list is ignored.
create or replace function public.watchlist_order(p_user uuid, p_tickers text[])
returns void
language plpgsql security definer set search_path = public, pg_temp
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('watchlist:' || p_user::text, 0));
  with named as (
    select t.ticker, min(t.n) as n from unnest(p_tickers) with ordinality as t(ticker, n) group by t.ticker
  ), ranked as (
    select i.ticker, row_number() over (order by named.n nulls last, i.position, i.added_at, i.ticker) as pos
      from public.watchlist_items i left join named on named.ticker = i.ticker
     where i.user_id = p_user
  )
  update public.watchlist_items i set position = ranked.pos
    from ranked where i.user_id = p_user and i.ticker = ranked.ticker and i.position is distinct from ranked.pos;
end;
$$;

revoke all on function public.get_watchlist(uuid, int) from public, anon, authenticated;
revoke all on function public.get_watch_detail(uuid, text, int) from public, anon, authenticated;
revoke all on function public.watchlist_add(uuid, text, int, text) from public, anon, authenticated;
revoke all on function public.watchlist_remove(uuid, text) from public, anon, authenticated;
revoke all on function public.watchlist_order(uuid, text[]) from public, anon, authenticated;
grant execute on function public.get_watchlist(uuid, int) to service_role;
grant execute on function public.get_watch_detail(uuid, text, int) to service_role;
grant execute on function public.watchlist_add(uuid, text, int, text) to service_role;
grant execute on function public.watchlist_remove(uuid, text) to service_role;
grant execute on function public.watchlist_order(uuid, text[]) to service_role;
