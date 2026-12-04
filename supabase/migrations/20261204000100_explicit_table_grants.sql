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
