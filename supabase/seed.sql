-- Optional: personal portfolio content for the owner account.
-- Usage: replace the email below, then run in the Supabase SQL editor after the owner user exists.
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
    tagline_vi        = 'Một anh IT - chỉ bật chế độ YOLO khi tình huống thực sự xứng đáng.',
    bio               = 'Software Engineer and lifelong learner exploring how AI can amplify human capability. I build systems that improve productivity, learning and long-term growth.',
    bio_vi            = 'Kỹ sư phần mềm và người học tập suốt đời, khám phá cách AI nâng cao năng lực con người. Tôi xây dựng những hệ thống giúp cải thiện năng suất, việc học và sự phát triển dài hạn.',
    career_summary    = 'Software Engineer since 2022, pursuing a Master''s in IT Management with a focus on IT governance, digital transformation and AI integration.',
    career_summary_vi = 'Kỹ sư phần mềm từ 2022, đang học Thạc sĩ Quản lý CNTT với trọng tâm quản trị CNTT, chuyển đổi số và tích hợp AI.',
    birth_date        = '1999-06-17'
  where id = v_uid;

  insert into public.educations (user_id, institution, degree, field, start_year, end_year, status, sort_order) values
    (v_uid, 'University of Transport Ho Chi Minh City', 'Bachelor of Engineering', 'Information Technology', 2017, 2021, 'completed', 1),
    (v_uid, 'University of Sciences, Hue University', 'Master''s Degree', 'Information Technology Management', 2024, null, 'in_progress', 2);

  insert into public.languages (user_id, name, level, certificate, score, target, sort_order) values
    (v_uid, 'English', 'Professional', 'TOEIC', '875', 'IELTS 7.5', 1),
    (v_uid, 'Chinese', 'Elementary', 'HSK', '2', 'HSK 4', 2);

  insert into public.timeline_events (user_id, year, title, title_vi, description, description_vi, icon, sort_order) values
    (v_uid, 2017, 'Entered university', 'Vào đại học', 'Started IT at the University of Transport HCMC.', 'Bắt đầu học CNTT tại ĐH Giao Thông Vận Tải TP.HCM.', '🎒', 1),
    (v_uid, 2021, 'Graduated', 'Tốt nghiệp', 'Bachelor of Engineering in Information Technology.', 'Kỹ sư Công nghệ Thông tin.', '🎓', 2),
    (v_uid, 2022, 'Software Engineer', 'Kỹ sư phần mềm', 'Started my professional software engineering career.', 'Bắt đầu sự nghiệp kỹ sư phần mềm.', '💼', 3),
    (v_uid, 2024, 'Master''s Degree', 'Thạc sĩ', 'Began the Master''s in IT Management at Hue University of Sciences.', 'Bắt đầu Thạc sĩ Quản lý CNTT tại ĐH Khoa học Huế.', '📘', 4),
    (v_uid, 2025, 'AI Exploration', 'Khám phá AI', 'Deep dive into AI integration and productivity systems.', 'Đi sâu vào tích hợp AI và hệ thống năng suất.', '🤖', 5);

  insert into public.interest_areas (user_id, icon, title, title_vi, description, description_vi, sort_order) values
    (v_uid, '🤖', 'AI & Human Productivity', 'AI & Năng suất con người', 'Exploring how AI can amplify human capability, improve knowledge management and simplify everyday decision-making.', 'Khám phá cách AI nâng cao năng lực con người, cải thiện quản lý tri thức và đơn giản hóa việc ra quyết định hằng ngày.', 1),
    (v_uid, '🎓', 'Learning & Education', 'Học tập & Giáo dục', 'Pursuing a Master''s degree while continuously developing professional and personal skills.', 'Theo đuổi bằng Thạc sĩ đồng thời liên tục phát triển kỹ năng chuyên môn và cá nhân.', 2),
    (v_uid, '🌏', 'Languages & Global Communication', 'Ngoại ngữ & Giao tiếp toàn cầu', 'Improving IELTS and Chinese for broader opportunities and global communication.', 'Nâng cao IELTS và tiếng Trung để mở rộng cơ hội và giao tiếp toàn cầu.', 3),
    (v_uid, '💼', 'Technology & Leadership', 'Công nghệ & Lãnh đạo', 'Interested in the intersection of software engineering, IT governance, digital transformation and leadership.', 'Quan tâm đến giao điểm giữa kỹ thuật phần mềm, quản trị CNTT, chuyển đổi số và lãnh đạo.', 4),
    (v_uid, '🏅', 'Sports & Well-being', 'Thể thao & Sức khỏe', 'Staying active through sports while building discipline, resilience and maintaining a healthy lifestyle.', 'Duy trì vận động qua thể thao, rèn luyện kỷ luật, sự bền bỉ và lối sống lành mạnh.', 5),
    (v_uid, '🚀', 'Building Better Systems', 'Xây dựng hệ thống tốt hơn', 'Creating systems that improve productivity, learning and long-term personal growth.', 'Tạo ra các hệ thống cải thiện năng suất, việc học và sự phát triển cá nhân dài hạn.', 6);

  insert into public.focus_areas (user_id, title, title_vi, progress, sort_order) values
    (v_uid, 'AI Integration', 'Tích hợp AI', 45, 1),
    (v_uid, 'Master''s Degree', 'Thạc sĩ', 30, 2),
    (v_uid, 'IELTS', 'IELTS', 55, 3),
    (v_uid, 'Chinese', 'Tiếng Trung', 25, 4),
    (v_uid, 'Career Growth', 'Phát triển sự nghiệp', 60, 5),
    (v_uid, 'Sports & Health', 'Thể thao & Sức khỏe', 50, 6),
    (v_uid, 'Reading', 'Đọc sách', 40, 7);
end $$;
