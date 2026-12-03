-- =============================================================================
-- Funções auxiliares de autorização, regras de negócio e triggers.
-- Todas as funções SECURITY DEFINER usam search_path vazio e nomes qualificados.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Autorização
-- -----------------------------------------------------------------------------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles r
    join public.profiles p on p.id = r.user_id
    where r.user_id = auth.uid()
      and r.role = 'admin'
      and p.status = 'active'
  );
$$;

-- Usuário autenticado, ativo e sem troca de senha pendente
create or replace function public.is_active_user()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    left join public.account_security s on s.user_id = p.id
    where p.id = auth.uid()
      and p.status = 'active'
      and coalesce(s.must_change_password, false) = false
  );
$$;

-- Matrícula que dá acesso ao conteúdo do curso para o usuário atual
create or replace function public.has_course_access(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_admin()
    or (
      public.is_active_user()
      and exists (
        select 1
        from public.enrollments e
        join public.courses c on c.id = e.course_id
        where e.course_id = p_course_id
          and e.student_id = auth.uid()
          and e.status in ('active', 'completed')
          and (e.expires_at is null or e.expires_at > now())
          and c.status in ('published', 'archived')
      )
    );
$$;

-- Curso visível (publicado, ou o usuário tem matrícula nele, ou é admin)
create or replace function public.can_view_course(p_course_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.courses c where c.id = p_course_id and c.status = 'published')
    or public.is_admin()
    or exists (
      select 1 from public.enrollments e
      where e.course_id = p_course_id and e.student_id = auth.uid()
    );
$$;

-- -----------------------------------------------------------------------------
-- Auditoria
-- -----------------------------------------------------------------------------
create or replace function public.write_audit(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_metadata, '{}'::jsonb));
$$;

