-- The avatar is a crop chosen by the owner (avatar_url); visitors who open it see the full photo.
alter table public.profiles
  add column if not exists avatar_original_url text check (char_length(avatar_original_url) <= 1000);
