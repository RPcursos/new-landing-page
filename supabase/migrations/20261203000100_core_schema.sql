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
