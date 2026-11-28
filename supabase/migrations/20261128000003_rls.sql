-- 0003: row level security
-- Every owned table: the authenticated owner has full access to their rows.
do $$
declare t text;
begin
  foreach t in array array[
    'educations','languages','certificates','achievements','social_links','timeline_events',
    'interest_areas','focus_areas','goals','goal_progress','events','blog_categories','blogs',
    'blog_images','note_categories','notes','habits','habit_logs','learning_tracks',
    'learning_subjects','learning_logs','books','book_notes','sports','sport_metrics',
    'sport_sessions','ai_conversations','ai_messages','ai_insights','analytics','settings'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$
      create policy "%1$s_owner_all" on public.%1$I
        for all to authenticated
        using ((select auth.uid()) = user_id)
        with check ((select auth.uid()) = user_id)
    $p$, t);
  end loop;
end $$;

-- Public read for portfolio content flagged is_public.
do $$
declare t text;
begin
  foreach t in array array[
    'educations','languages','certificates','achievements','social_links','timeline_events',
    'interest_areas','focus_areas','learning_tracks'
  ] loop
    execute format($p$
      create policy "%1$s_public_read" on public.%1$I
        for select to anon, authenticated
        using (is_public)
    $p$, t);
  end loop;
end $$;

-- Profiles: id is the owner key.
alter table public.profiles enable row level security;
create policy "profiles_owner_all" on public.profiles
  for all to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "profiles_public_read" on public.profiles
  for select to anon, authenticated
  using (is_public);

-- Blogs & categories: published posts are public.
create policy "blogs_public_read" on public.blogs
  for select to anon, authenticated
  using (status = 'published' and published_at <= now());
create policy "blog_categories_public_read" on public.blog_categories
  for select to anon, authenticated
  using (true);

-- Learning logs stay private; the public learning preview only receives daily
-- aggregates for public tracks through this function (no notes/activities leak).
create or replace function public.public_study_minutes(p_owner uuid, p_days int default 28)
returns table (day date, minutes bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select ll.logged_on as day, sum(ll.minutes)::bigint as minutes
    from public.learning_logs ll
    join public.learning_tracks lt on lt.id = ll.track_id and lt.is_public
   where ll.user_id = p_owner
     and ll.logged_on >= current_date - least(greatest(p_days, 1), 366)
   group by ll.logged_on
   order by ll.logged_on;
$$;
revoke all on function public.public_study_minutes(uuid, int) from public;
grant execute on function public.public_study_minutes(uuid, int) to anon, authenticated;

-- Contact messages: anyone may insert (constraints limit size); only the owner reads.
alter table public.contact_messages enable row level security;
create policy "contact_messages_insert_any" on public.contact_messages
  for insert to anon, authenticated
  with check (is_read = false);
create policy "contact_messages_owner_read" on public.contact_messages
  for select to authenticated
  using ((select auth.uid()) = owner_id);
create policy "contact_messages_owner_update" on public.contact_messages
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "contact_messages_owner_delete" on public.contact_messages
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

-- Atomic, RLS-safe view counter for published posts.
create or replace function public.increment_blog_view(p_blog_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.blogs
     set view_count = view_count + 1
   where id = p_blog_id and status = 'published';
$$;
revoke all on function public.increment_blog_view(uuid) from public;
grant execute on function public.increment_blog_view(uuid) to anon, authenticated;
