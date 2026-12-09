import { ArrowRight, Award, BookOpen, CheckCircle2, Clock, PlayCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { CourseCover } from "@/components/course/course-cover";
import { EmptyState } from "@/components/shared/empty-state";
import { FormAlert } from "@/components/shared/form-field";
import { CourseProgress } from "@/components/student/progress-ring";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/dal";
import { getMyCertificates, getMyEnrollments, getRecentActivity, isEnrollmentAccessible } from "@/lib/data/student";
import { formatCents, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Painel" };

export default async function StudentDashboard({ searchParams }: PageProps<"/aluno">) {
  const user = await requireStudent();
  const sp = await searchParams;
  const supabase = await createClient();
  const [enrollments, certificates, activity, { data: orders }] = await Promise.all([
    getMyEnrollments(user.id),
    getMyCertificates(user.id),
    getRecentActivity(user.id),
    supabase.from("enrollment_requests").select("code, amount_cents, created_at, course:courses(title)").eq("student_id", user.id).eq("status", "pending").order("created_at", { ascending: false }),
  ]);
  const accessible = enrollments.filter(isEnrollmentAccessible);
  const inProgress = accessible.filter((e) => e.status === "active");
  const completed = enrollments.filter((e) => e.status === "completed");
  const issued = certificates.filter((c) => c.status === "issued");
  const overall = accessible.length ? Math.round(accessible.reduce((a, e) => a + Number(e.progress_percent), 0) / accessible.length) : 0;
  const resume = inProgress[0] ?? accessible[0];
  const resumeHref = resume?.course ? `/aluno/cursos/${resume.course.slug}${resume.last_accessed_lesson_id ? `/aulas/${resume.last_accessed_lesson_id}` : ""}` : null;

  const stats = [
    { label: "Cursos matriculados", value: enrollments.length, icon: BookOpen },
    { label: "Em andamento", value: inProgress.length, icon: Clock },
    { label: "Concluídos", value: completed.length, icon: CheckCircle2 },
    { label: "Certificados disponíveis", value: issued.length, icon: Award },
  ];

  return (
    <div className="container-page py-8 sm:py-10">
      {sp.erro === "sem-permissao" ? <div className="mb-6"><FormAlert>Você não tem permissão para acessar a área administrativa.</FormAlert></div> : null}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-medium text-brand-green-700">Área do aluno</p>
          <h1 className="text-2xl font-bold sm:text-3xl">Olá, {user.fullName.split(" ")[0]}!</h1>
          <p className="mt-1 text-muted-foreground">Acompanhe seus cursos e continue de onde parou.</p>
        </div>
        {resumeHref ? (
          <Button asChild size="lg"><Link href={resumeHref}><PlayCircle className="size-5" /> Continuar estudando</Link></Button>
        ) : null}
      </div>

      {orders?.length ? (
        <section className="mt-8 rounded-lg border border-gold-500/40 bg-gold-100/60 p-5" aria-labelledby="pedidos" data-testid="pending-orders">
          <h2 id="pedidos" className="inline-flex items-center gap-2 font-bold"><Clock className="size-4" aria-hidden="true" /> Pedidos aguardando pagamento</h2>
          <ul className="mt-3 space-y-2">
            {orders.map((o) => (
              <li key={o.code} className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-white p-3 text-sm">
                <span><span className="font-mono font-semibold">{o.code}</span> · {(o.course as unknown as { title: string } | null)?.title}{o.amount_cents != null ? ` · ${formatCents(o.amount_cents)}` : ""}</span>
                <Button asChild size="sm"><Link href={`/aluno/pedidos/${o.code}`}>Ver pagamento e enviar comprovante</Link></Button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <li key={s.label} className="rounded-lg border bg-white p-5">
            <s.icon className="size-5 text-brand-green-700" aria-hidden="true" />
            <p className="mt-3 font-heading text-3xl font-bold tabular-nums">{s.value}</p>
            <p className="text-sm text-muted-foreground">{s.label}</p>
          </li>
        ))}
      </ul>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <section className="rounded-lg border bg-white p-6" aria-labelledby="meus-cursos">
          <div className="flex items-center justify-between">
            <h2 id="meus-cursos" className="text-lg font-bold">Seus cursos</h2>
            <Link href="/aluno/cursos" className="text-sm font-medium text-brand-green-700 hover:underline">Ver todos</Link>
          </div>
          {accessible.length ? (
            <>
              <CourseProgress value={overall} label="Progresso geral" className="mt-4" />
              <ul className="mt-5 divide-y">
                {accessible.slice(0, 4).map((e) => (
                  <li key={e.id} className="flex items-center gap-4 py-4">
                    <CourseCover title={e.course?.title ?? ""} imageUrl={e.course?.cover_image_url ?? null} categoryName={e.course?.category?.name} className="hidden w-28 shrink-0 rounded-md sm:flex [&_p]:text-xs" sizes="112px" />
                    <div className="min-w-0 flex-1">
                      <Link href={`/aluno/cursos/${e.course?.slug}`} className="font-semibold hover:underline">{e.course?.title}</Link>
                      <CourseProgress value={Number(e.progress_percent)} className="mt-2" />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <EmptyState className="mt-4" icon={BookOpen} title="Você ainda não está matriculado em cursos" description="Escolha um curso no catálogo e clique em “Quero me matricular”. Após a confirmação do pagamento, ele aparece aqui." action={<Button asChild><Link href="/cursos">Explorar cursos <ArrowRight className="size-4" /></Link></Button>} />
          )}
        </section>

        <section className="rounded-lg border bg-white p-6" aria-labelledby="atividades">
          <h2 id="atividades" className="text-lg font-bold">Últimas atividades</h2>
          {activity.length ? (
            <ul className="mt-4 space-y-4">
              {activity.map((a) => (
                <li key={a.id} className="flex gap-3 text-sm">
                  {a.completed ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand-green-700" aria-hidden="true" /> : <PlayCircle className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                  <div className="min-w-0">
                    <Link href={`/aluno/cursos/${a.enrollment?.course?.slug}/aulas/${a.lesson?.id}`} className="font-medium hover:underline">{a.lesson?.title}</Link>
                    <p className="text-xs text-muted-foreground">{a.enrollment?.course?.title} · {formatDateTime(a.last_accessed_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 text-sm text-muted-foreground">Suas aulas acessadas aparecerão aqui.</p>
          )}
        </section>
      </div>
    </div>
  );
}
