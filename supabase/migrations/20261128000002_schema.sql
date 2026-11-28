-- 0002: core schema
-- Convention: user_id defaults to auth.uid(); the application never sends it.

-- ───────────────────────────── Identity & Profile ─────────────────────────────
create table public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  full_name          text not null default '',
  headline           text not null default 'Software Engineer',
  tagline            text not null default '',
  tagline_vi         text not null default '',
  bio                text not null default '',
  bio_vi             text not null default '',
  career_summary     text not null default '',
  career_summary_vi  text not null default '',
  avatar_url         text,
  cv_url             text,
  email              text,
  phone              text,
  location           text,
  birth_date         date,
  is_public          boolean not null default true,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create table public.educations (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  institution  text not null check (char_length(institution) between 1 and 200),
  degree       text not null check (char_length(degree) between 1 and 200),
  field        text,
  start_year   int check (start_year between 1950 and 2100),
  end_year     int check (end_year between 1950 and 2100),
  status       text not null default 'completed' check (status in ('completed', 'in_progress')),
  description  text,
  sort_order   int not null default 0,
  is_public    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.languages (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name         text not null check (char_length(name) between 1 and 100),
  level        text not null default '',
  certificate  text,
  score        text,
  target       text,
  sort_order   int not null default 0,
  is_public    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.certificates (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 200),
  issuer      text,
  issued_at   date,
  url         text,
  sort_order  int not null default 0,
  is_public   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.achievements (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text,
  achieved_at  date,
  sort_order   int not null default 0,
  is_public    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.social_links (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  platform    text not null check (platform in ('github', 'linkedin', 'facebook', 'email', 'x', 'youtube', 'website', 'other')),
  url         text not null check (char_length(url) between 1 and 500),
  label       text,
  sort_order  int not null default 0,
  is_public   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.timeline_events (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  year            int not null check (year between 1950 and 2100),
  title           text not null check (char_length(title) between 1 and 200),
  title_vi        text not null default '',
  description     text not null default '',
  description_vi  text not null default '',
  icon            text,
  sort_order      int not null default 0,
  is_public       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.interest_areas (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  icon            text not null default '✨',
  title           text not null check (char_length(title) between 1 and 120),
  title_vi        text not null default '',
  description     text not null default '',
  description_vi  text not null default '',
  progress        int check (progress between 0 and 100),
  sort_order      int not null default 0,
  is_public       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create table public.focus_areas (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title           text not null check (char_length(title) between 1 and 120),
  title_vi        text not null default '',
  description     text not null default '',
  description_vi  text not null default '',
  progress        int not null default 0 check (progress between 0 and 100),
  sort_order      int not null default 0,
  is_public       boolean not null default true,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- ─────────────────────────────────── Goals ───────────────────────────────────
create table public.goals (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 200),
  description   text,
  horizon       text not null default 'short' check (horizon in ('short', 'long')),
  category      text not null default 'personal',
  priority      text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  status        text not null default 'active' check (status in ('active', 'completed', 'archived')),
  progress      int not null default 0 check (progress between 0 and 100),
  start_date    date not null default current_date,
  target_date   date,
  completed_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint goals_dates_valid check (target_date is null or target_date >= start_date)
);
create index goals_user_status_idx on public.goals (user_id, status);

create table public.goal_progress (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  goal_id      uuid not null references public.goals (id) on delete cascade,
  value        int not null check (value between 0 and 100),
  note         text,
  recorded_at  timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index goal_progress_goal_idx on public.goal_progress (goal_id, recorded_at desc);

-- ────────────────────────────────── Calendar ─────────────────────────────────
create table public.events (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text,
  category     text not null default 'personal' check (category in ('work', 'study', 'sport', 'personal', 'health', 'social', 'other')),
  priority     text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  start_at     timestamptz not null,
  end_at       timestamptz not null,
  all_day      boolean not null default false,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint events_range_valid check (end_at >= start_at)
);
create index events_user_start_idx on public.events (user_id, start_at);

-- ────────────────────────────────── Blog ─────────────────────────────────────
create table public.blog_categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  slug        text not null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, slug)
);

create table public.blogs (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id      uuid references public.blog_categories (id) on delete set null,
  title            text not null check (char_length(title) between 1 and 200),
  slug             text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  locale           text not null default 'en' check (locale in ('en', 'vi')),
  excerpt          text,
  content_html     text not null default '',
  content_json     jsonb,
  content_text     text not null default '',
  cover_url        text,
  status           text not null default 'draft' check (status in ('draft', 'published')),
  tags             text[] not null default '{}',
  seo_title        text,
  seo_description  text,
  reading_time     int not null default 1,
  view_count       int not null default 0,
  published_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  search_vector    tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(content_text, '')), 'C')
  ) stored,
  unique (user_id, slug)
);
create index blogs_user_status_idx on public.blogs (user_id, status, published_at desc);
create index blogs_search_idx on public.blogs using gin (search_vector);
create index blogs_tags_idx on public.blogs using gin (tags);

create table public.blog_images (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  blog_id       uuid references public.blogs (id) on delete cascade,
  storage_path  text not null,
  url           text not null,
  alt           text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index blog_images_blog_idx on public.blog_images (blog_id);

-- ─────────────────────────────── Knowledge base ──────────────────────────────
create table public.note_categories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  icon        text,
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, name)
);

create table public.notes (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  category_id    uuid references public.note_categories (id) on delete set null,
  title          text not null check (char_length(title) between 1 and 200),
  content_html   text not null default '',
  content_text   text not null default '',
  tags           text[] not null default '{}',
  pinned         boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  search_vector  tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(content_text, '')), 'B')
  ) stored
);
create index notes_user_updated_idx on public.notes (user_id, updated_at desc);
create index notes_search_idx on public.notes using gin (search_vector);
create index notes_tags_idx on public.notes using gin (tags);

