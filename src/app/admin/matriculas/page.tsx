import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, ENROLLMENT_STATUS, StatusBadge } from "@/components/admin/admin-page";
import { EnrollmentActions } from "@/components/admin/enrollment-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDate, formatPercent } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Matrículas" };
const PER_PAGE = 30;
const STATUSES = ["active", "completed", "suspended", "revoked", "expired"] as const;

export default async function EnrollmentsPage({ searchParams }: PageProps<"/admin/matriculas">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = STATUSES.find((s) => s === sp.status);
  const course = typeof sp.curso === "string" && /^[0-9a-f-]{36}$/.test(sp.curso) ? sp.curso : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  let query = supabase
    .from("enrollments")
    .select("id, status, source, enrolled_at, expires_at, progress_percent, student_id, course:courses(id, title, certificate_available), certificates(id, status)", { count: "exact" })
    .order("enrolled_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (status) query = query.eq("status", status);
  if (course) query = query.eq("course_id", course);
  const [{ data: rows, count }, { data: courses }] = await Promise.all([query, supabase.from("courses").select("id, title").neq("status", "archived").order("title")]);
  const ids = [...new Set((rows ?? []).map((r) => r.student_id))];
  const { data: students } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const name = new Map((students ?? []).map((s) => [s.id, s.full_name]));
  const href = (p: number) => `/admin/matriculas?${new URLSearchParams({ ...(status ? { status } : {}), ...(course ? { curso: course } : {}), page: String(p) })}`;

  return (
    <AdminPage title="Matrículas" description="Para matricular, abra o cadastro do aluno. A matrícula paga só é liberada após confirmação comercial.">
      <form className="mb-4 flex flex-col gap-2 sm:flex-row">
        <select name="status" defaultValue={status ?? ""} aria-label="Status" className="h-10 rounded-md border bg-white px-3 text-sm">
          <option value="">Todos os status</option>
          {STATUSES.map((s) => <option key={s} value={s}>{ENROLLMENT_STATUS[s].label}</option>)}
        </select>
        <select name="curso" defaultValue={course ?? ""} aria-label="Curso" className="h-10 min-w-0 flex-1 rounded-md border bg-white px-3 text-sm">
          <option value="">Todos os cursos</option>
          {(courses ?? []).map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>
      {rows?.length ? (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <Table>
            <TableHeader><TableRow><TableHead>Aluno</TableHead><TableHead>Curso</TableHead><TableHead>Progresso</TableHead><TableHead>Início</TableHead><TableHead>Validade</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Ações</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {rows.map((r) => {
                const st = ENROLLMENT_STATUS[r.status];
                const cert = (r.certificates ?? []).find((c) => c.status === "issued") ?? null;
                return (
                  <TableRow key={r.id}>
                    <TableCell><Link className="font-medium text-brand-green-800 hover:underline" href={`/admin/alunos/${r.student_id}`}>{name.get(r.student_id) ?? "—"}</Link></TableCell>
                    <TableCell className="max-w-xs">{r.course?.title}</TableCell>
                    <TableCell className="tabular-nums">{formatPercent(r.progress_percent)}</TableCell>
                    <TableCell>{formatDate(r.enrolled_at)}</TableCell>
                    <TableCell>{r.expires_at ? formatDate(r.expires_at) : "Sem prazo"}</TableCell>
                    <TableCell className="space-x-1"><StatusBadge tone={st.tone}>{st.label}</StatusBadge>{cert ? <StatusBadge tone="green">Certificado</StatusBadge> : null}</TableCell>
                    <TableCell><EnrollmentActions enrollmentId={r.id} status={r.status} certificate={cert} certificateAvailable={!!r.course?.certificate_available} expiresAt={r.expires_at} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : <EmptyState title="Nenhuma matrícula encontrada" />}
      <PaginationNav page={page} pageCount={Math.ceil((count ?? 0) / PER_PAGE)} buildHref={href} />
    </AdminPage>
  );
}
