import { BookOpen } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CourseCover } from "@/components/course/course-cover";
import { EmptyState } from "@/components/shared/empty-state";
import { CourseProgress } from "@/components/student/progress-ring";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/dal";
import { enrollmentStatusLabel, getMyEnrollments, isEnrollmentAccessible } from "@/lib/data/student";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Meus cursos" };

export default async function MyCoursesPage() {
  const user = await requireStudent();
  const enrollments = await getMyEnrollments(user.id);
  return (
    <div className="container-page py-8 sm:py-10">
      <h1 className="text-2xl font-bold sm:text-3xl">Meus cursos</h1>
      <p className="mt-1 text-muted-foreground">Cursos em que você está matriculado.</p>
      {enrollments.length ? (
        <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {enrollments.map((e) => {
            const ok = isEnrollmentAccessible(e);
            const label = enrollmentStatusLabel(e);
            return (
              <li key={e.id} className="flex flex-col overflow-hidden rounded-lg border bg-white" data-testid="my-course">
                <CourseCover title={e.course?.title ?? ""} imageUrl={e.course?.cover_image_url ?? null} categoryName={e.course?.category?.name} />
                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="font-heading font-bold leading-snug">{e.course?.title}</h2>
                    <Badge variant={e.status === "completed" ? "default" : "secondary"} className="shrink-0">{label}</Badge>
                  </div>
                  <CourseProgress value={Number(e.progress_percent)} />
                  <dl className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                    <div><dt className="sr-only">Aulas concluídas</dt><dd>{e.completed_lessons} de {e.total_required_lessons} aulas</dd></div>
                    <div className="text-right"><dt className="sr-only">Matrícula</dt><dd>Matrícula em {formatDate(e.enrolled_at)}</dd></div>
                    {e.expires_at ? <div className="col-span-2"><dt className="inline">Acesso até: </dt><dd className="inline">{formatDate(e.expires_at)}</dd></div> : null}
                  </dl>
                  <div className="mt-auto pt-2">
                    {ok ? (
                      <Button asChild className="w-full"><Link href={`/aluno/cursos/${e.course?.slug}`}>{Number(e.progress_percent) > 0 ? "Continuar curso" : "Começar curso"}</Link></Button>
                    ) : (
                      <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">O acesso a este curso não está disponível. Fale com a equipe para mais informações.</p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState className="mt-8" icon={BookOpen} title="Nenhuma matrícula ainda" description="Escolha um curso no catálogo e fale com a equipe pelo WhatsApp para se matricular. O curso é liberado na sua conta após a confirmação." action={<Button asChild><Link href="/cursos">Ver catálogo</Link></Button>} />
      )}
    </div>
  );
}
