-- The onboarding tour's place-marker (simplify plan, PR #189; docs/onboarding-plan.md).
--
-- NULL means "never prompted": every account that existed before the tour keeps NULL and is
-- left alone (owner: existing users are not prompted). Only the first acknowledgement of the
-- disclaimer (app/(app)/actions.ts) writes the first value, {"status":"due"}.
--
-- It is the reader's own bookmark and nothing reads it to decide ACCESS, so `authenticated`
-- may update it like display_name. The check keeps it a small object with a known status, so
-- a hand-made request cannot park arbitrary data on the row.

alter table public.profiles add column if not exists tour_progress jsonb;

alter table public.profiles drop constraint if exists profiles_tour_progress_shape;
alter table public.profiles add constraint profiles_tour_progress_shape check (
  tour_progress is null
  or (
    jsonb_typeof(tour_progress) = 'object'
    and coalesce(tour_progress->>'status', '') in ('due', 'active', 'later', 'done')
    and octet_length(tour_progress::text) <= 1000
  )
);

comment on column public.profiles.tour_progress is
  'Where this reader is in the onboarding tour (web/lib/tour/progress.ts). NULL = never prompted. Not an access control: nothing paid reads it.';

-- UPDATE on profiles is granted per COLUMN (20260825010000): a new column is unwritable
-- until it is named here.
grant update (tour_progress) on public.profiles to authenticated;
