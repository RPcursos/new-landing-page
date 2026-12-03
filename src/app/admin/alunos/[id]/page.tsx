import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPage, ENROLLMENT_STATUS, Panel, StatusBadge } from "@/components/admin/admin-page";
import { EnrollmentActions, ProgressCorrection } from "@/components/admin/enrollment-actions";
import { AddEnrollmentDialog, NoteForm, StudentAccessActions, StudentEditForm } from "@/components/admin/student-actions";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { revokeInvitationAction } from "@/lib/actions/admin/students";
import { requireAdmin } from "@/lib/auth/dal";
import { siteUrl } from "@/lib/env";
import { formatDate, formatDateTime, formatPercent } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Aluno" };

const SOURCE = { self: "Autoinscrição", admin: "Administrador", invitation: "Convite" } as const;

export default async function StudentDetailPage({ params }: PageProps<"/admin/alunos/[id]">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: profile }, { data: roles }, { data: account }, { data: enrollments }, { data: notes }, { data: invitations }, { data: courses }, { data: requests }, settings] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", id),
    supabase.rpc("admin_get_student_account", { p_student_id: id }).maybeSingle(),
    supabase
      .from("enrollments")
      .select("id, status, source, enrolled_at, expires_at, completed_at, progress_percent, completed_lessons, total_required_lessons, last_accessed_at, commercial_confirmation, course:courses(id, title, slug, certificate_available, lessons(id, title, position, is_required, module:course_modules(title, position))), lesson_progress(lesson_id, completed), certificates(id, verification_code, status, issued_at, is_exceptional)")
      .eq("student_id", id)
      .order("enrolled_at", { ascending: false }),
    supabase.from("student_notes").select("id, content, created_at, author_id").eq("student_id", id).order("created_at", { ascending: false }),
    supabase.from("invitations").select("id, created_at, expires_at, used_at, revoked_at").eq("student_id", id).order("created_at", { ascending: false }).limit(10),
    supabase.from("courses").select("id, title, status").neq("status", "archived").order("title"),
    supabase.from("privacy_requests").select("id, kind, status, created_at").eq("user_id", id).order("created_at", { ascending: false }),
    getSiteSettings(),
  ]);
  if (!profile || !roles?.length) notFound();
  const authorIds = [...new Set((notes ?? []).map((n) => n.author_id).filter((a): a is string => !!a))];
  const { data: authors } = authorIds.length ? await supabase.from("profiles").select("id, full_name").in("id", authorIds) : { data: [] };
  const authorName = new Map((authors ?? []).map((a) => [a.id, a.full_name]));
  const isAdminAccount = roles.some((r) => r.role === "admin");
  const enrolledIds = new Set((enrollments ?? []).map((e) => e.course?.id));

  return (
    <AdminPage
      title={profile.full_name}
      description={<span className="font-mono text-sm">@{profile.username}</span>}
      breadcrumbs={[{ href: "/admin/alunos", label: "Alunos" }, { href: `/admin/alunos/${id}`, label: profile.full_name }]}
    >
      {isAdminAccount ? <p className="mb-4 rounded-md border bg-gold-100/60 p-3 text-sm">Esta conta é de administrador. Ações de aluno estão desabilitadas.</p> : null}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Matrículas" actions={isAdminAccount ? null : <AddEnrollmentDialog studentId={id} courses={(courses ?? []).filter((c) => !enrolledIds.has(c.id))} />}>
            {enrollments?.length ? (
              <ul className="space-y-4">
                {enrollments.map((e) => {
                  const st = ENROLLMENT_STATUS[e.status];
                  const cert = (e.certificates ?? []).find((c) => c.status === "issued") ?? null;
                  const done = new Set((e.lesson_progress ?? []).filter((p) => p.completed).map((p) => p.lesson_id));
                  const lessons = [...(e.course?.lessons ?? [])]
                    .sort((a, b) => (a.module?.position ?? 0) - (b.module?.position ?? 0) || a.position - b.position)
                    .map((l) => ({ id: l.id, title: l.title, module: l.module?.title ?? "", completed: done.has(l.id), required: l.is_required }));
                  return (
                    <li key={e.id} className="rounded-lg border p-4">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0">
                          <p className="font-semibold">{e.course?.title}</p>
                          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span>Desde {formatDate(e.enrolled_at)}</span>
                            <span>{SOURCE[e.source]}</span>
                            {e.expires_at ? <span>Acesso até {formatDate(e.expires_at)}</span> : <span>Sem prazo</span>}
                            {e.completed_at ? <span>Concluído em {formatDate(e.completed_at)}</span> : null}
                            {e.last_accessed_at ? <span>Último acesso {formatDateTime(e.last_accessed_at)}</span> : null}
                          </p>
                          {e.commercial_confirmation ? <p className="mt-1 text-xs">Confirmação: {e.commercial_confirmation}</p> : null}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                          {!isAdminAccount ? <EnrollmentActions enrollmentId={e.id} status={e.status} certificate={cert} certificateAvailable={!!e.course?.certificate_available} expiresAt={e.expires_at} /> : null}
                        </div>
                      </div>
                      <div className="mt-3 flex items-center gap-3">
                        <Progress value={Number(e.progress_percent)} className="h-2 flex-1" aria-label="Progresso" />
                        <span className="text-sm tabular-nums">{formatPercent(e.progress_percent)}</span>
                        <span className="text-xs text-muted-foreground">{e.completed_lessons}/{e.total_required_lessons} aulas</span>
                        {!isAdminAccount ? <ProgressCorrection enrollmentId={e.id} lessons={lessons} /> : null}
                      </div>
                      {(e.certificates ?? []).length ? (
                        <ul className="mt-3 space-y-1 border-t pt-3 text-xs">
                          {(e.certificates ?? []).map((c) => (
                            <li key={c.id} className="flex flex-wrap items-center gap-2">
                              <span className="font-mono">{c.verification_code}</span>
                              <StatusBadge tone={c.status === "issued" ? "green" : "red"}>{c.status === "issued" ? "Válido" : "Revogado"}</StatusBadge>
                              {c.is_exceptional ? <StatusBadge tone="gold">Excepcional</StatusBadge> : null}
                              <span className="text-muted-foreground">emitido em {formatDate(c.issued_at)}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma matrícula.</p>
            )}
          </Panel>

          <Panel title="Anotações internas" description="Visíveis somente para administradores.">
            <NoteForm id={id} />
            {notes?.length ? (
              <ul className="mt-4 space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-md bg-muted/50 p-3 text-sm">
                    <p className="whitespace-pre-wrap">{n.content}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{(n.author_id && authorName.get(n.author_id)) || "—"} · {formatDateTime(n.created_at)}</p>
                  </li>
                ))}
              </ul>
            ) : null}
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Conta">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-muted-foreground">E-mail</dt><dd>{account?.email ?? "Sem e-mail vinculado"}{account?.email && !account.email_confirmed_at ? " (não confirmado)" : ""}</dd></div>
              <div><dt className="text-muted-foreground">Status</dt><dd><StatusBadge tone={profile.status === "active" ? "green" : "gray"}>{profile.status === "active" ? "Ativo" : "Inativo"}</StatusBadge></dd></div>
              <div><dt className="text-muted-foreground">Acesso</dt><dd>{(account?.providers ?? []).map((p) => (p === "email" ? "E-mail/senha" : p === "google" ? "Google" : p)).join(", ") || "—"}</dd></div>
              {account?.must_change_password ? <div><dt className="text-muted-foreground">Primeiro acesso</dt><dd>Pendente{account.temporary_credentials_expires_at ? ` · senha temporária expira em ${formatDateTime(account.temporary_credentials_expires_at)}` : ""}</dd></div> : null}
              <div><dt className="text-muted-foreground">Último login</dt><dd>{formatDateTime(account?.last_sign_in_at)}</dd></div>
              <div><dt className="text-muted-foreground">Cadastro</dt><dd>{formatDateTime(profile.created_at)}</dd></div>
              <div><dt className="text-muted-foreground">Termos</dt><dd>{profile.terms_accepted_at ? `${formatDateTime(profile.terms_accepted_at)} (v. ${profile.terms_version})` : "Não aceitos"}</dd></div>
            </dl>
            {!isAdminAccount ? (
              <div className="mt-4 border-t pt-4">
                <StudentAccessActions id={id} firstName={profile.full_name.split(" ")[0]} status={profile.status} hasEmail={!!account?.email} siteName={settings.company.name} loginUrl={`${siteUrl}/login`} />
              </div>
            ) : null}
          </Panel>
          {!isAdminAccount ? (
            <Panel title="Dados pessoais">
              <StudentEditForm id={id} defaults={{ full_name: profile.full_name, phone: profile.phone, username: profile.username }} />
            </Panel>
          ) : null}
          <Panel title="Convites">
            {invitations?.length ? (
              <ul className="space-y-2 text-sm">
                {invitations.map((i) => {
                  const state = i.used_at ? "Utilizado" : i.revoked_at ? "Revogado" : new Date(i.expires_at) <= new Date() ? "Expirado" : "Pendente";
                  return (
                    <li key={i.id} className="flex items-center justify-between gap-2">
                      <span>{formatDate(i.created_at)} · <span className="text-muted-foreground">{state}</span></span>
                      {state === "Pendente" ? (
                        <ConfirmAction trigger={<Button variant="ghost" size="sm">Revogar</Button>} title="Revogar convite?" destructive action={revokeInvitationAction.bind(null, i.id)} />
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Nenhum convite.</p>}
          </Panel>
          {requests?.length ? (
            <Panel title="Solicitações">
              <ul className="space-y-1 text-sm">{requests.map((r) => <li key={r.id}>{formatDate(r.created_at)} · {r.kind} · {r.status}</li>)}</ul>
            </Panel>
          ) : null}
        </div>
      </div>
    </AdminPage>
  );
}
