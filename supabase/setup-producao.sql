-- RP Cursos e Treinamentos — estrutura completa do banco (gerado das migrações em supabase/migrations).
-- Rode UMA vez num projeto Supabase NOVO: SQL Editor → New query → cole tudo → Run.
-- Tudo roda numa transação: se der erro, nada é aplicado.
begin;

-- ===== 20261203000100_core_schema.sql =====
-- =============================================================================
-- RP Cursos e Treinamentos — esquema central
-- Todas as tabelas ficam no schema public com RLS habilitado (ver migration de
-- políticas). Valores monetários são armazenados em centavos inteiros.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;
create extension if not exists citext with schema extensions;

-- -----------------------------------------------------------------------------
-- Tipos enumerados
-- -----------------------------------------------------------------------------
create type public.app_role as enum ('admin', 'student');
create type public.profile_status as enum ('active', 'inactive');
create type public.course_status as enum ('draft', 'published', 'archived');
create type public.course_modality as enum ('online', 'presencial', 'hibrido');
create type public.pricing_type as enum ('free', 'paid', 'on_request');
create type public.certificate_release_mode as enum ('manual', 'automatic');
create type public.lesson_content_type as enum ('video', 'text', 'pdf', 'material', 'external_link');
create type public.enrollment_status as enum ('active', 'completed', 'suspended', 'revoked', 'expired');
create type public.enrollment_source as enum ('self', 'admin', 'invitation');
create type public.certificate_status as enum ('issued', 'revoked');
create type public.promotion_kind as enum ('course_price', 'certificate_price', 'certificate_combo');
create type public.promotion_target as enum ('course', 'certificate');
create type public.legal_document_kind as enum ('terms', 'privacy');
create type public.privacy_request_kind as enum ('support', 'data_correction', 'account_deletion');
create type public.privacy_request_status as enum ('open', 'in_progress', 'resolved', 'rejected');

-- -----------------------------------------------------------------------------
-- Função utilitária de updated_at
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Usuários
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  username extensions.citext not null unique
    check (username ~ '^[a-z0-9][a-z0-9._-]{2,29}$'),
  phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{8,20}$'),
  avatar_url text,
  status public.profile_status not null default 'active',
  last_seen_at timestamptz,
  terms_accepted_at timestamptz,
  terms_version text,
  privacy_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.profiles is 'Dados públicos/cadastrais do usuário. E-mail fica somente em auth.users.';
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create index profiles_status_idx on public.profiles (status);
create index profiles_created_at_idx on public.profiles (created_at desc);

create table public.user_roles (
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
comment on table public.user_roles is 'Papéis de autorização. Alterável somente pelo service role (script de bootstrap / operações administrativas).';

create table public.account_security (
  user_id uuid primary key references auth.users (id) on delete cascade,
  must_change_password boolean not null default false,
  temporary_credentials_expires_at timestamptz,
  uses_internal_email boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on column public.account_security.uses_internal_email is
  'true quando o e-mail em auth.users é um identificador interno @accounts.invalid (não recebe e-mails).';
create trigger account_security_updated_at before update on public.account_security
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- Catálogo
-- -----------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_url text,
  position integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger categories_updated_at before update on public.categories
  for each row execute function public.set_updated_at();

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 2 and 200),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_description text check (short_description is null or char_length(short_description) <= 400),
  description text,
  cover_image_url text,
  workload_hours integer check (workload_hours is null or workload_hours between 1 and 5000),
  workload_label text,
  duration_label text,
  level text,
  modality public.course_modality not null default 'online',
  target_audience text,
  prerequisites text,
  objectives text[] not null default '{}',
  market_relevance text,
  commercial_conditions text,
  instructor_name text,
  instructor_bio text,
  pricing_type public.pricing_type not null default 'free',
  price_cents integer check (price_cents is null or price_cents >= 0),
  self_enrollment_enabled boolean not null default true,
  certificate_available boolean not null default true,
  certificate_price_cents integer check (certificate_price_cents is null or certificate_price_cents >= 0),
  certificate_release_mode public.certificate_release_mode not null default 'manual',
  status public.course_status not null default 'draft',
  is_featured boolean not null default false,
  published_at timestamptz,
  legacy_source_url text,
  legacy_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- curso gratuito não pode ter preço de curso; curso pago exige preço
  constraint courses_pricing_consistency check (
    (pricing_type = 'free' and coalesce(price_cents, 0) = 0)
    or (pricing_type = 'paid' and price_cents is not null and price_cents > 0)
    or (pricing_type = 'on_request')
  ),
  -- autoinscrição somente para cursos gratuitos
  constraint courses_self_enrollment_free_only check (
    not self_enrollment_enabled or pricing_type = 'free'
  ),
  constraint courses_certificate_price_consistency check (
    certificate_available or certificate_price_cents is null
  )
);
comment on column public.courses.workload_label is 'Rótulo livre de carga horária (ex.: "80h a 120h"), usado quando a carga é uma faixa.';
comment on column public.courses.legacy_source_url is 'URL do site antigo de onde o curso foi importado (auditoria).';
create trigger courses_updated_at before update on public.courses
  for each row execute function public.set_updated_at();
