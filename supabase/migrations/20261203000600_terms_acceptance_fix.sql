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
