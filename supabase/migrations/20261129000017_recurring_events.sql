-- Recurring events (Google Calendar style).
--
-- A series is one row with `recurrence` set; its start_at/end_at are the first occurrence and
-- occurrences are expanded by the app in the owner's timezone.
--   recurrence        {freq: daily|weekly|monthly|yearly, interval, byWeekday?: [0=Mon..6], until?: date, count?}
--   series_end_at     end of the last occurrence (null = repeats forever), kept by the app for range queries
--   excluded_starts   occurrences deleted one by one ("Delete this event")
-- A one-off change to a single occurrence ("This event") is its own row pointing at the series:
--   recurring_event_id + original_start_at (the occurrence it replaces).

alter table public.events
  add column recurrence jsonb,
  add column series_end_at timestamptz,
  add column excluded_starts timestamptz[] not null default '{}',
  add column recurring_event_id uuid references public.events (id) on delete cascade,
  add column original_start_at timestamptz;

alter table public.events
  add constraint events_override_shape check ((recurring_event_id is null) = (original_start_at is null)),
  add constraint events_override_not_series check (recurring_event_id is null or recurrence is null),
  add constraint events_recurrence_object check (recurrence is null or jsonb_typeof(recurrence) = 'object');

create index events_series_idx on public.events (user_id, start_at) where recurrence is not null;
create unique index events_override_unique on public.events (recurring_event_id, original_start_at) where recurring_event_id is not null;
