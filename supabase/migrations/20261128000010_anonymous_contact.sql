-- Contact messages are anonymous: visitors send only a subject and a message.
-- name/email stay as nullable columns so messages received before this change keep their sender.
-- Existing check constraints still apply when a value is present (NULL passes a CHECK).
alter table public.contact_messages alter column name drop not null;
alter table public.contact_messages alter column email drop not null;
