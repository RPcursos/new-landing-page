import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/** Paginação acessível baseada em links (funciona sem JavaScript). */
export function PaginationNav({ page, pageCount, buildHref }: { page: number; pageCount: number; buildHref: (page: number) => string }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter((p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1);
  const items: (number | "gap")[] = [];
  pages.forEach((p, i) => {
    if (i > 0 && p - pages[i - 1] > 1) items.push("gap");
    items.push(p);
  });
  const base = "inline-flex h-10 min-w-10 items-center justify-center rounded-md border px-3 text-sm font-medium";
  return (
    <nav aria-label="Paginação" className="mt-10 flex items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={buildHref(page - 1)} className={cn(base, "bg-white hover:bg-muted")} rel="prev">
          <ChevronLeft className="size-4" /> <span className="sr-only sm:not-sr-only sm:ml-1">Anterior</span>
        </Link>
      ) : null}
      {items.map((it, i) =>
        it === "gap" ? (
          <span key={`g${i}`} className="px-1 text-muted-foreground">…</span>
        ) : (
          <Link
            key={it}
            href={buildHref(it)}
            aria-current={it === page ? "page" : undefined}
            className={cn(base, it === page ? "border-brand-green-800 bg-brand-green-800 text-white" : "bg-white hover:bg-muted")}
          >
            {it}
          </Link>
        ),
      )}
      {page < pageCount ? (
        <Link href={buildHref(page + 1)} className={cn(base, "bg-white hover:bg-muted")} rel="next">
          <span className="sr-only sm:not-sr-only sm:mr-1">Próxima</span> <ChevronRight className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
