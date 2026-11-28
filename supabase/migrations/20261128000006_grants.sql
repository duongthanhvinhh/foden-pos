-- 0006: explicit table privileges for the Data API roles.
-- Newer Supabase projects do not auto-grant privileges on tables created via SQL.
-- RLS (0003) still decides WHICH rows each role sees; these grants decide WHETHER
-- the role may touch the table at all. Least privilege for anon.

grant usage on schema public to anon, authenticated;

-- Signed-in owner: full CRUD on every table; RLS restricts it to their own rows.
grant select, insert, update, delete on all tables in schema public to authenticated;

-- Anonymous visitors: read-only on public portfolio content (RLS: is_public / published).
grant select on
  public.profiles,
  public.educations,
  public.languages,
  public.certificates,
  public.achievements,
  public.social_links,
  public.timeline_events,
  public.interest_areas,
  public.focus_areas,
  public.learning_tracks,
  public.blogs,
  public.blog_categories
to anon;

-- Anonymous visitors may submit the contact form (RLS + check constraints limit it).
grant insert on public.contact_messages to anon;

-- RPCs used by the public site (already granted in 0003; repeated for idempotency).
grant execute on function public.public_study_minutes(uuid, int) to anon, authenticated;
grant execute on function public.increment_blog_view(uuid) to anon, authenticated;

-- Tables added by future migrations get the authenticated grant automatically.
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;
