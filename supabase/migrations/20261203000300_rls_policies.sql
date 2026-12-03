-- =============================================================================
-- Row Level Security — todas as tabelas do schema public.
-- Regra geral: visitantes leem somente conteúdo comercial publicado; alunos
-- leem apenas os próprios dados; escrita administrativa exige is_admin().
-- Operações sensíveis de alunos (progresso, autoinscrição) passam por funções
-- SECURITY DEFINER com validação própria — não há política de escrita direta.
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.account_security enable row level security;
alter table public.categories enable row level security;
alter table public.courses enable row level security;
alter table public.course_modules enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_contents enable row level security;
alter table public.lesson_materials enable row level security;
alter table public.enrollments enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.certificates enable row level security;
alter table public.promotions enable row level security;
alter table public.promotion_courses enable row level security;
alter table public.invitations enable row level security;
alter table public.invitation_courses enable row level security;
alter table public.site_settings enable row level security;
alter table public.testimonials enable row level security;
alter table public.faqs enable row level security;
alter table public.legal_documents enable row level security;
alter table public.student_notes enable row level security;
alter table public.privacy_requests enable row level security;
alter table public.audit_logs enable row level security;
alter table public.rate_limits enable row level security;

-- Defesa em profundidade: tabelas sem nenhum acesso para visitantes
revoke all on public.profiles, public.user_roles, public.account_security, public.lesson_contents,
  public.lesson_materials, public.enrollments, public.lesson_progress, public.certificates,
  public.invitations, public.invitation_courses, public.student_notes, public.privacy_requests,
  public.audit_logs, public.rate_limits
  from anon;
revoke all on public.rate_limits from authenticated;
revoke all on public.invitations, public.invitation_courses from authenticated;
grant select, insert, update, delete on public.invitations, public.invitation_courses to authenticated;
revoke update, delete on public.audit_logs from authenticated;

-- -----------------------------------------------------------------------------
-- profiles
-- -----------------------------------------------------------------------------
create policy profiles_select_own_or_admin on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.is_admin());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create policy profiles_update_admin on public.profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- user_roles / account_security (somente leitura; escrita via service role)
-- -----------------------------------------------------------------------------
create policy user_roles_select_own_or_admin on public.user_roles
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

create policy account_security_select_own_or_admin on public.account_security
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- -----------------------------------------------------------------------------
-- Catálogo
-- -----------------------------------------------------------------------------
create policy categories_select_public on public.categories
  for select to anon, authenticated
  using (is_active or public.is_admin());
create policy categories_admin_write on public.categories
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy courses_select_visible on public.courses
  for select to anon, authenticated
  using (status = 'published' or public.can_view_course(id));
create policy courses_admin_write on public.courses
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy course_modules_select_visible on public.course_modules
  for select to anon, authenticated
  using (public.can_view_course(course_id));
create policy course_modules_admin_write on public.course_modules
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy lessons_select_visible on public.lessons
  for select to anon, authenticated
  using (public.can_view_course(course_id));
create policy lessons_admin_write on public.lessons
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Conteúdo da aula: matrícula válida, admin, ou aula marcada como prévia em curso publicado
create policy lesson_contents_select_authorized on public.lesson_contents
  for select to authenticated
  using (
    exists (
      select 1 from public.lessons l
      where l.id = lesson_contents.lesson_id
        and (
          public.has_course_access(l.course_id)
          or (l.is_preview and exists (select 1 from public.courses c where c.id = l.course_id and c.status = 'published'))
        )
    )
  );
create policy lesson_contents_admin_write on public.lesson_contents
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy lesson_materials_select_authorized on public.lesson_materials
  for select to authenticated
  using (public.has_course_access(course_id));
create policy lesson_materials_admin_write on public.lesson_materials
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Matrículas e progresso
-- -----------------------------------------------------------------------------
create policy enrollments_select_own_or_admin on public.enrollments
  for select to authenticated
  using (student_id = auth.uid() or public.is_admin());
create policy enrollments_admin_write on public.enrollments
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy lesson_progress_select_own_or_admin on public.lesson_progress
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.enrollments e where e.id = lesson_progress.enrollment_id and e.student_id = auth.uid())
  );
-- Escrita do aluno somente via set_lesson_completion/touch_lesson. Admin via admin_set_lesson_progress.

-- -----------------------------------------------------------------------------
-- Certificados: titular e admin. Emissão/revogação somente via funções admin.
-- -----------------------------------------------------------------------------
create policy certificates_select_owner_or_admin on public.certificates
  for select to authenticated
  using (student_id = auth.uid() or public.is_admin());

-- -----------------------------------------------------------------------------
-- Promoções
-- -----------------------------------------------------------------------------
create policy promotions_select_current on public.promotions
  for select to anon, authenticated
  using (
    public.is_admin()
    or (is_active and starts_at <= now() and (ends_at is null or ends_at > now()))
  );
create policy promotions_admin_write on public.promotions
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy promotion_courses_select_current on public.promotion_courses
  for select to anon, authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.promotions p
      where p.id = promotion_courses.promotion_id
        and p.is_active and p.starts_at <= now() and (p.ends_at is null or p.ends_at > now())
    )
  );
create policy promotion_courses_admin_write on public.promotion_courses
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Convites (tokens nunca são legíveis em claro; somente hash)
-- -----------------------------------------------------------------------------
create policy invitations_admin_all on public.invitations
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy invitation_courses_admin_all on public.invitation_courses
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Conteúdo institucional
-- -----------------------------------------------------------------------------
create policy site_settings_select_public on public.site_settings
  for select to anon, authenticated
  using (is_public or public.is_admin());
create policy site_settings_admin_write on public.site_settings
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy testimonials_select_published on public.testimonials
  for select to anon, authenticated
  using (is_published or public.is_admin());
create policy testimonials_admin_write on public.testimonials
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy faqs_select_published on public.faqs
  for select to anon, authenticated
  using (is_published or public.is_admin());
create policy faqs_admin_write on public.faqs
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy legal_documents_select_public on public.legal_documents
  for select to anon, authenticated
  using (true);
create policy legal_documents_admin_write on public.legal_documents
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- -----------------------------------------------------------------------------
-- Administração e privacidade
-- -----------------------------------------------------------------------------
create policy student_notes_admin_all on public.student_notes
  for all to authenticated
  using (public.is_admin()) with check (public.is_admin() and author_id = auth.uid());

create policy privacy_requests_select_own_or_admin on public.privacy_requests
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy privacy_requests_insert_own on public.privacy_requests
  for insert to authenticated
  with check (user_id = auth.uid() and status = 'open' and resolved_at is null and resolved_by is null and resolution_note is null);
create policy privacy_requests_admin_update on public.privacy_requests
  for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

create policy audit_logs_select_admin on public.audit_logs
  for select to authenticated
  using (public.is_admin());
create policy audit_logs_insert_admin on public.audit_logs
  for insert to authenticated
  with check (public.is_admin() and actor_id = auth.uid());

-- rate_limits: nenhuma política => inacessível para anon/authenticated
