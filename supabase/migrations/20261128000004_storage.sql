-- 0004: storage buckets and policies
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('avatars',     'avatars',     true,  2097152,  array['image/png','image/jpeg','image/webp','image/gif']),
  ('blog-images', 'blog-images', true,  5242880,  array['image/png','image/jpeg','image/webp','image/gif']),
  ('documents',   'documents',   true,  5242880,  array['application/pdf']),
  ('private',     'private',     false, 10485760, null)
on conflict (id) do nothing;

-- Writes: only into the caller's own folder: {uid}/...
create policy "storage_owner_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id in ('avatars', 'blog-images', 'documents', 'private')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "storage_owner_update" on storage.objects
  for update to authenticated
  using ((storage.foldername(name))[1] = (select auth.uid())::text)
  with check ((storage.foldername(name))[1] = (select auth.uid())::text);

create policy "storage_owner_delete" on storage.objects
  for delete to authenticated
  using ((storage.foldername(name))[1] = (select auth.uid())::text);

-- Reads: public buckets are served via the public CDN URL; private requires ownership.
create policy "storage_private_owner_read" on storage.objects
  for select to authenticated
  using (bucket_id = 'private' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "storage_public_owner_list" on storage.objects
  for select to authenticated
  using (bucket_id in ('avatars', 'blog-images', 'documents') and (storage.foldername(name))[1] = (select auth.uid())::text);
