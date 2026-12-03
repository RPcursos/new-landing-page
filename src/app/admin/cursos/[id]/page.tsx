import { Eye, ExternalLink } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminPage, COURSE_STATUS, Panel, StatusBadge } from "@/components/admin/admin-page";
import { CourseForm } from "@/components/admin/course-form";
import { CourseStatusActions, CoverUpload } from "@/components/admin/course-status-actions";
import { CurriculumEditor, type EditorModule } from "@/components/admin/curriculum-editor";
import { CourseCover } from "@/components/course/course-cover";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { requireAdmin } from "@/lib/auth/dal";
import { courseToFormDefaults } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Editar curso" };

export default async function EditCoursePage({ params, searchParams }: PageProps<"/admin/cursos/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: course }, { data: categories }, { data: modules }, { count: enrollments }] = await Promise.all([
    supabase.from("courses").select("*, category:categories(name)").eq("id", id).maybeSingle(),
    supabase.from("categories").select("id, name").order("position"),
    supabase
      .from("course_modules")
      .select("id, title, description, position, lessons(id, title, description, content_type, duration_minutes, position, is_required, is_preview, lesson_contents(body, video_url, external_url), lesson_materials(id, title, storage_path, external_url))")
      .eq("course_id", id)
      .order("position"),
    supabase.from("enrollments").select("id", { count: "exact", head: true }).eq("course_id", id),
  ]);
  if (!course) notFound();

  const editorModules: EditorModule[] = (modules ?? []).map((m) => ({
    id: m.id,
    title: m.title,
    description: m.description,
    lessons: [...m.lessons].sort((a, b) => a.position - b.position).map((l) => ({
      id: l.id,
      title: l.title,
      description: l.description,
      content_type: l.content_type,
      duration_minutes: l.duration_minutes,
      is_required: l.is_required,
      is_preview: l.is_preview,
      body: l.lesson_contents?.body ?? null,
      video_url: l.lesson_contents?.video_url ?? null,
      external_url: l.lesson_contents?.external_url ?? null,
      materials: l.lesson_materials,
    })),
  }));
  const lessonCount = editorModules.reduce((s, m) => s + m.lessons.length, 0);
  const st = COURSE_STATUS[course.status];

  return (
    <AdminPage
      title={course.title}
      description={<span className="flex flex-wrap items-center gap-2"><StatusBadge tone={st.tone}>{st.label}</StatusBadge><span className="text-sm">{enrollments ?? 0} matrícula(s)</span></span>}
      breadcrumbs={[{ href: "/admin/cursos", label: "Cursos" }, { href: `/admin/cursos/${id}`, label: course.title }]}
      actions={
        <>
          <Button asChild variant="outline" size="sm"><Link href={`/admin/cursos/${id}/previa`}><Eye className="size-4" /> Pré-visualizar</Link></Button>
          {course.status === "published" ? <Button asChild variant="outline" size="sm"><Link href={`/cursos/${course.slug}`} target="_blank"><ExternalLink className="size-4" /> Ver no site</Link></Button> : null}
        </>
      }
    >
      <div className="mb-6 flex flex-col gap-4 rounded-lg border bg-white p-4 sm:flex-row sm:items-center">
        <div className="relative aspect-video w-full overflow-hidden rounded-md sm:w-56">
          <CourseCover title={course.title} imageUrl={course.cover_image_url} categoryName={course.category?.name ?? null} sizes="224px" />
        </div>
        <div className="flex flex-1 flex-col gap-3">
          <CourseStatusActions id={id} status={course.status} lessonCount={lessonCount} />
          <CoverUpload id={id} />
        </div>
      </div>
      <Tabs defaultValue={sp.aba === "conteudo" ? "conteudo" : "dados"}>
        <TabsList>
          <TabsTrigger value="dados">Dados do curso</TabsTrigger>
          <TabsTrigger value="conteudo">Módulos e aulas ({lessonCount})</TabsTrigger>
        </TabsList>
        <TabsContent value="dados" className="mt-4">
          <Panel><CourseForm id={id} defaults={courseToFormDefaults(course)} categories={categories ?? []} /></Panel>
        </TabsContent>
        <TabsContent value="conteudo" className="mt-4">
          <Panel
            title="Conteúdo programático"
            description="O progresso considera somente as aulas obrigatórias. Alterações refletem imediatamente para os alunos matriculados."
          >
            <CurriculumEditor courseId={id} modules={editorModules} />
          </Panel>
        </TabsContent>
      </Tabs>
    </AdminPage>
  );
}
