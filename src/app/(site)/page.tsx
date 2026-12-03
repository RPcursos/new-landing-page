import { ArrowRight, Award, BadgeCheck, BookOpen, Briefcase, Clock, HeartPulse, MessageCircle, ShieldCheck, Smartphone, Users } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CourseCard, CourseGrid } from "@/components/course/course-card";
import { SectionHeading } from "@/components/shared/page-header";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  getCategories,
  getCategoryCounts,
  getCurrentPromotions,
  getFeaturedCourses,
  getPromotedCourses,
  getPublishedFaqs,
  getPublishedTestimonials,
} from "@/lib/data/courses";
import { siteUrl } from "@/lib/env";
import { formatCents } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export const revalidate = 300;

export const metadata: Metadata = { alternates: { canonical: "/" } };

const BENEFIT_ICONS = [Smartphone, BookOpen, Award, MessageCircle, Users, ShieldCheck];
const CATEGORY_ICONS: Record<string, typeof Briefcase> = {
  "setor-administrativo-e-de-saude": HeartPulse,
  "setor-operacional-e-de-comercio": Briefcase,
};

async function safe<T>(p: Promise<T>, fallback: T): Promise<T> {
  try {
    return await p;
  } catch (err) {
    console.error(err);
    return fallback;
  }
}

