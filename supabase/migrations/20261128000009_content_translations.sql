-- 0009: write-once bilingual content.
-- The owner writes public content in one language (content_locale); the app stores the
-- machine translation (Gemini) for the other language here. Translations can be edited by
-- hand (source = 'manual'), which protects them from being overwritten by re-translation.
-- Pure ASCII on purpose (see 0007).

create table public.content_translations (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entity_type    text not null check (entity_type in (
                   'profile', 'interest_area', 'focus_area', 'timeline_event',
                   'education', 'achievement', 'blog')),
  entity_id      uuid not null,
  field          text not null check (field ~ '^[a-zA-Z]{1,40}$'),
  locale         text not null check (locale in ('en', 'vi')),
  source_locale  text not null check (source_locale in ('en', 'vi')),
  value          text not null,
  source         text not null default 'auto' check (source in ('auto', 'manual')),
  -- hash of the source text this translation was made from; a different hash = stale
  source_hash    text,
  -- mirrors whether the source entity is public/published, so anonymous visitors can
  -- read translations of public content only (never drafts or private items)
  is_public      boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint content_translations_locale_differs check (locale <> source_locale),
  unique (entity_type, entity_id, field, locale)
);
create index content_translations_entity_idx on public.content_translations (entity_type, entity_id);
create index content_translations_user_idx on public.content_translations (user_id);
select public.attach_updated_at('public.content_translations'::regclass);

alter table public.content_translations enable row level security;
create policy "content_translations_owner_all" on public.content_translations
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "content_translations_public_read" on public.content_translations
  for select to anon, authenticated
  using (is_public);

grant select, insert, update, delete on public.content_translations to authenticated;
grant select on public.content_translations to anon;

-- Which language each translatable entity was written in.
alter table public.profiles        add column content_locale text not null default 'en' check (content_locale in ('en', 'vi'));
alter table public.interest_areas  add column content_locale text not null default 'en' check (content_locale in ('en', 'vi'));
alter table public.focus_areas     add column content_locale text not null default 'en' check (content_locale in ('en', 'vi'));
alter table public.timeline_events add column content_locale text not null default 'en' check (content_locale in ('en', 'vi'));
alter table public.educations      add column content_locale text not null default 'en' check (content_locale in ('en', 'vi'));
alter table public.achievements    add column content_locale text not null default 'en' check (content_locale in ('en', 'vi'));
-- blogs.locale already records the language a post was written in.

-- Keep any Vietnamese text entered in the old *_vi columns as manual translations.
insert into public.content_translations (user_id, entity_type, entity_id, field, locale, source_locale, value, source, is_public)
select p.id, 'profile', p.id, f.field, 'vi', 'en', f.value, 'manual', p.is_public
from public.profiles p
cross join lateral (values ('bio', p.bio_vi), ('careerSummary', p.career_summary_vi)) as f(field, value)
where coalesce(f.value, '') <> ''
on conflict do nothing;

insert into public.content_translations (user_id, entity_type, entity_id, field, locale, source_locale, value, source, is_public)
select t.user_id, 'interest_area', t.id, f.field, 'vi', 'en', f.value, 'manual', t.is_public
from public.interest_areas t
cross join lateral (values ('title', t.title_vi), ('description', t.description_vi)) as f(field, value)
where coalesce(f.value, '') <> ''
on conflict do nothing;

insert into public.content_translations (user_id, entity_type, entity_id, field, locale, source_locale, value, source, is_public)
select t.user_id, 'focus_area', t.id, f.field, 'vi', 'en', f.value, 'manual', t.is_public
from public.focus_areas t
cross join lateral (values ('title', t.title_vi), ('description', t.description_vi)) as f(field, value)
where coalesce(f.value, '') <> ''
on conflict do nothing;

insert into public.content_translations (user_id, entity_type, entity_id, field, locale, source_locale, value, source, is_public)
select t.user_id, 'timeline_event', t.id, f.field, 'vi', 'en', f.value, 'manual', t.is_public
from public.timeline_events t
cross join lateral (values ('title', t.title_vi), ('description', t.description_vi)) as f(field, value)
where coalesce(f.value, '') <> ''
on conflict do nothing;

-- Translations of an entity are removed together with the entity.
create or replace function public.delete_content_translations()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.content_translations
   where entity_type = tg_argv[0] and entity_id = old.id;
  return old;
end;
$$;

create trigger delete_translations after delete on public.profiles        for each row execute function public.delete_content_translations('profile');
create trigger delete_translations after delete on public.interest_areas  for each row execute function public.delete_content_translations('interest_area');
create trigger delete_translations after delete on public.focus_areas     for each row execute function public.delete_content_translations('focus_area');
create trigger delete_translations after delete on public.timeline_events for each row execute function public.delete_content_translations('timeline_event');
create trigger delete_translations after delete on public.educations      for each row execute function public.delete_content_translations('education');
create trigger delete_translations after delete on public.achievements    for each row execute function public.delete_content_translations('achievement');
create trigger delete_translations after delete on public.blogs           for each row execute function public.delete_content_translations('blog');
