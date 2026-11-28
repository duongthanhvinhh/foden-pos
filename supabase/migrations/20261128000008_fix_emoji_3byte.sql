-- 0008: repair 3-byte symbols (U+2xxx, e.g. soccer ball, lightning) corrupted by the Mac Roman
-- clipboard round-trip. 0007 only matched the 4-byte emoji marker (U+F8FF); 3-byte UTF-8 sequences
-- start with byte 0xE2, which Mac Roman decodes as U+201A (single low-9 quotation mark).
-- Pure ASCII on purpose. Only corrupted values (containing U+201A) are touched.

update public.sports set icon = case name
    when 'Football' then U&'\26BD'
    else U&'\+01F3C5'
  end
where position(U&'\201A' in icon) > 0;

update public.note_categories set icon = case name
    when 'Productivity' then U&'\26A1'
    else null
  end
where position(U&'\201A' in icon) > 0;

update public.habits          set icon = U&'\2705' where position(U&'\201A' in icon) > 0;
update public.interest_areas  set icon = U&'\2728' where position(U&'\201A' in icon) > 0;
update public.timeline_events set icon = null      where position(U&'\201A' in icon) > 0;

-- Verification: should return 0
select
  (select count(*) from public.sports          where position(U&'\201A' in icon) > 0 or position(U&'\F8FF' in icon) > 0)
+ (select count(*) from public.note_categories where position(U&'\201A' in icon) > 0 or position(U&'\F8FF' in icon) > 0)
+ (select count(*) from public.habits          where position(U&'\201A' in icon) > 0 or position(U&'\F8FF' in icon) > 0) as corrupted_icons_remaining;
