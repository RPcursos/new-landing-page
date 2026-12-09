import { Award, Clock, MonitorPlay } from "lucide-react";
import Link from "next/link";
import { CourseCover } from "@/components/course/course-cover";
import { PriceBlock } from "@/components/course/price-block";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { CourseCardData } from "@/lib/data/courses";
import { modalityLabel } from "@/lib/data/courses";
import { formatWorkload } from "@/lib/format";
import { hasActivePromotion } from "@/lib/pricing";
import { whatsappLink, whatsappMessages } from "@/lib/whatsapp";

export function CourseCard({ course, whatsapp }: { course: CourseCardData; whatsapp: string }) {
  const workload = formatWorkload(course.workload_hours, course.workload_label);
  const promo = hasActivePromotion(course);
  const viaWhatsapp = course.pricing_type === "free" && !course.self_enrollment_enabled;
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-lg border bg-card shadow-xs transition-shadow hover:shadow-md" data-testid="course-card">
      <Link href={`/cursos/${course.slug}`} className="relative block" tabIndex={-1} aria-hidden="true">
        <CourseCover title={course.title} imageUrl={course.cover_image_url} categoryName={course.category?.name} />
        {promo ? <Badge className="absolute top-3 left-3 bg-gold-500 text-[#18231e]">Promoção</Badge> : null}
      </Link>
      <div className="flex flex-1 flex-col gap-3 p-5">
        {course.category ? <p className="text-xs font-semibold uppercase tracking-wide text-brand-green-700">{course.category.name}</p> : null}
        <h3 className="font-heading text-lg font-bold leading-snug">
          <Link href={`/cursos/${course.slug}`} className="hover:text-brand-green-700 hover:underline">
            {course.title}
          </Link>
        </h3>
        {course.short_description ? <p className="line-clamp-2 text-sm text-muted-foreground">{course.short_description}</p> : null}
        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {workload ? (
            <li className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden="true" /> {workload}</li>
          ) : null}
          <li className="inline-flex items-center gap-1"><MonitorPlay className="size-3.5" aria-hidden="true" /> {modalityLabel(course.modality)}</li>
          {course.certificate_available ? (
            <li className="inline-flex items-center gap-1"><Award className="size-3.5" aria-hidden="true" /> Com certificado</li>
          ) : null}
        </ul>
        <PriceBlock course={course} className="mt-auto border-t pt-3" />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button asChild variant="outline">
            <Link href={`/cursos/${course.slug}`}>Conhecer o curso</Link>
          </Button>
          {viaWhatsapp ? (
            <Button asChild>
              <Link href={`/matricula/${course.slug}`} aria-label={`Matricular-se em ${course.title}`}>Matricular</Link>
            </Button>
          ) : (
            <Button asChild variant="whatsapp">
              <a href={whatsappLink(whatsapp, whatsappMessages.course(course.title))} target="_blank" rel="noopener noreferrer" aria-label={`${course.pricing_type === "free" ? "Falar sobre a matrícula em" : "Contratar"} ${course.title} pelo WhatsApp (abre em nova aba)`}>
                <WhatsAppIcon className="size-4" /> {course.pricing_type === "free" ? "Matrícula" : "Contratar"}
              </a>
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}

export function CourseGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}
