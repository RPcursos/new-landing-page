import { Plus, Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, COURSE_STATUS, StatusBadge } from "@/components/admin/admin-page";
import { EmptyState } from "@/components/shared/empty-state";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth/dal";
import { sanitizeSearch } from "@/lib/data/courses";
import { accessLabel } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cursos" };
const PER_PAGE = 30;

export default async function AdminCoursesPage({ searchParams }: PageProps<"/admin/cursos">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sanitizeSearch(sp.q) : "";
  const status = typeof sp.status === "string" && ["draft", "published", "archived"].includes(sp.status) ? (sp.status as "draft" | "published" | "archived") : undefined;
  const category = typeof sp.categoria === "string" && /^[0-9a-f-]{36}$/.test(sp.categoria) ? sp.categoria : undefined;
  const page = Math.max(1, Number(sp.page) || 1);
  const supabase = await createClient();
  let query = supabase
    .from("courses")
    .select("id, title, slug, status, pricing_type, price_cents, is_featured, updated_at, category:categories(name), enrollments(count), lessons(count)", { count: "exact" })
    .order("title")
    .range((page - 1) * PER_PAGE, page * PER_PAGE - 1);
  if (q) query = query.ilike("title", `%${q}%`);
  if (status) query = query.eq("status", status);
  if (category) query = query.eq("category_id", category);
  const [{ data: courses, count }, { data: categories }] = await Promise.all([query, supabase.from("categories").select("id, name").order("position")]);
  const href = (p: number) => `/admin/cursos?${new URLSearchParams({ ...(q ? { q } : {}), ...(status ? { status } : {}), ...(category ? { categoria: category } : {}), page: String(p) })}`;

  return (
    <AdminPage title="Cursos" description={`${count ?? 0} curso(s).`} actions={<Button asChild><Link href="/admin/cursos/novo"><Plus className="size-4" /> Novo curso</Link></Button>}>
      <form className="mb-4 flex flex-col gap-2 sm:flex-row" role="search">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input name="q" defaultValue={q} placeholder="Buscar curso" aria-label="Buscar curso" className="pl-9" />
        </div>
        <select name="status" defaultValue={status ?? ""} aria-label="Status" className="h-10 rounded-md border bg-white px-3 text-sm">
          <option value="">Todos os status</option><option value="published">Publicados</option><option value="draft">Rascunhos</option><option value="archived">Arquivados</option>
        </select>
        <select name="categoria" defaultValue={category ?? ""} aria-label="Categoria" className="h-10 rounded-md border bg-white px-3 text-sm">
          <option value="">Todas as categorias</option>
          {(categories ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <Button type="submit" variant="outline">Filtrar</Button>
      </form>
      {courses?.length ? (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <Table>
            <TableHeader><TableRow><TableHead>Curso</TableHead><TableHead>Categoria</TableHead><TableHead>Acesso</TableHead><TableHead>Aulas</TableHead><TableHead>Matrículas</TableHead><TableHead>Status</TableHead></TableRow></TableHeader>
            <TableBody>
              {courses.map((c) => {
                const st = COURSE_STATUS[c.status];
                return (
                  <TableRow key={c.id}>
                    <TableCell className="max-w-sm"><Link href={`/admin/cursos/${c.id}`} className="font-medium text-brand-green-800 hover:underline">{c.title}</Link>{c.is_featured ? <span className="ml-2 text-xs text-gold-600">Destaque</span> : null}</TableCell>
                    <TableCell>{c.category?.name ?? "—"}</TableCell>
                    <TableCell>{accessLabel({ pricing_type: c.pricing_type, price_cents: c.price_cents, certificate_available: false, certificate_price_cents: null })}</TableCell>
                    <TableCell className="tabular-nums">{c.lessons?.[0]?.count ?? 0}</TableCell>
                    <TableCell className="tabular-nums">{c.enrollments?.[0]?.count ?? 0}</TableCell>
                    <TableCell><StatusBadge tone={st.tone}>{st.label}</StatusBadge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : (
        <EmptyState title="Nenhum curso encontrado" action={<Button asChild><Link href="/admin/cursos/novo">Criar curso</Link></Button>} />
      )}
      <PaginationNav page={page} pageCount={Math.ceil((count ?? 0) / PER_PAGE)} buildHref={href} />
    </AdminPage>
  );
}
