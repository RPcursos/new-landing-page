import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Panel, StatusBadge } from "@/components/admin/admin-page";
import { EnrollmentActions } from "@/components/admin/enrollment-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Certificados" };
const PER_PAGE = 30;

export default async function CertificatesAdminPage({ searchParams }: PageProps<"/admin/certificados">) {
  await requireAdmin();
  const sp = await searchParams;
  const code = typeof sp.codigo === "string" ? sp.codigo.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 30) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();

  // Elegíveis: matrículas concluídas, curso com certificado e sem certificado válido
  const { data: completed } = await supabase
    .from("enrollments")
    .select("id, status, completed_at, expires_at, student_id, course:courses!inner(id, title, certificate_available, certificate_price_cents), certificates(id, status)")
    .eq("status", "completed")
    .eq("course.certificate_available", true)
    .order("completed_at", { ascending: false })
    .limit(200);
  const eligible = (completed ?? []).filter((e) => !(e.certificates ?? []).some((c) => c.status === "issued"));

  let certQuery = supabase
    .from("certificates")
    .select("id, verification_code, status, issued_at, is_exceptional, revoked_at, revocation_reason, enrollment_id, student_id, certificate_snapshot", { count: "exact" })
    .order("issued_at", { ascending: false })
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (code) certQuery = certQuery.ilike("verification_code", `%${code}%`);
  const { data: certs, count } = await certQuery;

  const ids = [...new Set([...eligible.map((e) => e.student_id)])];
  const { data: students } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const name = new Map((students ?? []).map((s) => [s.id, s.full_name]));

  return (
    <AdminPage title="Certificados" description="Emissão manual após a confirmação do pagamento do certificado (quando aplicável).">
      <Panel title={`Aguardando emissão (${eligible.length})`} description="Alunos que concluíram o curso e ainda não têm certificado." className="mb-6">
        {eligible.length ? (
          <ul className="divide-y">
            {eligible.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span><Link href={`/admin/alunos/${e.student_id}`} className="font-medium text-brand-green-800 hover:underline">{name.get(e.student_id) ?? "—"}</Link> · {e.course.title} <span className="text-muted-foreground">· concluído em {formatDate(e.completed_at)}</span></span>
                <EnrollmentActions enrollmentId={e.id} status={e.status} certificate={null} certificateAvailable expiresAt={e.expires_at} />
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-muted-foreground">Nenhum certificado pendente.</p>}
      </Panel>

      <Panel title="Certificados registrados">
        <form className="mb-4 flex gap-2" role="search">
          <Input name="codigo" defaultValue={code} placeholder="Buscar por código" aria-label="Buscar por código" className="max-w-xs" />
          <Button type="submit" variant="outline">Buscar</Button>
        </form>
        {certs?.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Código</TableHead><TableHead>Aluno</TableHead><TableHead>Curso</TableHead><TableHead>Emissão</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Ações</span></TableHead></TableRow></TableHeader>
              <TableBody>
                {certs.map((c) => {
                  const snap = c.certificate_snapshot as { student_name?: string; course_title?: string };
                  return (
                    <TableRow key={c.id}>
                      <TableCell className="font-mono text-xs">{c.verification_code}</TableCell>
                      <TableCell><Link href={`/admin/alunos/${c.student_id}`} className="hover:underline">{snap.student_name}</Link></TableCell>
                      <TableCell className="max-w-xs">{snap.course_title}</TableCell>
                      <TableCell>{formatDate(c.issued_at)}</TableCell>
                      <TableCell className="space-x-1">
                        <StatusBadge tone={c.status === "issued" ? "green" : "red"}>{c.status === "issued" ? "Válido" : "Revogado"}</StatusBadge>
                        {c.is_exceptional ? <StatusBadge tone="gold">Excepcional</StatusBadge> : null}
                        {c.revocation_reason ? <span className="block text-xs text-muted-foreground">{c.revocation_reason}</span> : null}
                      </TableCell>
                      <TableCell className="whitespace-nowrap">
                        <Button asChild variant="ghost" size="sm"><a href={`/api/certificados/${c.id}/pdf`} target="_blank" rel="noopener">PDF</a></Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : <EmptyState title="Nenhum certificado" description={code ? "Nenhum código corresponde à busca." : "Os certificados emitidos aparecerão aqui."} />}
        <PaginationNav page={page} pageCount={Math.ceil((count ?? 0) / PER_PAGE)} buildHref={(p) => `/admin/certificados?${new URLSearchParams({ ...(code ? { codigo: code } : {}), page: String(p) })}`} />
      </Panel>
    </AdminPage>
  );
}