create index courses_status_idx on public.courses (status);
create index courses_category_idx on public.courses (category_id);
create index courses_featured_idx on public.courses (is_featured) where status = 'published';
create index courses_published_at_idx on public.courses (published_at desc);
create index courses_title_search_idx on public.courses using gin (to_tsvector('portuguese', title));

create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger course_modules_updated_at before update on public.course_modules
  for each row execute function public.set_updated_at();
create index course_modules_course_idx on public.course_modules (course_id, position);

-- Metadados da aula (título, tipo, posição) podem ser públicos para cursos
-- publicados (estrutura curricular). O conteúdo fica em lesson_contents.
create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references public.course_modules (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  description text,
  content_type public.lesson_content_type not null default 'text',
  duration_minutes integer check (duration_minutes is null or duration_minutes between 0 and 10000),
  position integer not null default 0,
  is_required boolean not null default true,
  is_preview boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger lessons_updated_at before update on public.lessons
  for each row execute function public.set_updated_at();
create index lessons_module_idx on public.lessons (module_id, position);
create index lessons_course_idx on public.lessons (course_id);

-- Conteúdo privado da aula (acesso somente com matrícula válida, admin, ou aula de prévia)
create table public.lesson_contents (
  lesson_id uuid primary key references public.lessons (id) on delete cascade,
  body text,
  video_url text check (video_url is null or video_url ~* '^https://'),
  external_url text check (external_url is null or external_url ~* '^https://'),
  updated_at timestamptz not null default now()
);
create trigger lesson_contents_updated_at before update on public.lesson_contents
  for each row execute function public.set_updated_at();

create table public.lesson_materials (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 200),
  storage_path text,
  external_url text check (external_url is null or external_url ~* '^https://'),
  created_at timestamptz not null default now(),
  constraint lesson_materials_source check (num_nonnulls(storage_path, external_url) = 1)
);
create index lesson_materials_lesson_idx on public.lesson_materials (lesson_id);

-- -----------------------------------------------------------------------------
-- Matrículas e progresso
-- -----------------------------------------------------------------------------
-- Estratégia de histórico: uma linha por aluno/curso (unique). Mudanças de
-- estado ficam registradas em audit_logs.
create table public.enrollments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete restrict,
  status public.enrollment_status not null default 'active',
  source public.enrollment_source not null default 'admin',
  enrolled_at timestamptz not null default now(),
  expires_at timestamptz,
  completed_at timestamptz,
  progress_percent numeric(5, 2) not null default 0 check (progress_percent between 0 and 100),
  completed_lessons integer not null default 0 check (completed_lessons >= 0),
  total_required_lessons integer not null default 0 check (total_required_lessons >= 0),
  last_accessed_lesson_id uuid references public.lessons (id) on delete set null,
  last_accessed_at timestamptz,
  commercial_confirmation text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint enrollments_unique_student_course unique (student_id, course_id),
  constraint enrollments_expiry_after_start check (expires_at is null or expires_at > enrolled_at)
);
create trigger enrollments_updated_at before update on public.enrollments
  for each row execute function public.set_updated_at();
create index enrollments_course_idx on public.enrollments (course_id);
create index enrollments_status_idx on public.enrollments (status);
create index enrollments_enrolled_at_idx on public.enrollments (enrolled_at desc);

create table public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete cascade,
  lesson_id uuid not null references public.lessons (id) on delete cascade,
  completed boolean not null default false,
  completed_at timestamptz,
  last_accessed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint lesson_progress_unique unique (enrollment_id, lesson_id),
  constraint lesson_progress_completed_at check (completed = (completed_at is not null))
);
create index lesson_progress_lesson_idx on public.lesson_progress (lesson_id);

-- -----------------------------------------------------------------------------
-- Certificados
-- -----------------------------------------------------------------------------
create table public.certificates (
  id uuid primary key default gen_random_uuid(),
  enrollment_id uuid not null references public.enrollments (id) on delete restrict,
  student_id uuid not null references public.profiles (id) on delete restrict,
  course_id uuid not null references public.courses (id) on delete restrict,
  verification_code text not null unique check (verification_code ~ '^RP-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$'),
  certificate_snapshot jsonb not null,
  status public.certificate_status not null default 'issued',
  is_exceptional boolean not null default false,
  exceptional_reason text,
  issued_at timestamptz not null default now(),
  issued_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  revoked_by uuid references auth.users (id) on delete set null,
  revocation_reason text,
  replaces_certificate_id uuid references public.certificates (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint certificates_revocation_consistency check (
    (status = 'revoked' and revoked_at is not null and char_length(btrim(coalesce(revocation_reason, ''))) >= 3)
    or (status = 'issued' and revoked_at is null)
  ),
  constraint certificates_exceptional_reason check (
    not is_exceptional or char_length(btrim(coalesce(exceptional_reason, ''))) >= 5
  )
);
-- No máximo um certificado válido por matrícula
create unique index certificates_one_issued_per_enrollment
  on public.certificates (enrollment_id) where status = 'issued';
create index certificates_student_idx on public.certificates (student_id);
create index certificates_course_idx on public.certificates (course_id);

-- -----------------------------------------------------------------------------
-- Promoções
-- -----------------------------------------------------------------------------
create table public.promotions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 2 and 160),
  description text,
  kind public.promotion_kind not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  is_active boolean not null default true,
  is_featured boolean not null default false,
  banner_image_url text,
  combo_quantity integer,
  combo_price_cents integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promotions_dates check (ends_at is null or ends_at > starts_at),
  constraint promotions_combo check (
    (kind = 'certificate_combo' and combo_quantity between 2 and 50 and combo_price_cents > 0)
    or (kind <> 'certificate_combo' and combo_quantity is null and combo_price_cents is null)
  )
);
create trigger promotions_updated_at before update on public.promotions
  for each row execute function public.set_updated_at();
