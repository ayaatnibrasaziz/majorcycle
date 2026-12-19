-- The screener keeps recently read price packs in its own memory (api/analyze.py,
-- _PACK_CACHE) and needs to know, cheaply, whether a pack it holds is still current.
-- `version` is bumped by the price_bars trigger whenever a ticker's bars change, so
-- asking for the versions of 25 tickers reads one small heap row each and none of
-- the ~200 KB packs: a whole screen that is already in memory costs 36 tiny reads
-- instead of ~865 large ones (2026-12-19).
--
-- SECURITY DEFINER because mc_bars_reader has no table grant (it reads the packs only
-- through get_cycle_bars_packed); server-only like everything else on this table.

create or replace function public.get_cycle_pack_versions(p_tickers text[])
returns table (ticker text, version bigint)
language sql
stable
security definer
set search_path to 'public'
as $$
  select p.ticker, p.version
    from public.price_bars_cycle_pack p
   where p.ticker = any(p_tickers);
$$;

revoke all on function public.get_cycle_pack_versions(text[]) from public, anon, authenticated;
grant execute on function public.get_cycle_pack_versions(text[]) to service_role, mc_bars_reader;
