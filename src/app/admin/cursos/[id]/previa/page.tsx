import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CourseView } from "@/components/course/course-view";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/dal";
import { COURSE_DETAIL_SELECT, sortCourseDetail, type CourseDetail } from "@/lib/data/courses";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Pré-visualização" };

export default async function CoursePreviewPage({ params }: PageProps<"/admin/cursos/[id]/previa">) {
  await requireAdmin();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data }, settings] = await Promise.all([supabase.from("courses").select(COURSE_DETAIL_SELECT).eq("id", id).maybeSingle(), getSiteSettings()]);
  if (!data) notFound();
  const course = sortCourseDetail(data as unknown as CourseDetail);
  return (
    <div>
      <div className="sticky top-0 z-40 flex flex-wrap items-center justify-between gap-2 border-b bg-gold-100 px-4 py-2 text-sm">
        <span><strong>Pré-visualização</strong> — é assim que o curso aparece no site{course.status !== "published" ? " (ainda não publicado)" : ""}.</span>
        <Button asChild size="sm" variant="outline"><Link href={`/admin/cursos/${id}`}>Voltar à edição</Link></Button>
      </div>
      <CourseView course={course} related={[]} settings={settings} preview />
    </div>
  );
}
