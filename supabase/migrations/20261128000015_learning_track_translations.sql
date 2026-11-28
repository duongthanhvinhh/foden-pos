-- Level labels of a learning track ("Year 2" -> "Graduate", "HSK 1" -> "HSK 4") are shown on the
-- public site, so they become bilingual like the other public content: written once in
-- content_locale, the other language stored in content_translations (auto or hand-edited).
-- Pure ASCII on purpose (see 0007).
alter table public.learning_tracks
  add column if not exists content_locale text not null default 'en' check (content_locale in ('en', 'vi'));

alter table public.content_translations drop constraint if exists content_translations_entity_type_check;
alter table public.content_translations add constraint content_translations_entity_type_check check (entity_type in (
  'profile', 'interest_area', 'focus_area', 'timeline_event',
  'education', 'achievement', 'blog', 'learning_track'));

drop trigger if exists delete_translations on public.learning_tracks;
create trigger delete_translations after delete on public.learning_tracks
  for each row execute function public.delete_content_translations('learning_track');

-- Synced focus areas show the track's levels, so the function now also returns the track id and
-- its language, letting the app apply the stored translation. A changed return type needs a drop.
drop function if exists public.public_focus_links(uuid);
create function public.public_focus_links(p_owner uuid)
returns table (
  focus_id uuid,
  source text,
  goal_progress int,
  goal_status text,
  goal_target_date date,
  track_id uuid,
  track_content_locale text,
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
    t.id,
    t.content_locale,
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