create index promotions_active_idx on public.promotions (is_active, starts_at, ends_at);

create table public.promotion_courses (
  promotion_id uuid not null references public.promotions (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  target_type public.promotion_target not null,
  promotional_price_cents integer not null check (promotional_price_cents >= 0),
  primary key (promotion_id, course_id, target_type)
);
create index promotion_courses_course_idx on public.promotion_courses (course_id);

-- -----------------------------------------------------------------------------
-- Convites
-- -----------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  used_at timestamptz,
  revoked_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  constraint invitations_expiry check (expires_at > created_at)
);
comment on column public.invitations.token_hash is 'SHA-256 (hex) do token. O token em claro nunca é armazenado.';
create index invitations_student_idx on public.invitations (student_id);

create table public.invitation_courses (
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete cascade,
  primary key (invitation_id, course_id)
);

-- -----------------------------------------------------------------------------
-- Conteúdo institucional configurável
-- -----------------------------------------------------------------------------
create table public.site_settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$'),
  value jsonb not null,
  is_public boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);
create trigger site_settings_updated_at before update on public.site_settings
  for each row execute function public.set_updated_at();

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  author_name text not null check (char_length(btrim(author_name)) between 2 and 120),
  author_role text,
  content text not null check (char_length(btrim(content)) between 5 and 1500),
  course_id uuid references public.courses (id) on delete set null,
  is_published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  course_id uuid references public.courses (id) on delete cascade,
  question text not null check (char_length(btrim(question)) between 3 and 300),
  answer text not null check (char_length(btrim(answer)) between 1 and 4000),
  position integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);
create index faqs_course_idx on public.faqs (course_id, position);

create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  kind public.legal_document_kind not null,
  version text not null check (char_length(version) between 1 and 40),
  title text not null,
  content text not null,
  is_current boolean not null default false,
  published_at timestamptz not null default now(),
  created_by uuid references auth.users (id) on delete set null,
  constraint legal_documents_unique_version unique (kind, version)
);
create unique index legal_documents_one_current on public.legal_documents (kind) where is_current;

-- -----------------------------------------------------------------------------
-- Administração, privacidade e auditoria
-- -----------------------------------------------------------------------------
create table public.student_notes (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  author_id uuid references auth.users (id) on delete set null,
  content text not null check (char_length(btrim(content)) between 1 and 4000),
  created_at timestamptz not null default now()
);
create index student_notes_student_idx on public.student_notes (student_id, created_at desc);

create table public.privacy_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind public.privacy_request_kind not null,
  message text not null check (char_length(btrim(message)) between 5 and 4000),
  status public.privacy_request_status not null default 'open',
  resolution_note text,
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index privacy_requests_user_idx on public.privacy_requests (user_id);
create index privacy_requests_status_idx on public.privacy_requests (status);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  action text not null check (char_length(action) between 2 and 80),
  entity_type text not null check (char_length(entity_type) between 2 and 60),
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index audit_logs_entity_idx on public.audit_logs (entity_type, entity_id, created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_id, created_at desc);
create index audit_logs_created_idx on public.audit_logs (created_at desc);

-- Controle de tentativas (rate limiting) — acessível somente pelo service role
create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits integer not null default 0
);

-- ===== 20261203000200_functions_triggers.sql =====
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

-- ===== 20261203000300_rls_policies.sql =====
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

-- ===== 20261203000400_storage.sql =====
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

-- ===== 20261203000500_default_settings.sql =====
-- =============================================================================
-- Configurações iniciais. Somente dados comerciais informados pelo cliente.
-- Tudo aqui é editável em /admin/configuracoes.
-- =============================================================================

