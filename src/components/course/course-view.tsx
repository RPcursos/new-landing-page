import { Award, BarChart3, CalendarClock, CheckCircle2, Clock, Lock, MonitorPlay, PlayCircle, Target, User, Users } from "lucide-react";
import Link from "next/link";
import { CourseCard, CourseGrid } from "@/components/course/course-card";
import { CourseCover } from "@/components/course/course-cover";
import { EnrollButton } from "@/components/course/enroll-button";
import { PriceBlock } from "@/components/course/price-block";
import { SectionHeading } from "@/components/shared/page-header";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { modalityLabel, type CourseCardData, type CourseDetail } from "@/lib/data/courses";
import { siteUrl } from "@/lib/env";
import { formatWorkload } from "@/lib/format";
import { certificatePrice } from "@/lib/pricing";
import type { SiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export function CourseView({
  course,
  related,
  settings,
  preview = false,
}: {
  course: CourseDetail;
  related: CourseCardData[];
  settings: SiteSettings;
  preview?: boolean;
}) {
  const workload = formatWorkload(course.workload_hours, course.workload_label);
  const totalLessons = course.modules.reduce((acc, m) => acc + m.lessons.length, 0);
  const cert = certificatePrice(course);
  const wa = settings.contact.whatsapp;
  /** Curso gratuito sem autoinscrição: a matrícula é feita pelo WhatsApp (taxa do certificado paga antes). */
  const enrollByWhatsapp = course.pricing_type === "free" && !course.self_enrollment_enabled;

  const courseJsonLd = {
    "@context": "https://schema.org",
    "@type": "Course",
    name: course.title,
    description: course.short_description ?? course.description ?? undefined,
    url: `${siteUrl}/cursos/${course.slug}`,
    provider: { "@type": "Organization", name: settings.company.name, sameAs: siteUrl },
    inLanguage: "pt-BR",
    isAccessibleForFree: course.pricing_type === "free",
    ...(course.workload_hours ? { timeRequired: `PT${course.workload_hours}H` } : {}),
    hasCourseInstance: { "@type": "CourseInstance", courseMode: course.modality === "online" ? "online" : course.modality === "presencial" ? "onsite" : "blended" },
  };

  return (
    <>
      {!preview ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(courseJsonLd).replace(/</g, "\\u003c") }} /> : null}
      <section className="border-b bg-brand-green-800 text-white">
        <div className="container-page py-8 sm:py-12">
          <Breadcrumb className="mb-6 [&_a]:text-white/80 [&_a:hover]:text-white [&_li]:text-white/70">
            <BreadcrumbList>
              <BreadcrumbItem><BreadcrumbLink asChild><Link href="/">Início</Link></BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbLink asChild><Link href="/cursos">Cursos</Link></BreadcrumbLink></BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem><BreadcrumbPage className="line-clamp-1 text-white">{course.title}</BreadcrumbPage></BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <div>
              {course.category ? (
                <Link href={`/cursos?categoria=${course.category.slug}`} className="text-sm font-semibold uppercase tracking-wider text-gold-500 hover:underline">
                  {course.category.name}
                </Link>
              ) : null}
              <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{course.title}</h1>
              {course.short_description ? <p className="mt-4 max-w-2xl text-lg text-white/85">{course.short_description}</p> : null}
              <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/90">
                {workload ? <li className="inline-flex items-center gap-2"><Clock className="size-4 text-gold-500" aria-hidden="true" /> Carga horária: {workload}</li> : null}
                {course.duration_label ? <li className="inline-flex items-center gap-2"><CalendarClock className="size-4 text-gold-500" aria-hidden="true" /> Duração: {course.duration_label}</li> : null}
                <li className="inline-flex items-center gap-2"><MonitorPlay className="size-4 text-gold-500" aria-hidden="true" /> {modalityLabel(course.modality)}</li>
                {course.level ? <li className="inline-flex items-center gap-2"><BarChart3 className="size-4 text-gold-500" aria-hidden="true" /> Nível {course.level.toLowerCase()}</li> : null}
                {course.certificate_available ? <li className="inline-flex items-center gap-2"><Award className="size-4 text-gold-500" aria-hidden="true" /> Certificado disponível</li> : null}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-10 py-10 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-12">
          {course.description && course.description !== course.short_description ? (
            <section aria-labelledby="sobre-curso">
              <h2 id="sobre-curso" className="text-2xl font-bold">Sobre o curso</h2>
              <p className="mt-3 whitespace-pre-line leading-7 text-muted-foreground">{course.description}</p>
            </section>
          ) : null}

          {course.objectives.length ? (
            <section aria-labelledby="objetivos">
              <h2 id="objetivos" className="flex items-center gap-2 text-2xl font-bold"><Target className="size-6 text-brand-green-700" aria-hidden="true" /> O que você vai aprender</h2>
              <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                {course.objectives.map((o) => (
                  <li key={o} className="flex gap-3 rounded-md border bg-white p-4 text-sm">
                    <CheckCircle2 className="size-5 shrink-0 text-brand-green-700" aria-hidden="true" /> {o}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {course.target_audience || course.prerequisites ? (
            <section className="grid gap-5 sm:grid-cols-2">
              {course.target_audience ? (
                <div className="rounded-lg border bg-white p-5">
                  <h2 className="flex items-center gap-2 text-lg font-bold"><Users className="size-5 text-brand-green-700" aria-hidden="true" /> Público-alvo</h2>
                  <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{course.target_audience}</p>
                </div>
              ) : null}
              {course.prerequisites ? (
                <div className="rounded-lg border bg-white p-5">
                  <h2 className="text-lg font-bold">Pré-requisitos</h2>
                  <p className="mt-2 whitespace-pre-line text-sm text-muted-foreground">{course.prerequisites}</p>
                </div>
              ) : null}
            </section>
          ) : null}

          {course.modules.length ? (
            <section aria-labelledby="conteudo-programatico">
              <h2 id="conteudo-programatico" className="text-2xl font-bold">Conteúdo programático</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {course.modules.length} {course.modules.length === 1 ? "módulo" : "módulos"}
                {totalLessons ? ` · ${totalLessons} ${totalLessons === 1 ? "aula" : "aulas"}` : ""}
                {workload ? ` · ${workload}` : ""}
              </p>
              <ol className="mt-5 divide-y rounded-lg border bg-white">
                {course.modules.map((m, i) => (
                  <li key={m.id} className="p-4">
                    <div className="flex gap-4">
                      <span className="font-heading text-sm font-bold text-gold-600 tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                      <div className="min-w-0">
                        <h3 className="font-semibold">{m.title}</h3>
                        {m.description ? <p className="mt-1 text-sm text-muted-foreground">{m.description}</p> : null}
                        {m.lessons.length ? (
                          <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
                            {m.lessons.map((l) => (
                              <li key={l.id} className="flex items-center gap-2">
                                {l.is_preview ? <PlayCircle className="size-4 text-brand-green-700" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
                                {l.title}
                                {l.is_preview ? <span className="text-xs font-medium text-brand-green-700">(prévia)</span> : null}
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          {course.market_relevance ? (
            <section aria-labelledby="mercado" className="rounded-lg border-l-4 border-gold-500 bg-white p-6">
              <h2 id="mercado" className="text-xl font-bold">Importância para o mercado de trabalho</h2>
              <p className="mt-3 leading-7 text-muted-foreground">{course.market_relevance}</p>
            </section>
          ) : null}

          {course.instructor_name ? (
            <section aria-labelledby="instrutor" className="rounded-lg border bg-white p-6">
              <h2 id="instrutor" className="flex items-center gap-2 text-xl font-bold"><User className="size-5 text-brand-green-700" aria-hidden="true" /> Instrutor</h2>
              <p className="mt-3 font-semibold">{course.instructor_name}</p>
              {course.instructor_bio ? <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{course.instructor_bio}</p> : null}
            </section>
          ) : null}

          {course.certificate_available ? (
            <section aria-labelledby="certificado" className="rounded-lg border bg-white p-6">
              <h2 id="certificado" className="flex items-center gap-2 text-xl font-bold"><Award className="size-5 text-brand-green-700" aria-hidden="true" /> Certificado</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {settings.certificate.info_text ??
                  "O certificado é emitido após a conclusão do curso e possui código de autenticidade verificável online."}
              </p>
              {course.certificate_release_mode === "manual" ? (
                <p className="mt-2 text-sm text-muted-foreground">A liberação é feita pela equipe após a conclusão e a confirmação do pagamento do certificado.</p>
              ) : null}
              {cert ? (
                <div className="mt-4">
                  <WhatsAppButton phone={wa} message={whatsappMessages.certificate(course.title)} label="Informações sobre o certificado" variant="outline" />
                </div>
              ) : null}
            </section>
          ) : null}

          {course.commercial_conditions ? (
            <section aria-labelledby="condicoes">
              <h2 id="condicoes" className="text-xl font-bold">Condições comerciais</h2>
              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">{course.commercial_conditions}</p>
            </section>
          ) : null}

          {course.faqs.length ? (
            <section aria-labelledby="faq-curso">
              <h2 id="faq-curso" className="text-2xl font-bold">Perguntas frequentes</h2>
              <Accordion type="single" collapsible className="mt-4 rounded-lg border bg-white px-5">
                {course.faqs.map((f) => (
                  <AccordionItem key={f.id} value={f.id}>
                    <AccordionTrigger className="text-left">{f.question}</AccordionTrigger>
                    <AccordionContent className="text-sm leading-6 text-muted-foreground">{f.answer}</AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </section>
          ) : null}
        </div>

        <aside className="lg:-mt-48">
          <div className="sticky top-24 overflow-hidden rounded-lg border bg-white shadow-md">
            <CourseCover title={course.title} imageUrl={course.cover_image_url} categoryName={course.category?.name} sizes="380px" priority />
            <div className="space-y-5 p-6">
              <PriceBlock course={course} size="lg" />
              <div className="flex flex-col gap-3">
                {!preview && course.pricing_type === "free" && course.self_enrollment_enabled ? (
                  <EnrollButton courseId={course.id} courseSlug={course.slug} />
                ) : null}
                {enrollByWhatsapp && !preview ? (
                  <Button asChild size="lg" className="w-full">
                    <Link href={`/matricula/${course.slug}`}>Quero me matricular</Link>
                  </Button>
                ) : null}
                <WhatsAppButton
                  phone={wa}
                  message={whatsappMessages.course(course.title)}
                  label={course.pricing_type === "free" ? "Tirar dúvidas no WhatsApp" : "Contratar pelo WhatsApp"}
                  size="lg"
                  variant={course.pricing_type === "free" ? "outline" : "whatsapp"}
                  className="w-full"
                />
              </div>
              <p className="text-xs leading-5 text-muted-foreground">
                {enrollByWhatsapp
                  ? "O curso é gratuito; a taxa é referente ao certificado. Faça o pedido, pague via PIX e envie o comprovante pelo WhatsApp — o acesso é liberado após a confirmação."
                  : course.pricing_type === "free"
                    ? "A matrícula no curso é gratuita. O certificado é opcional e cobrado à parte, quando indicado."
                    : "O pagamento é combinado diretamente com a equipe. O acesso é liberado após a confirmação."}
              </p>
            </div>
          </div>
        </aside>
      </div>

      {related.length ? (
        <section className="border-t bg-white py-14">
          <div className="container-page">
            <SectionHeading title="Cursos relacionados" />
            <div className="mt-8">
              <CourseGrid>
                {related.map((c) => <CourseCard key={c.id} course={c} whatsapp={wa} />)}
              </CourseGrid>
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
