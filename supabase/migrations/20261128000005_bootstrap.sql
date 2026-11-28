-- 0005: bootstrap a new user's workspace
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
    (v_uid, 'AI', '🤖', 1),
    (v_uid, 'English', '🇬🇧', 2),
    (v_uid, 'Chinese', '🇨🇳', 3),
    (v_uid, 'Master''s Degree', '🎓', 4),
    (v_uid, 'Software Engineering', '💻', 5),
    (v_uid, 'Productivity', '⚡', 6),
    (v_uid, 'Life Notes', '📝', 7);

  insert into public.habits (user_id, name, icon, sort_order) values
    (v_uid, 'Coding', '💻', 1),
    (v_uid, 'IELTS', '🇬🇧', 2),
    (v_uid, 'Chinese', '🇨🇳', 3),
    (v_uid, 'Reading', '📚', 4),
    (v_uid, 'Exercise', '🏃', 5),
    (v_uid, 'Meditation', '🧘', 6);

  insert into public.learning_tracks (user_id, kind, name, current_level, target_level, current_score, target_score, baseline_score, sort_order) values
    (v_uid, 'ielts',   'IELTS',           'Band 6.0', 'Band 7.5', 6.0, 7.5, 5.5, 1),
    (v_uid, 'chinese', 'Chinese (HSK)',   'HSK 2',    'HSK 4',    2,   4,   1,   2),
    (v_uid, 'masters', 'Master of IT Management', 'Year 1', 'Graduate', null, null, null, 3);

  -- Sports with their default dynamic metrics.
  insert into public.sports (user_id, name, icon) values (v_uid, 'Football', '⚽') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, unit, sort_order) values
    (v_uid, v_sport, 'goals', 'Goals', null, 1),
    (v_uid, v_sport, 'assists', 'Assists', null, 2);
  insert into public.sport_metrics (user_id, sport_id, key, label, data_type, sort_order) values
    (v_uid, v_sport, 'mvp', 'MVP', 'boolean', 3);

  insert into public.sports (user_id, name, icon) values (v_uid, 'Running', '🏃') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, unit, sort_order) values
    (v_uid, v_sport, 'distance', 'Distance', 'km', 1),
    (v_uid, v_sport, 'calories', 'Calories', 'kcal', 2);

  insert into public.sports (user_id, name, icon) values (v_uid, 'Gym', '🏋️') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, unit, data_type, sort_order) values
    (v_uid, v_sport, 'workout_type', 'Workout type', null, 'text', 1),
    (v_uid, v_sport, 'sets', 'Sets', null, 'number', 2),
    (v_uid, v_sport, 'reps', 'Reps', null, 'number', 3),
    (v_uid, v_sport, 'weight', 'Weight', 'kg', 'number', 4);

  insert into public.sports (user_id, name, icon) values (v_uid, 'Badminton', '🏸') returning id into v_sport;
  insert into public.sport_metrics (user_id, sport_id, key, label, sort_order) values
    (v_uid, v_sport, 'matches', 'Matches', 1),
    (v_uid, v_sport, 'wins', 'Wins', 2),
    (v_uid, v_sport, 'losses', 'Losses', 3);

  insert into public.sports (user_id, name, icon) values
    (v_uid, 'Swimming', '🏊'),
    (v_uid, 'Cycling', '🚴'),
    (v_uid, 'Pickleball', '🏓');

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