insert into public.site_settings (key, value, is_public) values
('company', jsonb_build_object(
  'name', 'RP Cursos e Treinamentos',
  'cnpj', '63.653.491/0001-90',
  'president_name', 'Rogener Peniche',
  'address', null,
  'logo_url', null,
  'favicon_url', null
), true),
('contact', jsonb_build_object(
  'whatsapp', '5594981084394',
  'whatsapp_display', '(94) 98108-4394',
  'email', null,
  'instagram_url', 'https://www.instagram.com/rpcursose',
  'facebook_url', 'https://www.facebook.com/share/18eWUhVFQR/',
  'business_hours', null
), true),
('home', jsonb_build_object(
  'hero_eyebrow', 'Cursos livres de qualificação profissional',
  'hero_title', 'Conhecimento que transforma o seu futuro profissional.',
  'hero_subtitle', 'Encontre cursos e treinamentos para desenvolver suas habilidades e conquistar novas oportunidades.',
  'hero_image_url', null,
  'benefits', jsonb_build_array(
    jsonb_build_object('title', 'Estude no seu ritmo', 'text', 'Acesse as aulas online quando e onde for melhor para você.'),
    jsonb_build_object('title', 'Matrícula gratuita', 'text', 'Inscreva-se gratuitamente nos cursos e acompanhe seu progresso na área do aluno.'),
    jsonb_build_object('title', 'Certificado opcional', 'text', 'Ao concluir, solicite seu certificado com código de autenticidade verificável online.'),
    jsonb_build_object('title', 'Atendimento direto', 'text', 'Tire dúvidas e faça sua matrícula falando com a equipe pelo WhatsApp.')
  ),
  'steps', jsonb_build_array(
    jsonb_build_object('title', 'Escolha o curso', 'text', 'Navegue pelo catálogo e conheça o conteúdo programático de cada curso.'),
    jsonb_build_object('title', 'Crie sua conta', 'text', 'Cadastre-se gratuitamente e inscreva-se no curso escolhido.'),
    jsonb_build_object('title', 'Estude e conclua', 'text', 'Acompanhe as aulas e marque seu progresso na área do aluno.'),
    jsonb_build_object('title', 'Solicite o certificado', 'text', 'Após a conclusão, solicite o certificado pelo WhatsApp. Ele é liberado após a confirmação.')
  ),
  'about_title', 'Sobre a RP Cursos e Treinamentos',
  'about_text', 'A RP Cursos e Treinamentos oferece cursos livres de qualificação profissional nas áreas administrativa, de saúde, operacional e de comércio, com estudo online e certificação opcional.',
  'final_cta_title', 'Ficou com alguma dúvida?',
  'final_cta_text', 'Fale com nossa equipe pelo WhatsApp e receba orientação sobre cursos, matrícula e certificados.'
), true),
('certificate', jsonb_build_object(
  'responsible_name', 'Rogener Peniche',
  'responsible_role', 'Presidente',
  'body_text', 'concluiu o curso livre de qualificação profissional',
  'info_text', 'O certificado é opcional e emitido após a conclusão do curso e a confirmação do pagamento. Cada certificado possui um código de autenticidade que pode ser validado nesta página.',
  'legal_notice', 'Curso livre, sem exigência de autorização prévia do MEC, conforme a legislação aplicável a cursos livres.'
), true),
('certificate_validation', jsonb_build_object('show_full_name', true), true),
('seo', jsonb_build_object(
  'title', 'RP Cursos e Treinamentos',
  'description', 'Cursos livres de qualificação profissional online, com matrícula gratuita e certificado opcional.',
  'og_image_url', null
), true),
('footer', jsonb_build_object(
  'text', 'Cursos livres de qualificação profissional.'
), true),
('legal', jsonb_build_object('terms_version', '2026-12-v1-minuta', 'privacy_version', '2026-12-v1-minuta'), true)
on conflict (key) do nothing;

insert into public.legal_documents (kind, version, title, content, is_current) values
('terms', '2026-12-v1-minuta', 'Termos de Uso', $terms$
> **Minuta inicial sujeita à revisão do cliente e de assessoria jurídica.** Este texto não foi revisado juridicamente.

## 1. Sobre a plataforma
A plataforma da RP Cursos e Treinamentos (CNPJ 63.653.491/0001-90) disponibiliza cursos livres de qualificação profissional em formato online.

## 2. Cadastro
O usuário é responsável pela veracidade dos dados informados e pela guarda de sua senha. A conta é pessoal e intransferível.

## 3. Matrícula e acesso
A matrícula em cursos gratuitos pode ser feita pelo próprio aluno. Cursos e certificados pagos são contratados diretamente com a equipe comercial, e o acesso é liberado após confirmação.

## 4. Certificados
Certificados são emitidos conforme as regras de cada curso e possuem código de autenticidade. A emissão pode ser revogada em caso de fraude ou erro material.

## 5. Uso adequado
É proibido compartilhar o acesso, reproduzir ou distribuir o conteúdo dos cursos sem autorização.

## 6. Contato
Dúvidas podem ser enviadas pelos canais de atendimento informados no site.
$terms$, true),
('privacy', '2026-12-v1-minuta', 'Política de Privacidade', $privacy$
> **Minuta inicial sujeita à revisão do cliente e de assessoria jurídica.** Este texto não foi revisado juridicamente.

## 1. Dados coletados
Coletamos somente os dados necessários para a prestação do serviço: nome completo, e-mail, telefone (opcional), nome de usuário, dados de acesso e registros de progresso nos cursos.

## 2. Finalidade
Os dados são utilizados para criar e manter sua conta, liberar o acesso aos cursos, registrar seu progresso, emitir e validar certificados e prestar atendimento.

## 3. Compartilhamento
Não vendemos dados pessoais. Os dados são processados por fornecedores de infraestrutura (hospedagem, banco de dados e envio de e-mails) estritamente para operar a plataforma.

## 4. Validação de certificados
A página pública de validação exibe somente o nome do titular, o curso, a carga horária e as datas do certificado. Não exibimos e-mail, telefone ou documentos.

## 5. Seus direitos (LGPD)
Você pode solicitar acesso, correção ou exclusão dos seus dados pela área do aluno. Alguns registros (como certificados emitidos e registros de auditoria) podem ser mantidos para cumprimento de obrigações legais e para garantir a autenticidade de documentos emitidos.

## 6. Segurança
Adotamos controle de acesso, criptografia em trânsito e registros de auditoria para proteger seus dados.
$privacy$, true)
on conflict (kind, version) do nothing;

