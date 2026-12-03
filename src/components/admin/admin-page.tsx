import { ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function AdminPage({
  title,
  description,
  breadcrumbs = [],
  actions,
  children,
}: {
  title: string;
  description?: ReactNode;
  breadcrumbs?: { href: string; label: string }[];
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {breadcrumbs.length ? (
        <nav aria-label="Trilha de navegação" className="mb-3">
          <ol className="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
            <li><Link href="/admin" className="hover:text-foreground">Painel</Link></li>
            {breadcrumbs.map((b) => (
              <li key={b.href} className="flex items-center gap-1">
                <ChevronRight className="size-3.5" aria-hidden="true" />
                <Link href={b.href} className="hover:text-foreground">{b.label}</Link>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{title}</h1>
          {description ? <p className="mt-1 text-muted-foreground">{description}</p> : null}
        </div>
        {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
      </div>
      {children}
    </div>
  );
}

export function Panel({ title, description, actions, children, className }: { title?: string; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-lg border bg-white ${className ?? ""}`}>
      {title ? (
        <header className="flex flex-col gap-2 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-bold">{title}</h2>
            {description ? <p className="text-sm text-muted-foreground">{description}</p> : null}
          </div>
          {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
        </header>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function StatusBadge({ tone, children }: { tone: "green" | "gold" | "gray" | "red" | "blue"; children: ReactNode }) {
  const cls = {
    green: "bg-brand-green-100 text-brand-green-800",
    gold: "bg-gold-100 text-[#5c4415]",
    gray: "bg-muted text-muted-foreground",
    red: "bg-destructive/10 text-destructive",
    blue: "bg-sky-100 text-sky-900",
  }[tone];
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cls}`}>{children}</span>;
}

export const COURSE_STATUS: Record<string, { label: string; tone: "green" | "gold" | "gray" }> = {
  draft: { label: "Rascunho", tone: "gold" },
  published: { label: "Publicado", tone: "green" },
  archived: { label: "Arquivado", tone: "gray" },
};

export const ENROLLMENT_STATUS: Record<string, { label: string; tone: "green" | "gold" | "gray" | "red" | "blue" }> = {
  active: { label: "Ativa", tone: "green" },
  completed: { label: "Concluída", tone: "blue" },
  suspended: { label: "Suspensa", tone: "gold" },
  revoked: { label: "Revogada", tone: "red" },
  expired: { label: "Expirada", tone: "gray" },
};
