import { Award, CheckCircle2, Circle, Lock, PlayCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { CourseProgress } from "@/components/student/progress-ring";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/dal";
import { getLearningCourse, isEnrollmentAccessible } from "@/lib/data/student";
import { formatDate } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Curso" };

export default async function StudentCoursePage({ params }: PageProps<"/aluno/cursos/[slug]">) {
  const user = await requireStudent();
  const { slug } = await params;
  const [data, settings] = await Promise.all([getLearningCourse(user.id, slug), getSiteSettings()]);
  if (!data) notFound();
  const { course, enrollment, lessons, completed } = data;

  if (!enrollment || !isEnrollmentAccessible(enrollment)) {
    return (
      <div className="container-page py-10">
        <EmptyState icon={Lock} title="Acesso não disponível" description="Você não possui matrícula ativa neste curso. Cursos pagos são liberados após a confirmação da contratação." action={<Button asChild><Link href={`/cursos/${course.slug}`}>Ver página do curso</Link></Button>} />
      </div>
    );
  }

  const next = lessons.find((l) => l.id === enrollment.last_accessed_lesson_id) ?? lessons.find((l) => !completed.has(l.id)) ?? lessons[0];

  return (
    <div className="container-page py-8 sm:py-10">
      <Link href="/aluno/cursos" className="text-sm text-brand-green-700 hover:underline">← Meus cursos</Link>
      <div className="mt-3 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold sm:text-3xl">{course.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">Matrícula em {formatDate(enrollment.enrolled_at)}{enrollment.expires_at ? ` · acesso até ${formatDate(enrollment.expires_at)}` : ""}</p>
          <div className="mt-6 space-y-4">
            {course.modules.map((m, mi) => (
              <section key={m.id} className="rounded-lg border bg-white" aria-labelledby={`mod-${m.id}`}>
                <header className="border-b px-5 py-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gold-600">Módulo {mi + 1}</p>
                  <h2 id={`mod-${m.id}`} className="font-semibold">{m.title}</h2>
                </header>
                {m.lessons.length ? (
                  <ul className="divide-y">
                    {m.lessons.map((l) => (
                      <li key={l.id}>
                        <Link href={`/aluno/cursos/${course.slug}/aulas/${l.id}`} className="flex items-center gap-3 px-5 py-3 text-sm hover:bg-muted/50">
                          {completed.has(l.id) ? <CheckCircle2 className="size-5 shrink-0 text-brand-green-700" aria-label="Concluída" /> : <Circle className="size-5 shrink-0 text-muted-foreground" aria-label="Não concluída" />}
                          <span className="flex-1">{l.title}</span>
                          {!l.is_required ? <span className="text-xs text-muted-foreground">opcional</span> : null}
                          {l.duration_minutes ? <span className="text-xs text-muted-foreground">{l.duration_minutes} min</span> : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-5 py-4 text-sm text-muted-foreground">Conteúdo deste módulo em preparação.</p>
                )}
              </section>
            ))}
            {!course.modules.length ? <EmptyState title="Conteúdo em preparação" description="As aulas deste curso serão disponibilizadas em breve." /> : null}
          </div>
        </div>
        <aside className="space-y-4">
          <div className="rounded-lg border bg-white p-5">
            <CourseProgress value={Number(enrollment.progress_percent)} />
            <p className="mt-2 text-xs text-muted-foreground">{enrollment.completed_lessons} de {enrollment.total_required_lessons} aulas obrigatórias concluídas</p>
            {next ? (
              <Button asChild className="mt-4 w-full"><Link href={`/aluno/cursos/${course.slug}/aulas/${next.id}`}><PlayCircle className="size-4" /> {completed.size ? "Continuar" : "Começar"}</Link></Button>
            ) : null}
          </div>
          {course.certificate_available ? (
            <div className="rounded-lg border bg-white p-5 text-sm">
              <h2 className="flex items-center gap-2 font-semibold"><Award className="size-4 text-brand-green-700" aria-hidden="true" /> Certificado</h2>
              <p className="mt-2 text-muted-foreground">
                {enrollment.status === "completed"
                  ? course.certificate_release_mode === "automatic"
                    ? "Curso concluído! Seu certificado está em Certificados."
                    : "Curso concluído! Solicite a liberação do seu certificado pelo WhatsApp."
                  : "Disponível após a conclusão das aulas obrigatórias."}
              </p>
              {enrollment.status === "completed" && course.certificate_release_mode === "manual" ? (
                <WhatsAppButton phone={settings.contact.whatsapp} message={whatsappMessages.certificate(course.title)} label="Solicitar certificado" size="sm" className="mt-3" />
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
