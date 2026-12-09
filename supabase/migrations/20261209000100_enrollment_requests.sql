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
