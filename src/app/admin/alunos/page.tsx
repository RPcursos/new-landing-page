import { Search, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, StatusBadge } from "@/components/admin/admin-page";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Alunos" };
const PER_PAGE = 25;

export default async function StudentsPage({ searchParams }: PageProps<"/admin/alunos">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 100) : "";
  const status = sp.status === "active" || sp.status === "inactive" ? sp.status : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  const { data: rows } = await supabase.rpc("admin_list_students", { p_search: q || undefined, p_status: status, p_limit: PER_PAGE, p_offset: (page - 1) * PER_PAGE });
  const total = Number(rows?.[0]?.total_count ?? 0);
  const href = (p: number) => `/admin/alunos?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), page: String(p) })}`;

  return (
    <AdminPage title="Alunos" description={`${total} aluno(s) encontrado(s).`} actions={<Button asChild><Link href="/admin/alunos/novo"><UserPlus className="size-4" /> Cadastrar aluno</Link></Button>}>
      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="q" defaultValue={q} placeholder="Buscar por nome, usuário ou e-mail" aria-label="Buscar alunos" className="pl-9" />
        </div>
        <select name="status" defaultValue={status ?? ""} aria-label="Status" className="h-10 rounded-md border bg-white px-3 text-sm">
          <option value="">Todos os status</option>
          <option value="active">Ativos</option>
          <option value="inactive">Inativos</option>
        </select>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>
      {rows?.length ? (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <Table>
            <TableHeader>
              <TableRow><TableHead>Nome</TableHead><TableHead>Usuário</TableHead><TableHead>E-mail</TableHead><TableHead>Matrículas</TableHead><TableHead>Status</TableHead><TableHead>Cadastro</TableHead></TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell><Link href={`/admin/alunos/${r.id}`} className="font-medium text-brand-green-800 hover:underline">{r.full_name}</Link></TableCell>
                  <TableCell className="font-mono text-xs">{r.username}</TableCell>
                  <TableCell>{r.email ?? <span className="text-muted-foreground">sem e-mail</span>}</TableCell>
                  <TableCell className="tabular-nums">{r.enrollments_count}</TableCell>
                  <TableCell className="space-x-1">
                    <StatusBadge tone={r.status === "active" ? "green" : "gray"}>{r.status === "active" ? "Ativo" : "Inativo"}</StatusBadge>
                    {r.must_change_password ? <StatusBadge tone="gold">1º acesso pendente</StatusBadge> : null}
                  </TableCell>
                  <TableCell>{formatDate(r.created_at)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState title="Nenhum aluno encontrado" description={q ? "Tente outra busca." : "Cadastre o primeiro aluno ou aguarde novos cadastros pelo site."} />
      )}
      <PaginationNav page={page} pageCount={Math.ceil(total / PER_PAGE)} buildHref={href} />
    </AdminPage>
  );
}
