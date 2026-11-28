-- A "target" focus area can take its progress from live data instead of a hand-typed number:
--   manual         : progress / labels typed in the focus form (default, previous behaviour)
--   goal           : progress and due date of one goal (goals stay private, see function below)
--   learning_track : level/score and progress of one learning track (IELTS, HSK, Master's)
alter table public.focus_areas
  add column if not exists source text not null default 'manual' check (source in ('manual', 'goal', 'learning_track')),
  add column if not exists source_id uuid;

alter table public.focus_areas drop constraint if exists focus_areas_source_valid;
alter table public.focus_areas add constraint focus_areas_source_valid check (
  (source = 'manual' and source_id is null) or (source <> 'manual' and source_id is not null and kind = 'target')
);

-- Live data behind synced focus areas, for the public site and the dashboard.
-- Goals are private (RLS), so this definer function exposes only what a focus area needs
-- (progress, status, due date) and only for goals the owner linked to a public focus area.
-- The owner also sees links on their private focus areas. Private tracks are hidden from visitors.
create or replace function public.public_focus_links(p_owner uuid)
returns table (
  focus_id uuid,
  source text,
  goal_progress int,
  goal_status text,
  goal_target_date date,
  track_kind text,
  track_current_level text,
  track_target_level text,
  track_current_score numeric,
  track_target_score numeric,
  track_baseline_score numeric,
  track_progress int,
  subject_credits_done numeric,
  subject_credits_total numeric
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    f.id,
    f.source,
    g.progress,
    g.status,
    g.target_date,
    t.kind,
    t.current_level,
    t.target_level,
    t.current_score,
    t.target_score,
    t.baseline_score,
    t.progress,
    (select coalesce(sum(s.credits) filter (where s.status = 'completed'), 0) from public.learning_subjects s where s.track_id = t.id),
    (select coalesce(sum(s.credits), 0) from public.learning_subjects s where s.track_id = t.id)
  from public.focus_areas f
  left join public.goals g
    on f.source = 'goal' and g.id = f.source_id and g.user_id = f.user_id
  left join public.learning_tracks t
    on f.source = 'learning_track' and t.id = f.source_id and t.user_id = f.user_id
   and (t.is_public or t.user_id = (select auth.uid()))
  where f.user_id = p_owner
    and f.source <> 'manual'
    and (f.is_public or f.user_id = (select auth.uid()));
$$;
revoke all on function public.public_focus_links(uuid) from public;
grant execute on function public.public_focus_links(uuid) to anon, authenticated;
