-- Optional: personal portfolio content for the owner account.
-- Usage: replace the email below, then run in the Supabase SQL editor after the owner user exists.
-- Content is written once in English; afterwards use Dashboard -> Settings -> "Translate all public content"
-- to generate the Vietnamese version (or edit it by hand in each form).
do $$
declare
  v_uid uuid := (select id from auth.users where email = 'owner@example.com');
begin
  if v_uid is null then
    raise exception 'Owner user not found. Create it in Supabase Auth first and update the email in seed.sql.';
  end if;

  update public.profiles set
    full_name         = 'Your Full Name',
    headline          = 'Software Engineer',
    tagline           = 'An IT guy - only turning on YOLO mode if the situation deserves it.',
    bio               = 'Software Engineer and lifelong learner exploring how AI can amplify human capability. I build systems that improve productivity, learning and long-term growth.',
    career_summary    = 'Software Engineer since 2022, pursuing a Master''s in IT Management with a focus on IT governance, digital transformation and AI integration.',
    birth_date        = '1999-06-17'
  where id = v_uid;

  insert into public.educations (user_id, institution, degree, field, start_year, end_year, status, sort_order) values
    (v_uid, 'University of Transport Ho Chi Minh City', 'Bachelor of Engineering', 'Information Technology', 2017, 2021, 'completed', 1),
    (v_uid, 'University of Sciences, Hue University', 'Master''s Degree', 'Information Technology Management', 2024, null, 'in_progress', 2);

  insert into public.languages (user_id, name, level, certificate, score, target, sort_order) values
    (v_uid, 'English', 'Professional', '875', 1),
    (v_uid, 'Chinese', 'Elementary', '2', 2);

  insert into public.timeline_events (user_id, year, title, description, icon, sort_order) values
    (v_uid, 2017, 'Entered university', 'Started IT at the University of Transport HCMC.', '🎒', 1),
    (v_uid, 2021, 'Graduated', 'Bachelor of Engineering in Information Technology.', '🎓', 2),
    (v_uid, 2022, 'Software Engineer', 'Started my professional software engineering career.', '💼', 3),
    (v_uid, 2024, 'Master''s Degree', 'Began the Master''s in IT Management at Hue University of Sciences.', '📘', 4),
    (v_uid, 2025, 'AI Exploration', 'Deep dive into AI integration and productivity systems.', '🤖', 5);

  insert into public.interest_areas (user_id, icon, title, description, sort_order) values
    (v_uid, '🤖', 'AI & Human Productivity', 'Exploring how AI can amplify human capability, improve knowledge management and simplify everyday decision-making.', 1),
    (v_uid, '🎓', 'Learning & Education', 'Pursuing a Master''s degree while continuously developing professional and personal skills.', 2),
    (v_uid, '🌏', 'Languages & Global Communication', 'Improving IELTS and Chinese for broader opportunities and global communication.', 3),
    (v_uid, '💼', 'Technology & Leadership', 'Interested in the intersection of software engineering, IT governance, digital transformation and leadership.', 4),
    (v_uid, '🏅', 'Sports & Well-being', 'Staying active through sports while building discipline, resilience and maintaining a healthy lifestyle.', 5),
    (v_uid, '🚀', 'Building Better Systems', 'Creating systems that improve productivity, learning and long-term personal growth.', 6);

  -- target: finite goal with a progress bar; ongoing: "now -> next milestone", no percentage.
  insert into public.focus_areas (user_id, title, kind, current_label, target_label, progress, sort_order) values
    (v_uid, 'AI Integration', 'ongoing', 'Bringing AI into everyday engineering work', 'Ship an internal AI tool', 0, 1),
    (v_uid, 'Master''s Degree', 'target', 'Year 1', 'Graduate', 30, 2),
    (v_uid, 'IELTS', 'target', '6.5', '7.5', 55, 3),
    (v_uid, 'Chinese', 'target', 'HSK 2', 'HSK 4', 25, 4),
    (v_uid, 'Career Growth', 'ongoing', 'Software Engineer', 'Senior / Tech Lead', 0, 5),
    (v_uid, 'Sports & Health', 'ongoing', 'Training 3 times a week', 'Keep it up for 6 months', 0, 6),
    (v_uid, 'Reading', 'target', '10 books', '24 books this year', 40, 7);
end $$;
