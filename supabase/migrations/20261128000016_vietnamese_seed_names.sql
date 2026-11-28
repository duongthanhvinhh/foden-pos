-- 0016: the workspace was seeded with English names (0005). The dashboard is used in Vietnamese,
-- so the seeded defaults are renamed. Only rows that still carry the exact seeded name are
-- touched: anything the owner already renamed (e.g. "Vibe Coding") is kept.
-- Kept as is: AI, IELTS, Gym, Pickleball, MVP (same in both languages), metric keys (identifiers).
-- Pure ASCII on purpose (see 0007): Vietnamese text is written as U&'' escapes.

-- Knowledge base categories
update public.note_categories set name = case name
    when 'English'                then U&'Ti\1EBFng Anh'
    when 'Chinese'                then U&'Ti\1EBFng Trung'
    when 'Master''s Degree'       then U&'Th\1EA1c s\0129'
    when 'Software Engineering'   then U&'K\1EF9 thu\1EADt ph\1EA7n m\1EC1m'
    when 'Productivity'           then U&'N\0103ng su\1EA5t'
    when 'Life Notes'             then U&'Ghi ch\00E9p cu\1ED9c s\1ED1ng'
  end
where name in ('English', 'Chinese', 'Master''s Degree', 'Software Engineering', 'Productivity', 'Life Notes');

-- Habits
update public.habits set name = case name
    when 'Coding'       then U&'L\1EADp tr\00ECnh'
    when 'Chinese'      then U&'Ti\1EBFng Trung'
    when 'Reading'      then U&'\0110\1ECDc s\00E1ch'
    when 'Exercise'     then U&'T\1EADp th\1EC3 d\1EE5c'
    when 'Meditation'   then U&'Thi\1EC1n'
  end
where name in ('Coding', 'Chinese', 'Reading', 'Exercise', 'Meditation');

-- Sports
update public.sports set name = case name
    when 'Football'    then U&'B\00F3ng \0111\00E1'
    when 'Running'     then U&'Ch\1EA1y b\1ED9'
    when 'Badminton'   then U&'C\1EA7u l\00F4ng'
    when 'Swimming'    then U&'B\01A1i l\1ED9i'
    when 'Cycling'     then U&'\0110\1EA1p xe'
  end
where name in ('Football', 'Running', 'Badminton', 'Swimming', 'Cycling');

-- Sport metrics (labels only; keys stay, they identify the stored values)
update public.sport_metrics set label = case label
    when 'Goals'          then U&'B\00E0n th\1EAFng'
    when 'Assists'        then U&'Ki\1EBFn t\1EA1o'
    when 'Distance'       then U&'Qu\00E3ng \0111\01B0\1EDDng'
    when 'Calories'       then 'Calo'
    when 'Workout type'   then U&'Lo\1EA1i b\00E0i t\1EADp'
    when 'Sets'           then U&'S\1ED1 hi\1EC7p'
    when 'Reps'           then U&'S\1ED1 l\1EA7n'
    when 'Weight'         then U&'M\1EE9c t\1EA1'
    when 'Matches'        then U&'S\1ED1 tr\1EADn'
    when 'Wins'           then U&'Th\1EAFng'
    when 'Losses'         then 'Thua'
  end
where label in ('Goals', 'Assists', 'Distance', 'Calories', 'Workout type', 'Sets', 'Reps', 'Weight', 'Matches', 'Wins', 'Losses');

-- Learning tracks (the level labels are translated separately, see 0015)
update public.learning_tracks set name = case name
    when 'Chinese (HSK)'   then U&'Ti\1EBFng Trung (HSK)'
  end
where name in ('Chinese (HSK)');