-- ===== 20261203000600_terms_acceptance_fix.sql =====
-- =============================================================================
-- Correção: accept_legal_terms era bloqueada por guard_profile_update, pois
-- auth.uid() continua sendo o aluno dentro da função SECURITY DEFINER.
-- A função passa a sinalizar a operação com uma configuração local à transação,
-- que só pode ser definida por código no banco (set_config não é exposta pela API).
-- =============================================================================

create or replace function public.guard_profile_update()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_accepting boolean := coalesce(current_setting('app.accepting_terms', true), '') = 'on';
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.id <> old.id
     or new.username is distinct from old.username
     or new.status is distinct from old.status
     or new.created_at is distinct from old.created_at
     or (not v_accepting and (
          new.terms_accepted_at is distinct from old.terms_accepted_at
          or new.terms_version is distinct from old.terms_version
          or new.privacy_version is distinct from old.privacy_version)) then
    raise exception 'Campo protegido não pode ser alterado pelo aluno.' using errcode = '42501';
  end if;

  if new.full_name is distinct from old.full_name and exists (
    select 1 from public.certificates c where c.student_id = old.id and c.status = 'issued'
  ) then
    raise exception 'Seu nome consta em certificado emitido. Solicite a correção à equipe.' using errcode = '42501';
  end if;
  return new;
end;
$$;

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
  perform set_config('app.accepting_terms', 'on', true);
  update public.profiles
    set terms_accepted_at = now(), terms_version = p_terms_version, privacy_version = p_privacy_version
    where id = auth.uid();
  perform set_config('app.accepting_terms', 'off', true);
  perform public.write_audit('legal.accepted', 'profile', auth.uid()::text,
    jsonb_build_object('terms_version', p_terms_version, 'privacy_version', p_privacy_version));
end;
$$;

revoke execute on function public.guard_profile_update() from public, anon, authenticated;
revoke execute on function public.accept_legal_terms(text, text) from public, anon;
grant execute on function public.accept_legal_terms(text, text) to authenticated;

-- ===== 20261204000100_explicit_table_grants.sql =====
-- Projetos Supabase novos não concedem mais privilégios automáticos às roles
-- anon/authenticated/service_role nas tabelas criadas pelas migrações. Sem
-- isso o site recebe "permission denied" (42501). O controle de linhas continua
-- sendo feito pelo RLS; aqui só tornamos as concessões explícitas e, em seguida,
-- reaplicamos as restrições de defesa em profundidade da migração de RLS.
-- Novas tabelas devem conceder seus privilégios explicitamente.

grant usage on schema public to anon, authenticated, service_role;

grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
grant usage, select on all sequences in schema public to anon, authenticated, service_role;

-- Reaplica as restrições (mesmas de 20261203000300_rls_policies.sql)
revoke all on public.profiles, public.user_roles, public.account_security, public.lesson_contents,
  public.lesson_materials, public.enrollments, public.lesson_progress, public.certificates,
  public.invitations, public.invitation_courses, public.student_notes, public.privacy_requests,
  public.audit_logs, public.rate_limits
  from anon;
revoke all on public.rate_limits from authenticated;
revoke all on public.invitations, public.invitation_courses from authenticated;
grant select, insert, update, delete on public.invitations, public.invitation_courses to authenticated;
revoke update, delete on public.audit_logs from authenticated;

-- ===== 20261205000100_whatsapp_enrollment_texts.sql =====
-- Textos do site para o modelo comercial definido pelo cliente:
-- curso gratuito, taxa referente ao certificado, matrícula pelo WhatsApp e
-- liberação do curso pelo painel após a confirmação.
update public.site_settings
set value = value || jsonb_build_object(
  'steps', jsonb_build_array(
    jsonb_build_object('title', 'Escolha o curso', 'text', 'Navegue pelo catálogo e conheça o conteúdo programático de cada curso.'),
    jsonb_build_object('title', 'Matricule-se pelo WhatsApp', 'text', 'Clique em "Quero me matricular" e fale com a nossa equipe. O curso é gratuito: você paga apenas a taxa do certificado.'),
    jsonb_build_object('title', 'Receba o acesso', 'text', 'Após a confirmação, o curso é liberado na sua área do aluno.'),
    jsonb_build_object('title', 'Estude e receba o certificado', 'text', 'Assista às aulas, conclua o curso e baixe seu certificado com código de autenticidade.')
  ),
  'benefits', jsonb_build_array(
    jsonb_build_object('title', 'Estude no seu ritmo', 'text', 'Acesse as aulas online quando e onde for melhor para você.'),
    jsonb_build_object('title', 'Cursos gratuitos', 'text', 'Você não paga pelo curso: a taxa é referente apenas ao certificado.'),
    jsonb_build_object('title', 'Certificado verificável', 'text', 'Certificado digital com código e QR Code de autenticidade, que pode ser validado online.'),
    jsonb_build_object('title', 'Atendimento direto', 'text', 'Tire dúvidas e faça sua matrícula falando com a equipe pelo WhatsApp.')
  )
), updated_at = now()
where key = 'home';

