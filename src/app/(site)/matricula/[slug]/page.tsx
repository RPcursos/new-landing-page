import { CheckCircle2, MessageCircle, QrCode, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { CourseCover } from "@/components/course/course-cover";
import { EnrollmentRequestForm } from "@/components/enrollment/request-form";
import { Button } from "@/components/ui/button";
import { getSessionUser } from "@/lib/auth/dal";
import { getPublishedCourseBySlug } from "@/lib/data/courses";
import { formatCents, formatWorkload } from "@/lib/format";
import { certificatePrice, coursePrice } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pedido de matrícula", robots: { index: false, follow: false } };

const STEPS = [
  { icon: UserPlus, title: "Faça o pedido", text: "Confirme seus dados e receba o código do pedido." },
  { icon: QrCode, title: "Pague via PIX", text: "A chave PIX e o valor aparecem logo em seguida." },
  { icon: MessageCircle, title: "Envie o comprovante", text: "Um botão abre o WhatsApp com a mensagem pronta." },
  { icon: CheckCircle2, title: "Acesso liberado", text: "Confirmado o pagamento, o curso aparece na sua área." },
];

export default async function EnrollmentRequestPage({ params }: PageProps<"/matricula/[slug]">) {
  const { slug } = await params;
  const course = await getPublishedCourseBySlug(slug);
  if (!course) notFound();
  if (course.self_enrollment_enabled) redirect(`/cursos/${course.slug}`);

  const here = `/matricula/${course.slug}`;
  const user = await getSessionUser();
  let phone: string | null = null;
  if (user) {
    if (user.status !== "active") redirect("/login?erro=conta-inativa");
    if (user.mustChangePassword || (!user.termsAccepted && !user.isAdmin)) redirect("/primeiro-acesso");
    const supabase = await createClient();
    const [{ data: enrollment }, { data: request }, { data: profile }] = await Promise.all([
      supabase.from("enrollments").select("id").eq("student_id", user.id).eq("course_id", course.id).maybeSingle(),
      supabase.from("enrollment_requests").select("code").eq("student_id", user.id).eq("course_id", course.id).eq("status", "pending").maybeSingle(),
      supabase.from("profiles").select("phone").eq("id", user.id).maybeSingle(),
    ]);
    if (enrollment) redirect(`/aluno/cursos/${course.slug}`);
    if (request) redirect(`/aluno/pedidos/${request.code}`);
    phone = profile?.phone ?? null;
  }

  const price = course.pricing_type === "paid" ? coursePrice(course).current : certificatePrice(course)?.current ?? null;
  const workload = formatWorkload(course.workload_hours, course.workload_label);

  return (
    <div className="container-page max-w-5xl py-10 sm:py-14">
      <p className="text-sm font-medium text-brand-green-700">Pedido de matrícula</p>
      <h1 className="mt-1 text-2xl font-bold sm:text-3xl">{course.title}</h1>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          <ol className="grid gap-3 sm:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-3 rounded-lg border bg-white p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-green-50 text-brand-green-700"><s.icon className="size-5" aria-hidden="true" /></span>
                <div>
                  <p className="font-semibold">{i + 1}. {s.title}</p>
                  <p className="text-sm text-muted-foreground">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>

          <section className="rounded-lg border bg-white p-6" aria-labelledby="seus-dados">
            {user ? (
              <>
                <h2 id="seus-dados" className="text-lg font-bold">Confirme seus dados</h2>
                <dl className="mt-3 grid gap-1 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-4">
                  <dt className="text-muted-foreground">Nome</dt><dd className="font-medium">{user.fullName}</dd>
                  {user.email ? <><dt className="text-muted-foreground">E-mail</dt><dd className="font-medium">{user.email}</dd></> : null}
                </dl>
                <div className="mt-5"><EnrollmentRequestForm courseId={course.id} slug={course.slug} phone={phone} /></div>
              </>
            ) : (
              <>
                <h2 id="seus-dados" className="text-lg font-bold">Crie sua conta para fazer o pedido</h2>
                <p className="mt-1 text-sm text-muted-foreground">Com a conta, você acompanha o pedido e, depois da confirmação do pagamento, entra na área do aluno com seu e-mail e senha.</p>
                <div className="mt-5 flex flex-col gap-3 sm:flex-row">
                  <Button asChild size="lg"><Link href={`/cadastro?next=${encodeURIComponent(here)}`}>Criar conta</Link></Button>
                  <Button asChild size="lg" variant="outline"><Link href={`/login?next=${encodeURIComponent(here)}`}>Já tenho conta</Link></Button>
                </div>
              </>
            )}
          </section>
        </div>

        <aside className="h-fit overflow-hidden rounded-lg border bg-white shadow-sm">
          <CourseCover title={course.title} imageUrl={course.cover_image_url} categoryName={course.category?.name} sizes="380px" />
          <div className="space-y-2 p-5 text-sm">
            <p className="font-semibold">{course.title}</p>
            {workload ? <p className="text-muted-foreground">Carga horária: {workload}</p> : null}
            {price != null ? (
              <p className="flex items-baseline justify-between border-t pt-3">
                <span className="text-muted-foreground">{course.pricing_type === "paid" ? "Valor do curso" : "Taxa do certificado"}</span>
                <span className="font-heading text-xl font-bold text-brand-green-800">{formatCents(price)}</span>
              </p>
            ) : null}
            {course.pricing_type === "free" ? <p className="text-xs text-muted-foreground">O curso é gratuito; a taxa é referente ao certificado.</p> : null}
          </div>
        </aside>
      </div>
    </div>
  );
}
