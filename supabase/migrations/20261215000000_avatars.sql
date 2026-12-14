-- Foto profil: kolom URL di profiles + bucket Storage "avatars".
-- Bucket publik (foto profil memang ditampilkan), tetapi hanya pemilik yang boleh
-- menulis ke foldernya sendiri: <user_id>/<uuid>.webp. Nama file acak, tidak bisa ditebak.

alter table public.profiles add column if not exists avatar_url text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars: baca milik sendiri" on storage.objects;
drop policy if exists "avatars: unggah ke folder sendiri" on storage.objects;
drop policy if exists "avatars: ubah milik sendiri" on storage.objects;
drop policy if exists "avatars: hapus milik sendiri" on storage.objects;

-- SELECT diperlukan untuk list() dan remove(); URL publik tidak butuh policy.
create policy "avatars: baca milik sendiri" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: unggah ke folder sendiri" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: ubah milik sendiri" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "avatars: hapus milik sendiri" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
