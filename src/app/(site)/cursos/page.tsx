import { SearchX } from "lucide-react";
import type { Metadata } from "next";
import { CatalogFilters } from "@/components/course/catalog-filters";
import { CourseCard, CourseGrid } from "@/components/course/course-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { PaginationNav } from "@/components/shared/pagination-nav";
import { getCategories, listCourses, MODALITIES, PRICE_RANGES, SORT_OPTIONS, type CatalogFilters as Filters } from "@/lib/data/courses";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Cursos",
  description: "Catálogo de cursos livres de qualificação profissional da RP Cursos e Treinamentos.",
  alternates: { canonical: "/cursos" },
};

export default async function CatalogPage({ searchParams }: PageProps<"/cursos">) {
  const sp = await searchParams;
  const filters: Filters = Object.fromEntries(
    Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]),
  ) as Filters;
  const [settings, categories, result] = await Promise.all([getSiteSettings(), getCategories(), listCourses(filters)]);

  const buildHref = (page: number) => {
    const p = new URLSearchParams(Object.entries(filters).filter(([, v]) => v) as [string, string][]);
    if (page > 1) p.set("pagina", String(page));
    else p.delete("pagina");
    return `/cursos${p.size ? `?${p}` : ""}`;
  };

  return (
    <>
      <PageHeader eyebrow="Catálogo completo" title="Cursos" description="Encontre o curso ideal para desenvolver suas habilidades. Use a pesquisa e os filtros para refinar os resultados." />
      <div className="container-page py-10">
        <CatalogFilters
          categories={categories.map((c) => ({ value: c.slug, label: c.name }))}
          modalities={MODALITIES}
          priceRanges={PRICE_RANGES}
          sortOptions={SORT_OPTIONS}
        />
        <p className="mt-6 text-sm text-muted-foreground" aria-live="polite">
          {result.total === 1 ? "1 curso encontrado" : `${result.total} cursos encontrados`}
        </p>
        <div className="mt-4">
          {result.courses.length ? (
            <CourseGrid>
              {result.courses.map((c) => <CourseCard key={c.id} course={c} whatsapp={settings.contact.whatsapp} />)}
            </CourseGrid>
          ) : (
            <EmptyState icon={SearchX} title="Nenhum curso encontrado" description="Tente outros termos de pesquisa ou remova alguns filtros." />
          )}
        </div>
        <PaginationNav page={result.page} pageCount={result.pageCount} buildHref={buildHref} />
      </div>
    </>
  );
}
