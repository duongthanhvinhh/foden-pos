-- Focus areas come in two kinds:
--   target  : a finite goal (IELTS 6.5 -> 7.5, 4/12 courses); shown with a progress bar.
--   ongoing : continuous work without an end (career, health); shown as "now -> next milestone",
--             because a percentage would not mean anything.
alter table public.focus_areas
  add column if not exists kind text not null default 'target' check (kind in ('target', 'ongoing')),
  add column if not exists current_label text not null default '' check (char_length(current_label) <= 200),
  add column if not exists target_label text not null default '' check (char_length(target_label) <= 200);