update public.site_settings
set value = value || jsonb_build_object('info_text',
  'O curso é gratuito; a taxa é referente ao certificado e é paga na matrícula. O certificado é emitido após a conclusão do curso e possui um código de autenticidade que pode ser validado nesta página.'),
  updated_at = now()
where key = 'certificate';

update public.site_settings
set value = value || jsonb_build_object('description',
  'Cursos livres de qualificação profissional online e gratuitos. Você paga apenas pelo certificado, com código de autenticidade verificável.'),
  updated_at = now()
where key = 'seo';

-- ===== 20261205000200_certificate_model.sql =====
-- Modelo de certificado enviado pelo cliente (05/12/2026): período do curso,
-- duração, cidade, nome completo da instituição e base legal no certificado.
-- O snapshot passa a guardar esses campos (certificados já emitidos não mudam).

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
      'duration_label', v_course.duration_label,
      'issuer_name', coalesce(v_settings ->> 'issuer_name', v_company ->> 'name', 'RP Cursos e Treinamentos'),
      'city', v_settings ->> 'city',
      'legal_notice', v_settings ->> 'legal_notice',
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


-- Textos do certificado conforme o modelo do cliente (editáveis no painel).
update public.site_settings
set value = value || jsonb_build_object(
  'responsible_name', 'Rogener Tavares Peniche',
  'responsible_role', 'Diretor Presidente',
  'issuer_name', 'RP Cursos e Treinamentos Profissionalizantes',
  'city', 'Belém/PA',
  'body_text', 'concluiu com aproveitamento o curso de',
  'legal_notice', 'Curso Livre conforme Lei nº 9.394/1996 (LDB) e Decreto nº 5.154/2004'
), updated_at = now()
where key = 'certificate';

-- ===== 20261209000100_enrollment_requests.sql =====
-- =============================================================================
-- Pedidos de matrícula (matrícula pelo WhatsApp com pagamento via PIX)
--
-- Fluxo: o aluno cadastrado pede a matrícula em um curso sem autoinscrição; o
-- pedido recebe um código (ex.: PED-7K3M9Q) e fica "aguardando pagamento". O
-- aluno envia o comprovante pelo WhatsApp e o admin libera o acesso (cria a
-- matrícula) ou recusa com justificativa.
-- =============================================================================

create type public.enrollment_request_status as enum ('pending', 'approved', 'rejected', 'cancelled');

