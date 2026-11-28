-- A habit can be linked to an activity source so that logging the activity checks the habit off:
--   none           : manual check-ins only (default, previous behaviour)
--   learning_track : a study session (learning_logs) on that track counts for the day; link_id = track id
--   sport          : a sport session counts; link_id = sport id, or null for any sport
-- Nothing is copied: the app merges manual check-ins and linked activity when it reads them,
-- so the two can never drift apart. link_id has no FK (it points at different tables); a link
-- to a deleted track or sport simply matches nothing.
alter table public.habits
  add column if not exists link_type text not null default 'none' check (link_type in ('none', 'learning_track', 'sport')),
  add column if not exists link_id uuid;

alter table public.habits drop constraint if exists habits_link_valid;
alter table public.habits add constraint habits_link_valid check (
  (link_type = 'none' and link_id is null)
  or (link_type = 'learning_track' and link_id is not null)
  or link_type = 'sport'
);