-- ─────────────────────────────────── Habits ──────────────────────────────────
create table public.habits (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name             text not null check (char_length(name) between 1 and 80),
  icon             text not null default '✅',
  color            text not null default '#22C55E',
  target_per_week  int not null default 7 check (target_per_week between 1 and 7),
  archived         boolean not null default false,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.habit_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  habit_id    uuid not null references public.habits (id) on delete cascade,
  logged_on   date not null,
  note        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (habit_id, logged_on)
);
create index habit_logs_user_date_idx on public.habit_logs (user_id, logged_on);

-- ────────────────────────────────── Learning ─────────────────────────────────
create table public.learning_tracks (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind           text not null check (kind in ('ielts', 'chinese', 'masters', 'custom')),
  name           text not null check (char_length(name) between 1 and 120),
  current_level  text,
  target_level   text,
  current_score  numeric(5, 2),
  target_score   numeric(5, 2),
  baseline_score numeric(5, 2),
  progress       int not null default 0 check (progress between 0 and 100),
  target_date    date,
  is_public      boolean not null default true,
  sort_order     int not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.learning_subjects (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  track_id    uuid not null references public.learning_tracks (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 200),
  credits     numeric(4, 1) not null default 3 check (credits > 0),
  grade       numeric(4, 2) check (grade between 0 and 10),
  status      text not null default 'planned' check (status in ('planned', 'in_progress', 'completed')),
  semester    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index learning_subjects_track_idx on public.learning_subjects (track_id);

create table public.learning_logs (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  track_id    uuid not null references public.learning_tracks (id) on delete cascade,
  logged_on   date not null default current_date,
  minutes     int not null check (minutes between 1 and 1440),
  activity    text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index learning_logs_user_date_idx on public.learning_logs (user_id, logged_on);

-- ────────────────────────────────── Reading ──────────────────────────────────
create table public.books (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 300),
  author        text,
  status        text not null default 'wishlist' check (status in ('reading', 'completed', 'wishlist')),
  total_pages   int check (total_pages > 0),
  current_page  int not null default 0 check (current_page >= 0),
  rating        int check (rating between 1 and 5),
  cover_url     text,
  started_at    date,
  finished_at   date,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint books_pages_valid check (total_pages is null or current_page <= total_pages)
);
create index books_user_status_idx on public.books (user_id, status);

create table public.book_notes (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  book_id     uuid not null references public.books (id) on delete cascade,
  content     text not null check (char_length(content) between 1 and 5000),
  page        int,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index book_notes_book_idx on public.book_notes (book_id);

-- ─────────────────────────────────── Sports ──────────────────────────────────
create table public.sports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 80),
  icon        text not null default '🏅',
  color       text not null default '#22C55E',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, name)
);

