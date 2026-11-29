-- Public bucket for photos and avatars. Uploads go under "<auth uid>/...".
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('uploads', 'uploads', true, 10485760,
        array['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/heic', 'image/heif', 'image/avif'])
on conflict (id) do nothing;

create policy uploads_insert_own on storage.objects for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

create policy uploads_update_own on storage.objects for update to authenticated
  using (bucket_id = 'uploads' and owner = auth.uid());

create policy uploads_delete_own on storage.objects for delete to authenticated
  using (bucket_id = 'uploads' and owner = auth.uid());