export default async function HomePage() {
  const [settings, categories, counts, featured, promoted, promotions, faqs, testimonials] = await Promise.all([
    getSiteSettings(),
    safe(getCategories(), []),
    safe(getCategoryCounts(), new Map<string, number>()),
    safe(getFeaturedCourses(6), []),
    safe(getPromotedCourses(3), []),
    safe(getCurrentPromotions(), []),
    safe(getPublishedFaqs(), []),
    safe(getPublishedTestimonials(), []),
  ]);
  const { home, contact, company, certificate } = settings;
  const combos = promotions.filter((p) => p.kind === "certificate_combo");

  const orgJsonLd = {
    "@context": "https://schema.org",
    "@type": "EducationalOrganization",
    name: company.name,
    url: siteUrl,
    ...(company.logo_url ? { logo: company.logo_url } : {}),
    sameAs: [contact.instagram_url, contact.facebook_url].filter(Boolean),
    contactPoint: { "@type": "ContactPoint", telephone: `+${contact.whatsapp}`, contactType: "customer service", availableLanguage: "Portuguese" },
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(orgJsonLd).replace(/</g, "\\u003c") }} />

      {/* 1. Hero */}
      <section className="relative overflow-hidden bg-brand-green-800 text-white">
        <div className="container-page grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div>
            {home.hero_eyebrow ? (
              <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-white/20 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-gold-500">
                <BadgeCheck className="size-4" aria-hidden="true" /> {home.hero_eyebrow}
              </p>
            ) : null}
            <h1 className="text-4xl font-extrabold leading-[1.1] sm:text-5xl lg:text-[3.4rem]">{home.hero_title}</h1>
            <p className="mt-5 max-w-xl text-lg text-white/85">{home.hero_subtitle}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg" variant="gold">
                <Link href="/cursos">
                  Explorar cursos <ArrowRight className="size-5" />
                </Link>
              </Button>
              <WhatsAppButton phone={contact.whatsapp} message={whatsappMessages.general()} size="lg" label="Falar pelo WhatsApp" />
            </div>
          </div>
          <div className="relative hidden aspect-[4/3] overflow-hidden rounded-lg lg:block">
            <Image
              src={home.hero_image_url ?? "/images/hero-sala-de-aula.jpg"}
              alt="Estudantes em sala de aula durante uma capacitação"
              fill
              priority
              sizes="(min-width: 1024px) 45vw, 0px"
              className="object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gold-500" />
          </div>
        </div>
      </section>

      {/* 2. Categorias */}
      {categories.length ? (
        <section className="container-page py-16" aria-labelledby="categorias">
          <SectionHeading eyebrow="Áreas de formação" title="Categorias de cursos" description="Escolha a área que mais combina com seus objetivos profissionais." />
          <h2 id="categorias" className="sr-only">Categorias</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            {categories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.slug] ?? BookOpen;
              const n = counts.get(cat.id) ?? 0;
              return (
                <Link
                  key={cat.id}
                  href={`/cursos?categoria=${cat.slug}`}
                  className="group relative flex min-h-44 overflow-hidden rounded-lg border bg-brand-green-900 text-white"
                >
                  {cat.image_url ? (
                    <Image src={cat.image_url} alt="" fill sizes="(min-width: 768px) 50vw, 100vw" className="object-cover opacity-35 transition-opacity group-hover:opacity-45" />
                  ) : null}
                  <div className="relative flex w-full flex-col justify-end p-6">
                    <Icon className="mb-3 size-7 text-gold-500" aria-hidden="true" />
                    <h3 className="text-xl font-bold">{cat.name}</h3>
                    <p className="mt-1 text-sm text-white/85">
                      {n} {n === 1 ? "curso disponível" : "cursos disponíveis"}
                    </p>
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-gold-500 group-hover:underline">
                      Ver cursos <ArrowRight className="size-4" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 3. Cursos em destaque */}
      {featured.length ? (
        <section className="bg-white py-16" aria-labelledby="destaques">
          <div className="container-page">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <SectionHeading eyebrow="Catálogo" title="Cursos em destaque" />
              <Button asChild variant="outline">
                <Link href="/cursos">Ver todos os cursos <ArrowRight className="size-4" /></Link>
              </Button>
            </div>
            <h2 id="destaques" className="sr-only">Cursos em destaque</h2>
            <div className="mt-8">
              <CourseGrid>
                {featured.map((c) => <CourseCard key={c.id} course={c} whatsapp={contact.whatsapp} />)}
              </CourseGrid>
            </div>
          </div>
        </section>
      ) : null}

      {/* 4. Promoções vigentes */}
      {combos.length || promoted.length ? (
        <section className="container-page py-16" aria-labelledby="promocoes-home">
          <SectionHeading eyebrow="Promoções vigentes" title="Aproveite as condições especiais" />
          <h2 id="promocoes-home" className="sr-only">Promoções</h2>
          {combos.length ? (
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              {combos.map((p) => (
                <div key={p.id} className="flex flex-col justify-between gap-4 rounded-lg border-2 border-gold-500 bg-gold-100/50 p-6 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="text-lg font-bold">{p.title}</h3>
                    {p.description ? <p className="mt-1 text-sm text-muted-foreground">{p.description}</p> : null}
                    <p className="mt-2 font-heading text-2xl font-extrabold text-brand-green-800">
                      {p.combo_quantity} certificados por {formatCents(p.combo_price_cents)}
                    </p>
                  </div>
                  <WhatsAppButton phone={contact.whatsapp} message={whatsappMessages.certificateCombo()} label="Quero o combo" />
                </div>
              ))}
            </div>
          ) : null}
          {promoted.length ? (
            <div className="mt-8">
              <CourseGrid>
                {promoted.map((c) => <CourseCard key={c.id} course={c} whatsapp={contact.whatsapp} />)}
              </CourseGrid>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* 5. Benefícios */}
      {home.benefits.length ? (
        <section className="bg-brand-green-50 py-16" aria-labelledby="beneficios">
          <div className="container-page">
            <SectionHeading eyebrow="Por que estudar conosco" title="Benefícios de estudar na plataforma" align="center" />
            <h2 id="beneficios" className="sr-only">Benefícios</h2>
            <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {home.benefits.map((b, i) => {
                const Icon = BENEFIT_ICONS[i % BENEFIT_ICONS.length];
                return (
                  <li key={b.title} className="rounded-lg border bg-white p-6">
                    <Icon className="size-7 text-brand-green-700" aria-hidden="true" />
                    <h3 className="mt-4 text-base font-bold">{b.title}</h3>
                    <p className="mt-2 text-sm text-muted-foreground">{b.text}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>
      ) : null}

      {/* 6. Como funciona a matrícula */}
      {home.steps.length ? (
        <section className="container-page py-16" aria-labelledby="como-funciona">
          <SectionHeading eyebrow="Passo a passo" title="Como funciona a matrícula" />
          <h2 id="como-funciona" className="sr-only">Como funciona</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {home.steps.map((s, i) => (
              <li key={s.title} className="relative border-l-2 border-gold-500 pl-5">
                <span className="font-heading text-sm font-bold text-gold-600">Etapa {i + 1}</span>
                <h3 className="mt-1 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {/* 7. Certificados */}
      <section className="bg-white py-16" aria-labelledby="certificados-home">
        <div className="container-page grid items-center gap-10 lg:grid-cols-2">
          <div>
            <SectionHeading eyebrow="Certificação" title="Certificado com código de autenticidade" description={certificate.info_text ?? undefined} />
            <h2 id="certificados-home" className="sr-only">Certificados</h2>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Button asChild>
                <Link href="/certificados">Saiba mais sobre certificados</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/validar-certificado">Validar um certificado</Link>
              </Button>
            </div>
          </div>
          <div className="rounded-lg border bg-background p-6">
            <ul className="space-y-4 text-sm">
              <li className="flex gap-3"><ShieldCheck className="size-5 shrink-0 text-brand-green-700" aria-hidden="true" /> Código único de autenticidade e QR Code para validação pública.</li>
              <li className="flex gap-3"><Clock className="size-5 shrink-0 text-brand-green-700" aria-hidden="true" /> Carga horária e data de conclusão registradas no documento.</li>
              <li className="flex gap-3"><Award className="size-5 shrink-0 text-brand-green-700" aria-hidden="true" /> Download em PDF diretamente na área do aluno após a liberação.</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 8. Sobre a empresa */}
      <section className="container-page grid items-center gap-10 py-16 lg:grid-cols-2" aria-labelledby="sobre-home">
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg">
          <Image src="/images/sobre-treinamento.jpg" alt="Turma participando de um treinamento" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
        <div>
          <SectionHeading eyebrow="Quem somos" title={home.about_title} />
          <h2 id="sobre-home" className="sr-only">Sobre</h2>
          <p className="mt-4 text-base leading-7 text-muted-foreground">{home.about_text}</p>
          <Button asChild variant="outline" className="mt-6">
            <Link href="/sobre">Conheça a RP Cursos</Link>
          </Button>
        </div>
      </section>

      {/* 9. Depoimentos (somente cadastrados e publicados pelo administrador) */}
      {testimonials.length ? (
        <section className="bg-brand-green-50 py-16" aria-labelledby="depoimentos">
          <div className="container-page">
            <SectionHeading eyebrow="Depoimentos" title="O que dizem nossos alunos" />
            <h2 id="depoimentos" className="sr-only">Depoimentos</h2>
            <ul className="mt-8 grid gap-5 md:grid-cols-3">
              {testimonials.map((t) => (
                <li key={t.id} className="rounded-lg border bg-white p-6">
                  <blockquote className="text-sm leading-6">“{t.content}”</blockquote>
                  <p className="mt-4 text-sm font-semibold">{t.author_name}</p>
                  {t.author_role || t.course ? (
                    <p className="text-xs text-muted-foreground">{[t.author_role, t.course?.title].filter(Boolean).join(" · ")}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {/* 10. Perguntas frequentes */}
      {faqs.length ? (
        <section className="container-page py-16" aria-labelledby="faq">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr]">
            <SectionHeading eyebrow="Dúvidas" title="Perguntas frequentes" description="Não encontrou sua resposta? Fale com a equipe pelo WhatsApp." />
            <h2 id="faq" className="sr-only">Perguntas frequentes</h2>
            <Accordion type="single" collapsible className="rounded-lg border bg-white px-5">
              {faqs.map((f) => (
                <AccordionItem key={f.id} value={f.id}>
                  <AccordionTrigger className="text-left text-base">{f.question}</AccordionTrigger>
                  <AccordionContent className="text-sm leading-6 text-muted-foreground">{f.answer}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </div>
        </section>
      ) : null}

      {/* 11. Chamada final */}
      <section className="bg-brand-green-800 text-white">
        <div className="container-page flex flex-col items-start justify-between gap-6 py-14 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">{home.final_cta_title}</h2>
            {home.final_cta_text ? <p className="mt-2 max-w-2xl text-white/85">{home.final_cta_text}</p> : null}
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <WhatsAppButton phone={contact.whatsapp} message={whatsappMessages.general()} size="lg" />
            <Button asChild size="lg" variant="gold">
              <Link href="/cursos">Ver cursos</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
