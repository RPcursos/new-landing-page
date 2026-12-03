import type { Metadata } from "next";
import { AdminPage, Panel } from "@/components/admin/admin-page";
import { CourseForm } from "@/components/admin/course-form";
import { requireAdmin } from "@/lib/auth/dal";
import { courseToFormDefaults } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Novo curso" };

export default async function NewCoursePage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: categories } = await supabase.from("categories").select("id, name").order("position");
  return (
    <AdminPage title="Novo curso" description="O curso é criado como rascunho. Depois adicione módulos e aulas e publique." breadcrumbs={[{ href: "/admin/cursos", label: "Cursos" }, { href: "/admin/cursos/novo", label: "Novo" }]}>
      <Panel className="max-w-4xl"><CourseForm id={null} defaults={courseToFormDefaults(null)} categories={categories ?? []} /></Panel>
    </AdminPage>
  );
}
