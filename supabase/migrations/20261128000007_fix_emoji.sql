-- 0007: repair emoji corrupted by a Mac Roman clipboard round-trip (e.g. U+F8FF + Latin-1 letters).
-- This file is deliberately pure ASCII: every emoji is written as a U&'' escape, so copying it
-- through any clipboard or terminal encoding cannot corrupt it again.
-- Only values containing the U+F8FF marker of the corruption are touched; user edits are kept.

-- Habits
update public.habits set icon = case name
    when 'Coding'     then U&'\+01F4BB'
    when 'IELTS'      then U&'\+01F1EC\+01F1E7'
    when 'Chinese'    then U&'\+01F1E8\+01F1F3'
    when 'Reading'    then U&'\+01F4DA'
    when 'Exercise'   then U&'\+01F3C3'
    when 'Meditation' then U&'\+01F9D8'
    else U&'\2705'
  end
where position(U&'\F8FF' in icon) > 0;

-- Note categories
update public.note_categories set icon = case name
    when 'AI'                   then U&'\+01F916'
    when 'English'              then U&'\+01F1EC\+01F1E7'
    when 'Chinese'              then U&'\+01F1E8\+01F1F3'
    when 'Master''s Degree'     then U&'\+01F393'
    when 'Software Engineering' then U&'\+01F4BB'
    when 'Productivity'         then U&'\26A1'
    when 'Life Notes'           then U&'\+01F4DD'
    else null
  end
where position(U&'\F8FF' in icon) > 0;

-- Sports
update public.sports set icon = case name
    when 'Football'   then U&'\26BD'
    when 'Running'    then U&'\+01F3C3'
    when 'Gym'        then U&'\+01F3CB\FE0F'
    when 'Badminton'  then U&'\+01F3F8'
    when 'Swimming'   then U&'\+01F3CA'
    when 'Cycling'    then U&'\+01F6B4'
    when 'Pickleball' then U&'\+01F3D3'
    else U&'\+01F3C5'
  end
where position(U&'\F8FF' in icon) > 0;

-- Any other corrupted icon columns (timeline / interest areas, if edited via the same clipboard)
update public.timeline_events set icon = null where position(U&'\F8FF' in icon) > 0;
update public.interest_areas  set icon = U&'\2728' where position(U&'\F8FF' in icon) > 0;

-- Column defaults
alter table public.interest_areas alter column icon set default U&'\2728';
alter table public.habits         alter column icon set default U&'\2705';
alter table public.sports         alter column icon set default U&'\+01F3C5';

-- Re-create the new-user bootstrap with escaped emoji (its stored body was corrupted too).
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := new.id;
  v_sport uuid;
begin
  insert into public.profiles (id, full_name, email)
  values (v_uid, coalesce(new.raw_user_meta_data ->> 'full_name', ''), new.email);

  insert into public.settings (user_id) values (v_uid);

  insert into public.note_categories (user_id, name, icon, sort_order) values
    (v_uid, 'AI', U&'\+01F916', 1),
    (v_uid, 'English', U&'\+01F1EC\+01F1E7', 2),
    (v_uid, 'Chinese', U&'\+01F1E8\+01F1F3', 3),
    (v_uid, 'Master''s Degree', U&'\+01F393', 4),
    (v_uid, 'Software Engineering', U&'\+01F4BB', 5),
    (v_uid, 'Productivity', U&'\26A1', 6),
    (v_uid, 'Life Notes', U&'\+01F4DD', 7);

  insert into public.habits (user_id, name, icon, sort_order) values
    (v_uid, 'Coding', U&'\+01F4BB', 1),
    (v_uid, 'IELTS', U&'\+01F1EC\+01F1E7', 2),
    (v_uid, 'Chinese', U&'\+01F1E8\+01F1F3', 3),
    (v_uid, 'Reading', U&'\+01F4DA', 4),
    (v_uid, 'Exercise', U&'\+01F3C3', 5),
    (v_uid, 'Meditation', U&'\+01F9D8', 6);

  insert into public.learning_tracks (user_id, kind, name, current_level, target_level, current_score, target_score, baseline_score, sort_order) values
    (v_uid, 'ielts',   'IELTS',                   'Band 6.0', 'Band 7.5', 6.0, 7.5, 5.5, 1),
    (v_uid, 'chinese', 'Chinese (HSK)',           'HSK 2',    'HSK 4',    2,   4,   1,   2),
    (v_uid, 'masters', 'Master of IT Management', 'Year 1',   'Graduate', null, null, null, 3);

  insert into public.sports (user_id, name, icon) values (v_uid, 'Football', U&'\26BD') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, unit, sort_order) values
    (v_uid, v_sport, 'goals', 'Goals', null, 1),
    (v_uid, v_sport, 'assists', 'Assists', null, 2);
  insert into public.sport_metrics (user_id, sport_id, key, label, data_type, sort_order) values
    (v_uid, v_sport, 'mvp', 'MVP', 'boolean', 3);

  insert into public.sports (user_id, name, icon) values (v_uid, 'Running', U&'\+01F3C3') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, unit, sort_order) values
    (v_uid, v_sport, 'distance', 'Distance', 'km', 1),
    (v_uid, v_sport, 'calories', 'Calories', 'kcal', 2);

  insert into public.sports (user_id, name, icon) values (v_uid, 'Gym', U&'\+01F3CB\FE0F') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, unit, data_type, sort_order) values
    (v_uid, v_sport, 'workout_type', 'Workout type', null, 'text', 1),
    (v_uid, v_sport, 'sets', 'Sets', null, 'number', 2),
    (v_uid, v_sport, 'reps', 'Reps', null, 'number', 3),
    (v_uid, v_sport, 'weight', 'Weight', 'kg', 'number', 4);

  insert into public.sports (user_id, name, icon) values (v_uid, 'Badminton', U&'\+01F3F8') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, sort_order) values
    (v_uid, v_sport, 'matches', 'Matches', 1),
    (v_uid, v_sport, 'wins', 'Wins', 2),
    (v_uid, v_sport, 'losses', 'Losses', 3);

  insert into public.sports (user_id, name, icon) values
    (v_uid, 'Swimming', U&'\+01F3CA'),
    (v_uid, 'Cycling', U&'\+01F6B4'),
    (v_uid, 'Pickleball', U&'\+01F3D3');

  return new;
end;
$$;

-- Verification: should return 0
select
  (select count(*) from public.habits where position(U&'\F8FF' in icon) > 0)
+ (select count(*) from public.note_categories where position(U&'\F8FF' in icon) > 0)
+ (select count(*) from public.sports where position(U&'\F8FF' in icon) > 0) as corrupted_icons_remaining;
