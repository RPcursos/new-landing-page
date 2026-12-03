import { BadgePercent, CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CourseCard, CourseGrid } from "@/components/course/course-card";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Button } from "@/components/ui/button";
import { getCurrentPromotions, getPromotedCourses } from "@/lib/data/courses";
import { formatCents, formatDate } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export const revalidate = 120;
export const metadata: Metadata = { title: "Promoções", description: "Promoções vigentes em cursos e certificados.", alternates: { canonical: "/promocoes" } };

export default async function PromotionsPage() {
  const [settings, promotions, courses] = await Promise.all([getSiteSettings(), getCurrentPromotions(), getPromotedCourses(24)]);
  return (
    <>
      <PageHeader eyebrow="Ofertas" title="Promoções vigentes" description="Somente promoções ativas e dentro do período de validade são exibidas." />
      <div className="container-page space-y-12 py-10">
        {promotions.length ? (
          <ul className="grid gap-5 md:grid-cols-2">
            {promotions.map((p) => (
              <li key={p.id} className="flex flex-col gap-4 rounded-lg border bg-white p-6">
                <div className="flex items-start gap-3">
                  <BadgePercent className="mt-1 size-6 shrink-0 text-gold-600" aria-hidden="true" />
                  <div>
                    <h2 className="text-lg font-bold">{p.title}</h2>
                    {p.description ? <p className="mt-1 text-sm text-muted-foreground">{p.description}</p> : null}
                    {p.kind === "certificate_combo" ? (
                      <p className="mt-2 font-heading text-xl font-extrabold text-brand-green-800">
                        {p.combo_quantity} certificados por {formatCents(p.combo_price_cents)}
                      </p>
                    ) : null}
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      {p.ends_at ? `Válida até ${formatDate(p.ends_at)}` : `Vigente desde ${formatDate(p.starts_at)}`}
                    </p>
                  </div>
                </div>
                {p.kind === "certificate_combo" ? (
                  <WhatsAppButton phone={settings.contact.whatsapp} message={whatsappMessages.certificateCombo()} label="Quero o combo" className="self-start" />
                ) : p.promotion_courses.length ? (
                  <ul className="flex flex-wrap gap-2 text-sm">
                    {p.promotion_courses
                      .filter((pc) => pc.course?.status === "published")
                      .map((pc) => (
                        <li key={`${pc.course!.id}-${pc.target_type}`}>
                          <Link href={`/cursos/${pc.course!.slug}`} className="rounded-full border px-3 py-1 hover:bg-muted">
                            {pc.course!.title} {pc.target_type === "certificate" ? "(certificado)" : ""}
                          </Link>
                        </li>
                      ))}
                  </ul>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={BadgePercent} title="Nenhuma promoção vigente no momento" description="Acompanhe nossas redes sociais ou fale com a equipe pelo WhatsApp." action={<Button asChild><Link href="/cursos">Ver cursos</Link></Button>} />
        )}
        {courses.length ? (
          <section>
            <h2 className="text-2xl font-bold">Cursos com preço promocional</h2>
            <div className="mt-6">
              <CourseGrid>{courses.map((c) => <CourseCard key={c.id} course={c} whatsapp={settings.contact.whatsapp} />)}</CourseGrid>
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