create table public.enrollment_requests (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^PED-[A-Z0-9]{6}$'),
  student_id uuid not null references public.profiles (id) on delete cascade,
  course_id uuid not null references public.courses (id) on delete restrict,
  status public.enrollment_request_status not null default 'pending',
  -- valor cobrado no momento do pedido (taxa do certificado ou preço do curso)
  amount_cents integer check (amount_cents is null or amount_cents >= 0),
  -- WhatsApp informado no pedido (cópia para contato)
  phone text check (phone is null or phone ~ '^\+?[0-9 ()-]{8,20}$'),
  decision_note text check (decision_note is null or char_length(decision_note) <= 500),
  decided_at timestamptz,
  decided_by uuid references public.profiles (id) on delete set null,
  enrollment_id uuid references public.enrollments (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.enrollment_requests is 'Pedidos de matrícula aguardando confirmação de pagamento pela equipe.';
create trigger enrollment_requests_updated_at before update on public.enrollment_requests
  for each row execute function public.set_updated_at();
create index enrollment_requests_student_idx on public.enrollment_requests (student_id);
create index enrollment_requests_status_idx on public.enrollment_requests (status, created_at desc);
-- No máximo um pedido em aberto por aluno e curso
create unique index enrollment_requests_one_pending on public.enrollment_requests (student_id, course_id) where status = 'pending';

-- -----------------------------------------------------------------------------
-- RLS: aluno lê os próprios pedidos; admin lê todos. Escrita só pelas funções.
-- -----------------------------------------------------------------------------
alter table public.enrollment_requests enable row level security;
revoke all on public.enrollment_requests from anon, authenticated;
grant select on public.enrollment_requests to authenticated;
grant select, insert, update, delete on public.enrollment_requests to service_role;

create policy enrollment_requests_select_own_or_admin on public.enrollment_requests
  for select to authenticated
  using (student_id = auth.uid() or public.is_admin());

-- -----------------------------------------------------------------------------
-- Código do pedido: PED- + 6 símbolos sem caracteres ambíguos
-- -----------------------------------------------------------------------------
create or replace function public.generate_request_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_bytes bytea;
  v_code text;
  i integer;
begin
  loop
    v_bytes := extensions.gen_random_bytes(6);
    v_code := 'PED-';
    for i in 0..5 loop
      v_code := v_code || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.enrollment_requests where code = v_code);
  end loop;
  return v_code;
end;
$$;
revoke execute on function public.generate_request_code() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Aluno: cria (ou reaproveita) o pedido. Retorna o código.
-- -----------------------------------------------------------------------------
create or replace function public.request_enrollment(p_course_id uuid, p_phone text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_course public.courses%rowtype;
  v_existing public.enrollment_requests%rowtype;
  v_enrollment public.enrollments%rowtype;
  v_phone text := nullif(btrim(p_phone), '');
  v_code text;
  v_amount integer;
  v_promo integer;
begin
  if auth.uid() is null or not public.is_active_user() then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  if v_phone is null or v_phone !~ '^\+?[0-9 ()-]{8,20}$' then
    raise exception 'Informe um WhatsApp válido.' using errcode = '22023';
  end if;

  select * into v_course from public.courses where id = p_course_id;
  if not found or v_course.status <> 'published' then
    raise exception 'Curso indisponível.' using errcode = 'P0002';
  end if;
  if v_course.self_enrollment_enabled then
    raise exception 'Este curso permite inscrição direta.' using errcode = '22023';
  end if;

  select * into v_enrollment from public.enrollments where student_id = auth.uid() and course_id = p_course_id;
  if found then
    raise exception 'Você já possui matrícula neste curso.' using errcode = '23505';
  end if;

  -- Contato atualizado no perfil (o aluno pode corrigir o número ao pedir)
  update public.profiles set phone = v_phone where id = auth.uid() and phone is distinct from v_phone;

  select * into v_existing from public.enrollment_requests
    where student_id = auth.uid() and course_id = p_course_id and status = 'pending';
  if found then
    update public.enrollment_requests set phone = v_phone where id = v_existing.id;
    return v_existing.code;
  end if;

  -- Limite simples contra abuso: até 10 pedidos por dia por aluno
  if not public.hit_rate_limit('enrollment-request:' || auth.uid()::text, 10, 86400) then
    raise exception 'Muitos pedidos em sequência. Tente novamente amanhã ou fale conosco pelo WhatsApp.' using errcode = '54000';
  end if;

  -- Valor: preço do curso (pago) ou taxa do certificado, com a melhor promoção vigente
  v_amount := case when v_course.pricing_type = 'paid' then v_course.price_cents else v_course.certificate_price_cents end;
  select min(pc.promotional_price_cents) into v_promo
    from public.promotion_courses pc
    join public.promotions pr on pr.id = pc.promotion_id
    where pc.course_id = p_course_id
      and pc.target_type = (case when v_course.pricing_type = 'paid' then 'course' else 'certificate' end)::public.promotion_target
      and pr.is_active and pr.starts_at <= now() and (pr.ends_at is null or pr.ends_at > now());
  if v_amount is not null and v_promo is not null and v_promo < v_amount then
    v_amount := v_promo;
  end if;

  v_code := public.generate_request_code();
  insert into public.enrollment_requests (code, student_id, course_id, amount_cents, phone)
    values (v_code, auth.uid(), p_course_id, v_amount, v_phone);
  perform public.write_audit('enrollment_request.created', 'enrollment_request', v_code, jsonb_build_object('course_id', p_course_id));
  return v_code;
end;
$$;

-- Aluno: desiste do pedido em aberto
create or replace function public.cancel_enrollment_request(p_code text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Acesso negado.' using errcode = '42501';
  end if;
  update public.enrollment_requests
    set status = 'cancelled', decided_at = now(), decided_by = auth.uid()
    where code = upper(btrim(p_code)) and student_id = auth.uid() and status = 'pending';
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;
  perform public.write_audit('enrollment_request.cancelled', 'enrollment_request', upper(btrim(p_code)), '{}'::jsonb);
end;
$$;

-- -----------------------------------------------------------------------------
-- Admin: libera o acesso (cria a matrícula) ou recusa o pedido
-- -----------------------------------------------------------------------------
create or replace function public.admin_approve_enrollment_request(p_request_id uuid, p_note text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_req public.enrollment_requests%rowtype;
  v_enrollment public.enrollments%rowtype;
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_id uuid;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_req from public.enrollment_requests where id = p_request_id for update;
  if not found then
    raise exception 'Pedido não encontrado.' using errcode = 'P0002';
  end if;
  if v_req.status <> 'pending' then
    raise exception 'Este pedido já foi finalizado.' using errcode = '22023';
  end if;

  select * into v_enrollment from public.enrollments where student_id = v_req.student_id and course_id = v_req.course_id;
  if found then
    if v_enrollment.status not in ('active', 'completed') then
      raise exception 'O aluno tem uma matrícula inativa neste curso. Reative-a na página de matrículas.' using errcode = '22023';
    end if;
    v_id := v_enrollment.id;
  else
    insert into public.enrollments (student_id, course_id, status, source, commercial_confirmation, created_by)
      values (v_req.student_id, v_req.course_id, 'active', 'admin',
              left('Pedido ' || v_req.code || coalesce(' — ' || v_note, ''), 500), auth.uid())
      returning id into v_id;
  end if;

  update public.enrollment_requests
    set status = 'approved', decided_at = now(), decided_by = auth.uid(), decision_note = v_note, enrollment_id = v_id
    where id = v_req.id;
  perform public.write_audit('enrollment_request.approved', 'enrollment_request', v_req.code,
    jsonb_build_object('enrollment_id', v_id, 'student_id', v_req.student_id, 'course_id', v_req.course_id));
  return v_id;
end;
$$;

create or replace function public.admin_reject_enrollment_request(p_request_id uuid, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 500), '');
  v_code text;
begin
  if not public.is_admin() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if v_reason is null or char_length(v_reason) < 3 then
    raise exception 'Informe o motivo.' using errcode = '22023';
  end if;
  update public.enrollment_requests
    set status = 'rejected', decided_at = now(), decided_by = auth.uid(), decision_note = v_reason
    where id = p_request_id and status = 'pending'
    returning code into v_code;
  if v_code is null then
    raise exception 'Pedido não encontrado ou já finalizado.' using errcode = 'P0002';
  end if;
  perform public.write_audit('enrollment_request.rejected', 'enrollment_request', v_code, jsonb_build_object('reason', v_reason));
end;
$$;

revoke execute on function public.request_enrollment(uuid, text) from public, anon;
revoke execute on function public.cancel_enrollment_request(text) from public, anon;
revoke execute on function public.admin_approve_enrollment_request(uuid, text) from public, anon;
revoke execute on function public.admin_reject_enrollment_request(uuid, text) from public, anon;
grant execute on function public.request_enrollment(uuid, text) to authenticated;
grant execute on function public.cancel_enrollment_request(text) to authenticated;
grant execute on function public.admin_approve_enrollment_request(uuid, text) to authenticated;
grant execute on function public.admin_reject_enrollment_request(uuid, text) to authenticated;

-- -----------------------------------------------------------------------------
-- Painel: contagem de pedidos aguardando pagamento
-- -----------------------------------------------------------------------------
create or replace function public.admin_pending_enrollment_requests()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_admin()
    then (select count(*)::integer from public.enrollment_requests where status = 'pending')
    else 0 end;
$$;
revoke execute on function public.admin_pending_enrollment_requests() from public, anon;
grant execute on function public.admin_pending_enrollment_requests() to authenticated;

-- Lista para o painel (o e-mail vive em auth.users, que não é exposto pela API)
create or replace function public.admin_list_enrollment_requests(p_status public.enrollment_request_status default null)
returns table (
  id uuid, code text, status public.enrollment_request_status, amount_cents integer, phone text,
  decision_note text, created_at timestamptz, decided_at timestamptz,
  student_id uuid, student_name text, student_email text,
  course_id uuid, course_title text, course_slug text, decided_by_name text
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
    select r.id, r.code, r.status, r.amount_cents, coalesce(r.phone, p.phone),
           r.decision_note, r.created_at, r.decided_at,
           r.student_id, p.full_name,
           case when coalesce(s.uses_internal_email, false) then null else u.email::text end,
           r.course_id, c.title, c.slug, d.full_name
    from public.enrollment_requests r
    join public.profiles p on p.id = r.student_id
    join public.courses c on c.id = r.course_id
    left join auth.users u on u.id = r.student_id
    left join public.account_security s on s.user_id = r.student_id
    left join public.profiles d on d.id = r.decided_by
    where p_status is null or r.status = p_status
    order by (r.status = 'pending') desc, r.created_at desc
    limit 300;
end;
$$;
revoke execute on function public.admin_list_enrollment_requests(public.enrollment_request_status) from public, anon;
grant execute on function public.admin_list_enrollment_requests(public.enrollment_request_status) to authenticated;

-- -----------------------------------------------------------------------------
-- Configuração de pagamento (PIX) — exibida ao aluno após o pedido
-- -----------------------------------------------------------------------------
insert into public.site_settings (key, value)
values ('payment', jsonb_build_object(
  'pix_key', null,
  'pix_holder', 'RP Cursos e Treinamentos',
  'instructions', 'Após o pagamento, envie o comprovante pelo WhatsApp informando o código do pedido. Liberamos o acesso assim que o pagamento for confirmado.'
))
on conflict (key) do nothing;

-- Registra as migrações no histórico, para que o 'supabase db push' futuro não as repita.
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
alter table supabase_migrations.schema_migrations enable row level security;
insert into supabase_migrations.schema_migrations (version, name) values ('20261203000100', 'core_schema') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261203000200', 'functions_triggers') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261203000300', 'rls_policies') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261203000400', 'storage') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261203000500', 'default_settings') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261203000600', 'terms_acceptance_fix') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261204000100', 'explicit_table_grants') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261205000100', 'whatsapp_enrollment_texts') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261205000200', 'certificate_model') on conflict do nothing;
insert into supabase_migrations.schema_migrations (version, name) values ('20261209000100', 'enrollment_requests') on conflict do nothing;
commit;
