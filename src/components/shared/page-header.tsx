import type { ReactNode } from "react";

export function PageHeader({ eyebrow, title, description, children }: { eyebrow?: string; title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <section className="border-b bg-brand-green-800 text-white">
      <div className="container-page py-12 sm:py-16">
        {eyebrow ? <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-gold-500">{eyebrow}</p> : null}
        <h1 className="max-w-3xl text-3xl font-bold sm:text-4xl">{title}</h1>
        {description ? <p className="mt-4 max-w-2xl text-base text-white/85 sm:text-lg">{description}</p> : null}
        {children ? <div className="mt-6">{children}</div> : null}
      </div>
    </section>
  );
}

export function SectionHeading({ eyebrow, title, description, align = "left" }: { eyebrow?: string; title: string; description?: ReactNode; align?: "left" | "center" }) {
  return (
    <div className={align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"}>
      {eyebrow ? <p className="mb-2 text-sm font-semibold uppercase tracking-wider text-brand-green-700">{eyebrow}</p> : null}
      <h2 className="text-2xl font-bold text-foreground sm:text-3xl">{title}</h2>
      {description ? <p className="mt-3 text-base text-muted-foreground">{description}</p> : null}
    </div>
  );
}
