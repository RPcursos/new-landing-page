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
