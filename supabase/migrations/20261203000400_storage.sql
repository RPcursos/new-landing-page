-- =============================================================================
-- Storage: buckets e políticas
-- Públicos: course-covers, branding, avatars (somente leitura pública).
-- Privados: lesson-materials (matrícula válida), certificates (titular/admin).
-- Pastas: lesson-materials/<course_id>/..., avatars/<user_id>/..., certificates/<student_id>/...
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('course-covers', 'course-covers', true, 2097152, array['image/jpeg', 'image/png', 'image/webp']),
  ('branding', 'branding', true, 1048576, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon']),
  ('avatars', 'avatars', true, 1048576, array['image/jpeg', 'image/png', 'image/webp']),
  ('lesson-materials', 'lesson-materials', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png', 'application/zip',
     'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
     'application/vnd.openxmlformats-officedocument.presentationml.presentation',
     'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
  ('certificates', 'certificates', false, 5242880, array['application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- Leitura pública dos buckets públicos é servida pela rota /object/public; as
-- políticas abaixo controlam listagem e escrita via API.
create policy "public buckets read" on storage.objects
  for select to anon, authenticated
  using (bucket_id in ('course-covers', 'branding'));

create policy "admin manages public assets" on storage.objects
  for all to authenticated
  using (bucket_id in ('course-covers', 'branding', 'lesson-materials', 'certificates') and public.is_admin())
  with check (bucket_id in ('course-covers', 'branding', 'lesson-materials', 'certificates') and public.is_admin());

create policy "avatars read own or admin" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars' and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()));

create policy "avatars write own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "avatars delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- Materiais: o primeiro segmento do caminho é o course_id
create policy "lesson materials read enrolled" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'lesson-materials'
    and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
    and public.has_course_access(((storage.foldername(name))[1])::uuid)
  );

create policy "certificates read owner" on storage.objects
  for select to authenticated
  using (bucket_id = 'certificates' and (storage.foldername(name))[1] = auth.uid()::text);