-- Registro de auditoria chamado pelas Server Actions administrativas
create or replace function public.admin_log(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  perform public.write_audit(p_action, p_entity_type, p_entity_id, p_metadata);
end;
$$;

-- -----------------------------------------------------------------------------
-- Novos usuários: perfil, papel student e registro de segurança
-- -----------------------------------------------------------------------------
create or replace function public.slugify(p_text text)
returns text
language sql
immutable
set search_path = ''
as $$
  select trim(both '-' from regexp_replace(
    lower(translate(coalesce(p_text, ''),
      'áàâãäåéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÅÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
      'aaaaaaeeeeiiiiooooouuuucnaaaaaaeeeeiiiiooooouuuucn')),
    '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.generate_username(p_seed text)
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_base text;
  v_candidate text;
  v_try integer := 0;
begin
  v_base := replace(public.slugify(split_part(coalesce(p_seed, ''), ' ', 1) || '.' ||
              coalesce(nullif(reverse(split_part(reverse(coalesce(p_seed, '')), ' ', 1)), split_part(coalesce(p_seed, ''), ' ', 1)), '')), '-', '.');
  v_base := regexp_replace(v_base, '[^a-z0-9.]', '', 'g');
  v_base := trim(both '.' from v_base);
  if char_length(v_base) < 3 then
    v_base := 'aluno';
  end if;
  v_base := left(v_base, 22);
  loop
    v_candidate := v_base || '.' || lpad((floor(random() * 10000))::int::text, 4, '0');
    exit when not exists (select 1 from public.profiles where username = v_candidate::extensions.citext);
    v_try := v_try + 1;
    if v_try > 20 then
      v_candidate := 'aluno.' || replace(gen_random_uuid()::text, '-', '');
      v_candidate := left(v_candidate, 30);
      exit;
    end if;
  end loop;
  return v_candidate;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_username text;
  v_internal boolean;
  v_terms text;
  v_privacy text;
begin
  v_full_name := left(btrim(coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    split_part(coalesce(new.email, 'Aluno'), '@', 1)
  )), 120);
  if char_length(v_full_name) < 2 then
    v_full_name := 'Aluno';
  end if;

  -- O username só é aceito quando definido pelo servidor (app_metadata não é editável pelo usuário)
  v_username := lower(new.raw_app_meta_data ->> 'username');
  if v_username is null
     or v_username !~ '^[a-z0-9][a-z0-9._-]{2,29}$'
     or exists (select 1 from public.profiles where username = v_username::extensions.citext) then
    v_username := public.generate_username(v_full_name);
  end if;

  v_internal := coalesce(new.email, '') like '%@accounts.invalid';

  -- Aceite declarado no cadastro público (o próprio usuário informa as versões aceitas)
  v_terms := nullif(new.raw_user_meta_data ->> 'terms_version', '');
  v_privacy := nullif(new.raw_user_meta_data ->> 'privacy_version', '');

  insert into public.profiles (id, full_name, username, phone, terms_accepted_at, terms_version, privacy_version)
  values (
    new.id,
    v_full_name,
    v_username,
    case when (new.raw_user_meta_data ->> 'phone') ~ '^\+?[0-9 ()-]{8,20}$' then new.raw_user_meta_data ->> 'phone' end,
    case when v_terms is not null and v_privacy is not null then now() end,
    case when v_privacy is not null then v_terms end,
    case when v_terms is not null then v_privacy end
  );

  -- Todo usuário nasce como student. Papel admin só via bootstrap/service role.
  insert into public.user_roles (user_id, role) values (new.id, 'student');

  insert into public.account_security (user_id, must_change_password, temporary_credentials_expires_at, uses_internal_email)
  values (
    new.id,
    coalesce((new.raw_app_meta_data ->> 'must_change_password')::boolean, false),
    nullif(new.raw_app_meta_data ->> 'temporary_credentials_expires_at', '')::timestamptz,
    v_internal
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Mantém uses_internal_email coerente quando o e-mail real é vinculado
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.account_security
      set uses_internal_email = coalesce(new.email, '') like '%@accounts.invalid'
      where user_id = new.id;
  end if;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row execute function public.handle_user_email_change();

-- -----------------------------------------------------------------------------
-- Proteção de colunas administrativas do perfil
-- -----------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Operações sem usuário autenticado (service role, migrations) e admins são confiáveis
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.id <> old.id
     or new.username is distinct from old.username
     or new.status is distinct from old.status
     or new.terms_accepted_at is distinct from old.terms_accepted_at
     or new.terms_version is distinct from old.terms_version
     or new.privacy_version is distinct from old.privacy_version
     or new.created_at is distinct from old.created_at then
    raise exception 'Campo protegido não pode ser alterado pelo aluno.' using errcode = '42501';
  end if;

  -- O nome que consta em certificados emitidos só pode ser alterado via solicitação de correção
  if new.full_name is distinct from old.full_name and exists (
    select 1 from public.certificates c where c.student_id = old.id and c.status = 'issued'
  ) then
    raise exception 'Seu nome consta em certificado emitido. Solicite a correção à equipe.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

create or replace function public.accept_legal_terms(p_terms_version text, p_privacy_version text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;
  if not exists (select 1 from public.legal_documents where kind = 'terms' and version = p_terms_version and is_current)
     or not exists (select 1 from public.legal_documents where kind = 'privacy' and version = p_privacy_version and is_current) then
    raise exception 'Versão de documento inválida.' using errcode = '22023';
  end if;
  update public.profiles
    set terms_accepted_at = now(), terms_version = p_terms_version, privacy_version = p_privacy_version
    where id = auth.uid();
  perform public.write_audit('legal.accepted', 'profile', auth.uid()::text,
    jsonb_build_object('terms_version', p_terms_version, 'privacy_version', p_privacy_version));
end;
$$;

-- -----------------------------------------------------------------------------
-- Consistência das aulas
-- -----------------------------------------------------------------------------
create or replace function public.lessons_sync_course()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select m.course_id into new.course_id from public.course_modules m where m.id = new.module_id;
  if new.course_id is null then
    raise exception 'Módulo inexistente.' using errcode = '23503';
  end if;
  return new;
end;
$$;

create trigger lessons_sync_course
  before insert or update of module_id on public.lessons
  for each row execute function public.lessons_sync_course();

create or replace function public.lesson_materials_sync_course()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select l.course_id into new.course_id from public.lessons l where l.id = new.lesson_id;
  if new.course_id is null then
    raise exception 'Aula inexistente.' using errcode = '23503';
  end if;
  if new.storage_path is not null and split_part(new.storage_path, '/', 1) <> new.course_id::text then
    raise exception 'O arquivo deve estar na pasta do curso.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger lesson_materials_sync_course
  before insert or update of lesson_id, storage_path on public.lesson_materials
  for each row execute function public.lesson_materials_sync_course();

-- Publicação registra data
create or replace function public.courses_set_published_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status = 'published' and (tg_op = 'INSERT' or old.status is distinct from 'published') and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;

create trigger courses_set_published_at
  before insert or update of status on public.courses
  for each row execute function public.courses_set_published_at();

-- Preço promocional precisa ser menor que o original
create or replace function public.validate_promotion_course()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_course public.courses%rowtype;
  v_kind public.promotion_kind;
begin
  select * into v_course from public.courses where id = new.course_id;
  select kind into v_kind from public.promotions where id = new.promotion_id;
  if v_kind = 'certificate_combo' then
    raise exception 'Promoções de combo não são vinculadas a cursos.' using errcode = '22023';
  end if;
  if new.target_type = 'course' then
    if v_kind <> 'course_price' then
      raise exception 'Tipo de alvo incompatível com a promoção.' using errcode = '22023';
    end if;
    if v_course.pricing_type <> 'paid' or new.promotional_price_cents >= v_course.price_cents then
      raise exception 'O preço promocional deve ser menor que o preço do curso.' using errcode = '22023';
    end if;
  else
    if v_kind <> 'certificate_price' then
      raise exception 'Tipo de alvo incompatível com a promoção.' using errcode = '22023';
    end if;
    if not v_course.certificate_available or v_course.certificate_price_cents is null
       or new.promotional_price_cents >= v_course.certificate_price_cents then
      raise exception 'O preço promocional deve ser menor que o preço do certificado.' using errcode = '22023';
    end if;
  end if;
  return new;
end;
$$;

create trigger promotion_courses_validate
  before insert or update on public.promotion_courses
  for each row execute function public.validate_promotion_course();

-- -----------------------------------------------------------------------------
-- Progresso
-- -----------------------------------------------------------------------------
create or replace function public.lesson_progress_validate()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  -- a aula precisa pertencer ao curso da matrícula
  if not exists (
    select 1
    from public.enrollments e
    join public.lessons l on l.course_id = e.course_id
    where e.id = new.enrollment_id and l.id = new.lesson_id
  ) then
    raise exception 'A aula não pertence ao curso desta matrícula.' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger lesson_progress_validate
  before insert or update of enrollment_id, lesson_id on public.lesson_progress
  for each row execute function public.lesson_progress_validate();

create or replace function public.generate_verification_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  -- 32 símbolos sem caracteres ambíguos (0/O, 1/I) => 5 bits por caractere, 80 bits no total
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
  i integer;
begin
  loop
    v_bytes := extensions.gen_random_bytes(16);
    v_code := '';
    for i in 0..15 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    v_code := 'RP-' || substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4) || '-' || substr(v_code, 9, 4) || '-' || substr(v_code, 13, 4);
    exit when not exists (select 1 from public.certificates where verification_code = v_code);
  end loop;
  return v_code;
end;
$$;

-- Emissão interna (sem verificação de papel). Usada pelas funções administrativas e pela liberação automática.
create or replace function public.issue_certificate_internal(
  p_enrollment_id uuid,
  p_actor uuid,
  p_exceptional_reason text default null,
  p_replaces uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment public.enrollments%rowtype;
  v_course public.courses%rowtype;
  v_profile public.profiles%rowtype;
  v_settings jsonb;
  v_company jsonb;
  v_modules jsonb;
  v_code text;
  v_id uuid;
  v_exceptional boolean;
begin
  select * into v_enrollment from public.enrollments where id = p_enrollment_id for update;
  if not found then
    raise exception 'Matrícula não encontrada.' using errcode = 'P0002';
  end if;
  select * into v_course from public.courses where id = v_enrollment.course_id;
  select * into v_profile from public.profiles where id = v_enrollment.student_id;

  if not v_course.certificate_available then
    raise exception 'Este curso não oferece certificado.' using errcode = '22023';
  end if;
  if v_enrollment.status in ('revoked', 'suspended') then
    raise exception 'Matrícula suspensa ou revogada.' using errcode = '22023';
  end if;
  if exists (select 1 from public.certificates where enrollment_id = p_enrollment_id and status = 'issued') then
    raise exception 'Já existe um certificado válido para esta matrícula.' using errcode = '23505';
  end if;

  v_exceptional := v_enrollment.status <> 'completed';
  if v_exceptional and char_length(btrim(coalesce(p_exceptional_reason, ''))) < 5 then
    raise exception 'Emissão antes da conclusão exige justificativa.' using errcode = '22023';
  end if;

  select value into v_settings from public.site_settings where key = 'certificate';
  select value into v_company from public.site_settings where key = 'company';
  select coalesce(jsonb_agg(m.title order by m.position, m.created_at), '[]'::jsonb)
    into v_modules from public.course_modules m where m.course_id = v_course.id;

  v_code := public.generate_verification_code();

  insert into public.certificates (
    enrollment_id, student_id, course_id, verification_code, certificate_snapshot,
    is_exceptional, exceptional_reason, issued_by, replaces_certificate_id
  ) values (
    v_enrollment.id, v_enrollment.student_id, v_course.id, v_code,
    jsonb_build_object(
      'student_name', v_profile.full_name,
      'course_title', v_course.title,
      'workload_hours', v_course.workload_hours,
      'workload_label', v_course.workload_label,
      'modality', v_course.modality,
      'modules', v_modules,
      'enrolled_at', v_enrollment.enrolled_at,
      'completed_at', v_enrollment.completed_at,
      'issued_at', now(),
      'institution_name', coalesce(v_company ->> 'name', 'RP Cursos e Treinamentos'),
      'institution_cnpj', v_company ->> 'cnpj',
      'logo_url', v_company ->> 'logo_url',
      'responsible_name', v_settings ->> 'responsible_name',
      'responsible_role', v_settings ->> 'responsible_role',
      'certificate_text', v_settings ->> 'body_text',
      'verification_code', v_code,
      'is_exceptional', v_exceptional
    ),
    v_exceptional,
    case when v_exceptional then btrim(p_exceptional_reason) end,
    p_actor,
    p_replaces
  ) returning id into v_id;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_actor, case when p_replaces is null then 'certificate.issued' else 'certificate.reissued' end,
          'certificate', v_id::text,
          jsonb_build_object('enrollment_id', v_enrollment.id, 'student_id', v_enrollment.student_id,
                             'course_id', v_course.id, 'exceptional', v_exceptional,
                             'reason', p_exceptional_reason, 'replaces', p_replaces));
  return v_id;
end;
$$;

create or replace function public.recompute_enrollment_progress(p_enrollment_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment public.enrollments%rowtype;
  v_total integer;
  v_done integer;
  v_percent numeric(5, 2);
  v_course public.courses%rowtype;
begin
  select * into v_enrollment from public.enrollments where id = p_enrollment_id for update;
  if not found then
    return;
  end if;

  select count(*) into v_total
    from public.lessons l where l.course_id = v_enrollment.course_id and l.is_required;
  select count(*) into v_done
    from public.lesson_progress lp
    join public.lessons l on l.id = lp.lesson_id
    where lp.enrollment_id = p_enrollment_id and lp.completed and l.is_required;

  v_percent := case when v_total = 0 then 0 else round(v_done::numeric * 100 / v_total, 2) end;

  update public.enrollments
    set progress_percent = v_percent,
        completed_lessons = v_done,
        total_required_lessons = v_total,
        status = case
          when status = 'active' and v_total > 0 and v_done >= v_total then 'completed'::public.enrollment_status
          when status = 'completed' and (v_total = 0 or v_done < v_total) then 'active'::public.enrollment_status
          else status end,
        completed_at = case
          when status = 'active' and v_total > 0 and v_done >= v_total then now()
          when status = 'completed' and (v_total = 0 or v_done < v_total) then null
          else completed_at end
    where id = p_enrollment_id
    returning * into v_enrollment;

  -- Liberação automática somente quando habilitada explicitamente no curso
  if v_enrollment.status = 'completed' then
    select * into v_course from public.courses where id = v_enrollment.course_id;
    if v_course.certificate_available and v_course.certificate_release_mode = 'automatic'
       and not exists (select 1 from public.certificates where enrollment_id = v_enrollment.id and status = 'issued') then
      perform public.issue_certificate_internal(v_enrollment.id, null, null, null);
    end if;
  end if;
end;
$$;

create or replace function public.lesson_progress_after_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recompute_enrollment_progress(coalesce(new.enrollment_id, old.enrollment_id));
  return null;
end;
$$;

create trigger lesson_progress_recompute
  after insert or update of completed or delete on public.lesson_progress
  for each row execute function public.lesson_progress_after_change();

-- Ao adicionar/remover aulas obrigatórias, recalcula matrículas do curso
create or replace function public.lessons_after_change_recompute()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course uuid := coalesce(new.course_id, old.course_id);
  v_e uuid;
begin
  if tg_op = 'UPDATE' and new.is_required = old.is_required and new.course_id = old.course_id then
    return null;
  end if;
  for v_e in select id from public.enrollments where course_id = v_course and status in ('active', 'completed') loop
    perform public.recompute_enrollment_progress(v_e);
  end loop;
  return null;
end;
$$;

create trigger lessons_recompute_progress
  after insert or update of is_required, course_id or delete on public.lessons
  for each row execute function public.lessons_after_change_recompute();

-- Aluno registra acesso a uma aula (retomar de onde parou)
create or replace function public.touch_lesson(p_lesson_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course uuid;
  v_enrollment uuid;
begin
  select course_id into v_course from public.lessons where id = p_lesson_id;
  if v_course is null or not public.has_course_access(v_course) then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  select id into v_enrollment from public.enrollments
    where student_id = auth.uid() and course_id = v_course;
  if v_enrollment is null then
    return; -- admin visualizando sem matrícula
  end if;
  insert into public.lesson_progress (enrollment_id, lesson_id, last_accessed_at)
    values (v_enrollment, p_lesson_id, now())
    on conflict (enrollment_id, lesson_id) do update set last_accessed_at = excluded.last_accessed_at;
  update public.enrollments
    set last_accessed_lesson_id = p_lesson_id, last_accessed_at = now()
    where id = v_enrollment;
  update public.profiles set last_seen_at = now() where id = auth.uid();
end;
$$;

-- Aluno marca/desmarca a conclusão de uma aula
create or replace function public.set_lesson_completion(p_lesson_id uuid, p_completed boolean)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course uuid;
  v_enrollment public.enrollments%rowtype;
begin
  select course_id into v_course from public.lessons where id = p_lesson_id;
  if v_course is null or not public.has_course_access(v_course) then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  select * into v_enrollment from public.enrollments
    where student_id = auth.uid() and course_id = v_course;
  if not found then
    raise exception 'Matrícula não encontrada.' using errcode = '42501';
  end if;

  insert into public.lesson_progress (enrollment_id, lesson_id, completed, completed_at, last_accessed_at)
    values (v_enrollment.id, p_lesson_id, p_completed, case when p_completed then now() end, now())
    on conflict (enrollment_id, lesson_id) do update
      set completed = excluded.completed,
          completed_at = case
            when excluded.completed and public.lesson_progress.completed then public.lesson_progress.completed_at
            when excluded.completed then now()
            else null end,
          last_accessed_at = now();

  select * into v_enrollment from public.enrollments where id = v_enrollment.id;
  return jsonb_build_object(
    'progress_percent', v_enrollment.progress_percent,
    'completed_lessons', v_enrollment.completed_lessons,
    'total_required_lessons', v_enrollment.total_required_lessons,
    'status', v_enrollment.status
  );
end;
$$;

-- Correção administrativa de progresso com justificativa
create or replace function public.admin_set_lesson_progress(
  p_enrollment_id uuid, p_lesson_id uuid, p_completed boolean, p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Informe uma justificativa.' using errcode = '22023';
  end if;
  insert into public.lesson_progress (enrollment_id, lesson_id, completed, completed_at)
    values (p_enrollment_id, p_lesson_id, p_completed, case when p_completed then now() end)
    on conflict (enrollment_id, lesson_id) do update
      set completed = excluded.completed,
          completed_at = case when excluded.completed then coalesce(public.lesson_progress.completed_at, now()) else null end;
  perform public.write_audit('progress.corrected', 'enrollment', p_enrollment_id::text,
    jsonb_build_object('lesson_id', p_lesson_id, 'completed', p_completed, 'reason', btrim(p_reason)));
end;
$$;

-- -----------------------------------------------------------------------------
-- Matrícula
-- -----------------------------------------------------------------------------
-- Autoinscrição: somente cursos gratuitos, publicados e com autoinscrição habilitada
create or replace function public.enroll_self(p_course_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course public.courses%rowtype;
  v_existing public.enrollments%rowtype;
  v_id uuid;
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  select * into v_course from public.courses where id = p_course_id;
  if not found or v_course.status <> 'published' or v_course.pricing_type <> 'free' or not v_course.self_enrollment_enabled then
    raise exception 'Este curso não permite inscrição automática.' using errcode = '42501';
  end if;

  select * into v_existing from public.enrollments where student_id = auth.uid() and course_id = p_course_id;
  if found then
    if v_existing.status in ('active', 'completed') then
      return v_existing.id;
    end if;
    raise exception 'Sua matrícula neste curso não está ativa. Fale com a equipe.' using errcode = '42501';
  end if;

  insert into public.enrollments (student_id, course_id, status, source, created_by)
    values (auth.uid(), p_course_id, 'active', 'self', auth.uid())
    returning id into v_id;
  perform public.recompute_enrollment_progress(v_id);
  perform public.write_audit('enrollment.self_created', 'enrollment', v_id::text, jsonb_build_object('course_id', p_course_id));
  return v_id;
end;
$$;

-- Ao mudar status/curso da matrícula pelo admin, registra auditoria
create or replace function public.enrollments_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and new.source = 'admin' then
    perform public.write_audit('enrollment.created', 'enrollment', new.id::text,
      jsonb_build_object('student_id', new.student_id, 'course_id', new.course_id,
                         'expires_at', new.expires_at, 'commercial_confirmation', new.commercial_confirmation));
  elsif tg_op = 'UPDATE' and (new.status is distinct from old.status or new.expires_at is distinct from old.expires_at) then
    perform public.write_audit('enrollment.updated', 'enrollment', new.id::text,
      jsonb_build_object('from_status', old.status, 'to_status', new.status,
                         'expires_at', new.expires_at, 'student_id', new.student_id, 'course_id', new.course_id));
  end if;
  return null;
end;
$$;

create trigger enrollments_audit
  after insert or update on public.enrollments
  for each row execute function public.enrollments_audit();

-- Após criação pelo admin, calcula progresso inicial
create or replace function public.enrollments_after_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.recompute_enrollment_progress(new.id);
  return null;
end;
$$;

create trigger enrollments_after_insert
  after insert on public.enrollments
  for each row execute function public.enrollments_after_insert();

-- -----------------------------------------------------------------------------
-- Certificados (operações administrativas)
-- -----------------------------------------------------------------------------
create or replace function public.admin_issue_certificate(p_enrollment_id uuid, p_exceptional_reason text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return public.issue_certificate_internal(p_enrollment_id, auth.uid(), p_exceptional_reason, null);
end;
$$;

create or replace function public.admin_revoke_certificate(p_certificate_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Informe o motivo da revogação.' using errcode = '22023';
  end if;
  update public.certificates
    set status = 'revoked', revoked_at = now(), revoked_by = auth.uid(), revocation_reason = btrim(p_reason)
    where id = p_certificate_id and status = 'issued';
  if not found then
    raise exception 'Certificado não encontrado ou já revogado.' using errcode = 'P0002';
  end if;
  perform public.write_audit('certificate.revoked', 'certificate', p_certificate_id::text, jsonb_build_object('reason', btrim(p_reason)));
end;
$$;

-- Reemissão: revoga o atual e emite um novo com snapshot atualizado
create or replace function public.admin_reissue_certificate(p_certificate_id uuid, p_reason text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_cert public.certificates%rowtype;
  v_enrollment public.enrollments%rowtype;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'Informe o motivo da reemissão.' using errcode = '22023';
  end if;
  select * into v_cert from public.certificates where id = p_certificate_id and status = 'issued' for update;
  if not found then
    raise exception 'Certificado não encontrado ou revogado.' using errcode = 'P0002';
  end if;
  update public.certificates
    set status = 'revoked', revoked_at = now(), revoked_by = auth.uid(),
        revocation_reason = 'Substituído por reemissão: ' || btrim(p_reason)
    where id = p_certificate_id;
  select * into v_enrollment from public.enrollments where id = v_cert.enrollment_id;
  return public.issue_certificate_internal(
    v_cert.enrollment_id, auth.uid(),
    case when v_enrollment.status <> 'completed' then coalesce(v_cert.exceptional_reason, btrim(p_reason)) end,
    p_certificate_id);
end;
$$;

-- Validação pública: retorna somente dados não sensíveis
create or replace function public.validate_certificate(p_code text)
returns table (
  status text,
  holder_name text,
  course_title text,
  workload_hours integer,
  workload_label text,
  issued_at timestamptz,
  completed_at timestamptz,
  institution_name text,
  revoked_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_cert public.certificates%rowtype;
  v_full boolean;
  v_name text;
  v_parts text[];
begin
  if v_code !~ '^RP-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$' then
    return query select 'not_found'::text, null::text, null::text, null::integer, null::text, null::timestamptz, null::timestamptz, null::text, null::timestamptz;
    return;
  end if;
  select * into v_cert from public.certificates c where c.verification_code = v_code;
  if not found then
    return query select 'not_found'::text, null::text, null::text, null::integer, null::text, null::timestamptz, null::timestamptz, null::text, null::timestamptz;
    return;
  end if;

  select coalesce((value ->> 'show_full_name')::boolean, true) into v_full
    from public.site_settings where key = 'certificate_validation';
  v_name := v_cert.certificate_snapshot ->> 'student_name';
  if not coalesce(v_full, true) and v_name is not null then
    v_parts := regexp_split_to_array(btrim(v_name), '\s+');
    v_name := v_parts[1] || case when array_length(v_parts, 1) > 1
      then ' ' || left(v_parts[array_length(v_parts, 1)], 1) || '.' else '' end;
  end if;

  return query select
    v_cert.status::text,
    v_name,
    v_cert.certificate_snapshot ->> 'course_title',
    (v_cert.certificate_snapshot ->> 'workload_hours')::integer,
    v_cert.certificate_snapshot ->> 'workload_label',
    v_cert.issued_at,
    (v_cert.certificate_snapshot ->> 'completed_at')::timestamptz,
    v_cert.certificate_snapshot ->> 'institution_name',
    v_cert.revoked_at;
end;
$$;

-- -----------------------------------------------------------------------------
-- Painel administrativo
-- -----------------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  with students as (
    select p.* from public.profiles p
    join public.user_roles r on r.user_id = p.id and r.role = 'student'
    where not exists (select 1 from public.user_roles a where a.user_id = p.id and a.role = 'admin')
  )
  select jsonb_build_object(
    'total_students', (select count(*) from students),
    'active_students', (select count(*) from students where status = 'active'),
    'new_students_month', (select count(*) from students where created_at >= date_trunc('month', now())),
    'published_courses', (select count(*) from public.courses where status = 'published'),
    'active_enrollments', (select count(*) from public.enrollments where status = 'active' and (expires_at is null or expires_at > now())),
    'completed_enrollments', (select count(*) from public.enrollments where status = 'completed'),
    'issued_certificates', (select count(*) from public.certificates where status = 'issued'),
    'pending_certificates', (
      select count(*) from public.enrollments e
      join public.courses c on c.id = e.course_id
      where e.status = 'completed' and c.certificate_available
        and not exists (select 1 from public.certificates ce where ce.enrollment_id = e.id and ce.status = 'issued')
    ),
    'progress_distribution', (
      select jsonb_build_array(
        count(*) filter (where progress_percent = 0),
        count(*) filter (where progress_percent > 0 and progress_percent < 25),
        count(*) filter (where progress_percent >= 25 and progress_percent < 50),
        count(*) filter (where progress_percent >= 50 and progress_percent < 75),
        count(*) filter (where progress_percent >= 75 and progress_percent < 100),
        count(*) filter (where progress_percent = 100)
      ) from public.enrollments where status in ('active', 'completed')
    ),
    'open_privacy_requests', (select count(*) from public.privacy_requests where status in ('open', 'in_progress'))
  ) into v_result;
  return v_result;
end;
$$;

-- Lista de alunos com e-mail (o e-mail vive em auth.users, que não é exposto pela API)
create or replace function public.admin_list_students(
  p_search text default null,
  p_status public.profile_status default null,
  p_limit integer default 25,
  p_offset integer default 0
)
returns table (
  id uuid,
  full_name text,
  username text,
  email text,
  phone text,
  status public.profile_status,
  created_at timestamptz,
  last_seen_at timestamptz,
  enrollments_count bigint,
  must_change_password boolean,
  total_count bigint
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  with base as (
    select p.id, p.full_name, p.username::text as username,
      case when u.email like '%@accounts.invalid' then null else u.email::text end as email,
      p.phone, p.status, p.created_at, p.last_seen_at,
      (select count(*) from public.enrollments e where e.student_id = p.id) as enrollments_count,
      coalesce(s.must_change_password, false) as must_change_password
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.account_security s on s.user_id = p.id
    where not exists (select 1 from public.user_roles r where r.user_id = p.id and r.role = 'admin')
      and (p_status is null or p.status = p_status)
      and (
        p_search is null or btrim(p_search) = ''
        or p.full_name ilike '%' || btrim(p_search) || '%'
        or p.username::text ilike '%' || btrim(p_search) || '%'
        or (u.email not like '%@accounts.invalid' and u.email ilike '%' || btrim(p_search) || '%')
      )
  )
  select b.*, count(*) over () as total_count
  from base b
  order by b.created_at desc
  limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0);
end;
$$;

create or replace function public.admin_get_student_account(p_student_id uuid)
returns table (
  email text,
  email_confirmed_at timestamptz,
  last_sign_in_at timestamptz,
  providers text[],
  uses_internal_email boolean,
  must_change_password boolean,
  temporary_credentials_expires_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
  select
    case when u.email like '%@accounts.invalid' then null else u.email::text end,
    u.email_confirmed_at,
    u.last_sign_in_at,
    coalesce((select array_agg(distinct i.provider) from auth.identities i where i.user_id = u.id), '{}'),
    coalesce(s.uses_internal_email, false),
    coalesce(s.must_change_password, false),
    s.temporary_credentials_expires_at
  from auth.users u
  left join public.account_security s on s.user_id = u.id
  where u.id = p_student_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Funções exclusivas do service role (servidor)
-- -----------------------------------------------------------------------------
-- Resolve o e-mail de login a partir do username. NUNCA exposta a anon/authenticated.
create or replace function public.resolve_login_identifier(p_username text)
returns table (user_id uuid, email text, status public.profile_status, must_change_password boolean, temporary_credentials_expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, u.email::text, p.status, coalesce(s.must_change_password, false), s.temporary_credentials_expires_at
  from public.profiles p
  join auth.users u on u.id = p.id
  left join public.account_security s on s.user_id = p.id
  where p.username = lower(btrim(p_username))::extensions.citext;
$$;

-- Rate limiting de janela fixa. Retorna true se a requisição é permitida.
create or replace function public.hit_rate_limit(p_key text, p_max integer, p_window_seconds integer)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.rate_limits%rowtype;
begin
  insert into public.rate_limits as rl (key, window_start, hits)
    values (p_key, now(), 1)
    on conflict (key) do update set
      hits = case when rl.window_start < now() - make_interval(secs => p_window_seconds) then 1 else rl.hits + 1 end,
      window_start = case when rl.window_start < now() - make_interval(secs => p_window_seconds) then now() else rl.window_start end
    returning * into v_row;
  -- limpeza oportunista
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_row.hits <= p_max;
end;
$$;

-- Consome convite: valida hash, prazo, uso e revogação; matricula nos cursos pré-selecionados.
create or replace function public.consume_invitation(p_token_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.invitations%rowtype;
  v_course uuid;
begin
  select * into v_inv from public.invitations where token_hash = p_token_hash for update;
  if not found or v_inv.used_at is not null or v_inv.revoked_at is not null or v_inv.expires_at <= now() then
    raise exception 'Convite inválido ou expirado.' using errcode = '22023';
  end if;
  update public.invitations set used_at = now() where id = v_inv.id;
  for v_course in select course_id from public.invitation_courses where invitation_id = v_inv.id loop
    insert into public.enrollments (student_id, course_id, status, source, created_by)
      values (v_inv.student_id, v_course, 'active', 'invitation', v_inv.created_by)
      on conflict (student_id, course_id) do nothing;
  end loop;
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
    values (v_inv.student_id, 'invitation.accepted', 'invitation', v_inv.id::text, jsonb_build_object('student_id', v_inv.student_id));
  return v_inv.student_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- Permissões de execução explícitas
-- -----------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_active_user() to anon, authenticated;
grant execute on function public.has_course_access(uuid) to anon, authenticated;
grant execute on function public.can_view_course(uuid) to anon, authenticated;
grant execute on function public.admin_log(text, text, text, jsonb) to authenticated;
grant execute on function public.accept_legal_terms(text, text) to authenticated;
grant execute on function public.touch_lesson(uuid) to authenticated;
grant execute on function public.set_lesson_completion(uuid, boolean) to authenticated;
grant execute on function public.admin_set_lesson_progress(uuid, uuid, boolean, text) to authenticated;
grant execute on function public.enroll_self(uuid) to authenticated;
grant execute on function public.admin_issue_certificate(uuid, text) to authenticated;
grant execute on function public.admin_revoke_certificate(uuid, text) to authenticated;
grant execute on function public.admin_reissue_certificate(uuid, text) to authenticated;
grant execute on function public.validate_certificate(text) to anon, authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_list_students(text, public.profile_status, integer, integer) to authenticated;
grant execute on function public.admin_get_student_account(uuid) to authenticated;
grant execute on function public.slugify(text) to anon, authenticated;

grant execute on function public.resolve_login_identifier(text) to service_role;
grant execute on function public.hit_rate_limit(text, integer, integer) to service_role;
grant execute on function public.consume_invitation(text) to service_role;
grant execute on all functions in schema public to service_role;

-- Funções criadas futuramente não ficam executáveis por padrão
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;