create table public.sport_metrics (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sport_id    uuid not null references public.sports (id) on delete cascade,
  key         text not null check (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  label       text not null,
  unit        text,
  data_type   text not null default 'number' check (data_type in ('number', 'text', 'boolean')),
  sort_order  int not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (sport_id, key)
);

create table public.sport_sessions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sport_id          uuid not null references public.sports (id) on delete cascade,
  session_date      date not null default current_date,
  duration_minutes  int not null check (duration_minutes between 1 and 1440),
  location          text,
  notes             text,
  metrics           jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index sport_sessions_user_date_idx on public.sport_sessions (user_id, session_date);

-- ──────────────────────────────── Intelligence ───────────────────────────────
create table public.ai_conversations (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null default 'New conversation',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index ai_conversations_user_idx on public.ai_conversations (user_id, updated_at desc);

create table public.ai_messages (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id  uuid not null references public.ai_conversations (id) on delete cascade,
  role             text not null check (role in ('user', 'model')),
  content          text not null,
  tokens           int,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at);

create table public.ai_insights (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind          text not null check (kind in ('daily', 'weekly', 'monthly')),
  period_start  date not null,
  score         int check (score between 0 and 100),
  content       jsonb not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, kind, period_start)
);

create table public.analytics (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period        text not null check (period in ('day', 'week', 'month')),
  period_start  date not null,
  metrics       jsonb not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, period, period_start)
);

-- ────────────────────────────────── Settings ─────────────────────────────────
create table public.settings (
  user_id                    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  timezone                   text not null default 'Asia/Ho_Chi_Minh',
  locale                     text not null default 'en' check (locale in ('en', 'vi')),
  weekly_study_goal_minutes  int not null default 600 check (weekly_study_goal_minutes between 0 and 10080),
  monthly_reading_goal       int not null default 2 check (monthly_reading_goal between 0 and 100),
  weekly_sport_goal_sessions int not null default 3 check (weekly_sport_goal_sessions between 0 and 50),
  ai_enabled                 boolean not null default true,
  created_at                 timestamptz not null default now(),
  updated_at                 timestamptz not null default now()
);

-- ─────────────────────────────────── Contact ─────────────────────────────────
create table public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 120),
  email       text not null check (char_length(email) between 3 and 200 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  subject     text check (char_length(subject) <= 200),
  message     text not null check (char_length(message) between 1 and 5000),
  is_read     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index contact_messages_owner_idx on public.contact_messages (owner_id, created_at desc);

-- ─────────────────────────── updated_at triggers ─────────────────────────────
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','educations','languages','certificates','achievements','social_links',
    'timeline_events','interest_areas','focus_areas','goals','goal_progress','events',
    'blog_categories','blogs','blog_images','note_categories','notes','habits','habit_logs',
    'learning_tracks','learning_subjects','learning_logs','books','book_notes','sports',
    'sport_metrics','sport_sessions','ai_conversations','ai_messages','ai_insights',
    'analytics','settings','contact_messages'
  ] loop
    perform public.attach_updated_at(('public.' || t)::regclass);
  end loop;
end $$;

-- FK indexes on user_id for every owned table
do $$
declare t text;
begin
  foreach t in array array[
    'educations','languages','certificates','achievements','social_links','timeline_events',
    'interest_areas','focus_areas','goal_progress','blog_categories','blog_images',
    'note_categories','habits','learning_tracks','learning_subjects','book_notes','sports',
    'sport_metrics','ai_messages','ai_insights','analytics'
  ] loop
    execute format('create index if not exists %I on public.%I (user_id)', t || '_user_idx', t);
  end loop;
end $$;
