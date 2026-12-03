import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Auditoria" };
const PER_PAGE = 50;

export default async function AuditPage({ searchParams }: PageProps<"/admin/auditoria">) {
  await requireAdmin();
  const sp = await searchParams;
  const action = typeof sp.acao === "string" ? sp.acao.replace(/[^a-z_.]/g, "").slice(0, 60) : "";
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  let q = supabase.from("audit_logs").select("id, actor_id, action, entity_type, entity_id, metadata, created_at", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (action) q = q.ilike("action", `${action}%`);
  const { data: logs, count } = await q;
  const ids = [...new Set((logs ?? []).map((l) => l.actor_id).filter((x): x is string => !!x))];
  const { data: actors } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const name = new Map((actors ?? []).map((a) => [a.id, a.full_name]));
  return (
    <AdminPage title="Auditoria" description="Registro imutável das ações administrativas e eventos sensíveis. Senhas e tokens nunca são registrados.">
      <form className="mb-4 flex gap-2">
        <Input name="acao" defaultValue={action} placeholder="Filtrar por ação (ex.: certificate, student.created)" aria-label="Filtrar por ação" className="max-w-sm" />
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>
      {logs?.length ? (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <Table>
            <TableHeader><TableRow><TableHead>Data</TableHead><TableHead>Autor</TableHead><TableHead>Ação</TableHead><TableHead>Entidade</TableHead><TableHead>Detalhes</TableHead></TableRow></TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap">{formatDateTime(l.created_at)}</TableCell>
                  <TableCell>{l.actor_id ? name.get(l.actor_id) ?? "—" : "Sistema"}</TableCell>
                  <TableCell className="font-mono text-xs">{l.action}</TableCell>
                  <TableCell className="text-xs">{l.entity_type}<span className="block font-mono text-muted-foreground">{l.entity_id}</span></TableCell>
                  <TableCell className="max-w-md truncate font-mono text-xs" title={JSON.stringify(l.metadata)}>{JSON.stringify(l.metadata)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : <EmptyState title="Nenhum registro" />}
      <PaginationNav page={page} pageCount={Math.ceil((count ?? 0) / PER_PAGE)} buildHref={(p) => `/admin/auditoria?${new URLSearchParams({ ...(action ? { acao: action } : {}), page: String(p) })}`} />
    </AdminPage>
  );
}
