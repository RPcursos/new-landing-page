import { Skeleton } from "@/components/ui/skeleton";

/** Esqueleto genérico exibido durante o carregamento de páginas com dados. */
export function PageSkeleton({ rows = 4, grid = false }: { rows?: number; grid?: boolean }) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 lg:px-8" role="status" aria-label="Carregando">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="mt-3 h-4 w-96 max-w-full" />
      <div className={grid ? "mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "mt-8 space-y-3"}>
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} className={grid ? "h-64 w-full" : "h-16 w-full"} />
        ))}
      </div>
      <span className="sr-only">Carregando…</span>
    </div>
  );
}
