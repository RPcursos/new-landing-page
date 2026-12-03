import { CheckCircle2, Circle, ExternalLink, FileText, Lock, Paperclip } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { EmptyState } from "@/components/shared/empty-state";
import { Markdown } from "@/components/shared/markdown";
import { CourseProgress } from "@/components/student/progress-ring";
import { LessonActions, LessonTouch } from "@/components/student/lesson-actions";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/dal";
import { getLearningCourse, isEnrollmentAccessible } from "@/lib/data/student";
import { createClient } from "@/lib/supabase/server";
import { cn } from "@/lib/utils";
import { toEmbedUrl } from "@/lib/video";

export const metadata: Metadata = { title: "Aula" };

export default async function LessonPage({ params }: PageProps<"/aluno/cursos/[slug]/aulas/[lessonId]">) {
  const user = await requireStudent();
  const { slug, lessonId } = await params;
  const data = await getLearningCourse(user.id, slug);
  if (!data) notFound();
  const { course, enrollment, lessons, completed } = data;
  const index = lessons.findIndex((l) => l.id === lessonId);
  if (index < 0) notFound();
  const lesson = lessons[index];

  if (!user.isAdmin && (!enrollment || !isEnrollmentAccessible(enrollment))) {
    return (
      <div className="container-page py-10">
        <EmptyState icon={Lock} title="Acesso não disponível" description="Você não possui matrícula ativa neste curso." action={<Button asChild><Link href={`/cursos/${course.slug}`}>Ver página do curso</Link></Button>} />
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: content }, { data: materials }] = await Promise.all([
    supabase.from("lesson_contents").select("body, video_url, external_url").eq("lesson_id", lesson.id).maybeSingle(),
    supabase.from("lesson_materials").select("id, title, storage_path, external_url").eq("lesson_id", lesson.id).order("created_at"),
  ]);
  // URLs assinadas de curta duração para materiais privados (RLS do storage valida a matrícula)
  const materialLinks = await Promise.all(
    (materials ?? []).map(async (m) => {
      if (m.external_url) return { ...m, href: m.external_url };
      const { data: signed } = await supabase.storage.from("lesson-materials").createSignedUrl(m.storage_path!, 60 * 30);
      return { ...m, href: signed?.signedUrl ?? null };
    }),
  );
  const embed = toEmbedUrl(content?.video_url);
  const prev = lessons[index - 1];
  const next = lessons[index + 1];
  const base = `/aluno/cursos/${course.slug}/aulas`;

  return (
    <div className="lg:grid lg:grid-cols-[320px_1fr]">
      <LessonTouch lessonId={lesson.id} />
      <aside className="border-b bg-white lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto lg:border-r lg:border-b-0" aria-label="Conteúdo do curso">
        <div className="border-b p-5">
          <Link href={`/aluno/cursos/${course.slug}`} className="text-sm font-semibold hover:underline">{course.title}</Link>
          {enrollment ? <CourseProgress value={Number(enrollment.progress_percent)} className="mt-3" /> : null}
        </div>
        <details open>
          <summary className="cursor-pointer px-5 py-3 text-sm font-medium lg:hidden">Módulos e aulas</summary>
          <nav>
            {course.modules.map((m, mi) => (
              <div key={m.id}>
                <p className="bg-muted/60 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Módulo {mi + 1} · {m.title}</p>
                <ul>
                  {m.lessons.map((l) => (
                    <li key={l.id}>
                      <Link
                        href={`${base}/${l.id}`}
                        aria-current={l.id === lesson.id ? "page" : undefined}
                        className={cn("flex items-center gap-2.5 px-5 py-2.5 text-sm hover:bg-muted/50", l.id === lesson.id && "bg-brand-green-50 font-semibold text-brand-green-800")}
                      >
                        {completed.has(l.id) ? <CheckCircle2 className="size-4 shrink-0 text-brand-green-700" aria-label="Concluída" /> : <Circle className="size-4 shrink-0 text-muted-foreground" aria-label="Não concluída" />}
                        <span className="line-clamp-2">{l.title}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </details>
      </aside>

      <article className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8">
        <p className="text-sm text-muted-foreground">{lesson.moduleTitle}</p>
        <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{lesson.title}</h1>
        {lesson.description ? <p className="mt-3 text-muted-foreground">{lesson.description}</p> : null}

        <div className="mt-6 space-y-6">
          {embed ? (
            <div className="aspect-video overflow-hidden rounded-lg bg-black">
              <iframe
                src={embed}
                title={`Vídeo: ${lesson.title}`}
                className="h-full w-full"
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                sandbox="allow-scripts allow-same-origin allow-presentation allow-popups"
                loading="lazy"
              />
            </div>
          ) : content?.video_url ? (
            <Button asChild variant="outline"><a href={content.video_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" /> Assistir ao vídeo</a></Button>
          ) : null}

          {content?.body ? <Markdown content={content.body} /> : null}

          {content?.external_url ? (
            <Button asChild variant="outline"><a href={content.external_url} target="_blank" rel="noopener noreferrer"><ExternalLink className="size-4" /> Abrir conteúdo externo</a></Button>
          ) : null}

          {materialLinks.length ? (
            <section aria-labelledby="materiais" className="rounded-lg border bg-white p-5">
              <h2 id="materiais" className="flex items-center gap-2 font-semibold"><Paperclip className="size-4" aria-hidden="true" /> Materiais complementares</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {materialLinks.map((m) => (
                  <li key={m.id}>
                    {m.href ? (
                      <a href={m.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 font-medium text-brand-green-700 hover:underline">
                        <FileText className="size-4" aria-hidden="true" /> {m.title}
                      </a>
                    ) : (
                      <span className="text-muted-foreground">{m.title} (indisponível)</span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {!content?.body && !content?.video_url && !content?.external_url && !materialLinks.length ? (
            <EmptyState title="Conteúdo em preparação" description="O conteúdo desta aula será disponibilizado em breve." />
          ) : null}
        </div>

        <div className="mt-10">
          {enrollment ? (
            <LessonActions
              lessonId={lesson.id}
              initiallyCompleted={completed.has(lesson.id)}
              prevHref={prev ? `${base}/${prev.id}` : null}
              nextHref={next ? `${base}/${next.id}` : null}
            />
          ) : (
            <p className="text-sm text-muted-foreground">Visualização administrativa — o progresso não é registrado.</p>
          )}
          <p className="mt-4 text-xs text-muted-foreground">Marcar a aula como concluída registra seu progresso; não substitui o estudo do conteúdo.</p>
        </div>
      </article>
    </div>
  );
}
