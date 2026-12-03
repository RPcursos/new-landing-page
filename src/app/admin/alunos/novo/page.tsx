import type { Metadata } from "next";
import { AdminPage, Panel } from "@/components/admin/admin-page";
import { StudentCreateForm } from "@/components/admin/student-create-form";
import { requireAdmin } from "@/lib/auth/dal";
import { siteUrl } from "@/lib/env";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Cadastrar aluno" };

export default async function NewStudentPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: courses }, settings] = await Promise.all([
    supabase.from("courses").select("id, title, status").neq("status", "archived").order("title"),
    getSiteSettings(),
  ]);
  return (
    <AdminPage title="Cadastrar aluno" breadcrumbs={[{ href: "/admin/alunos", label: "Alunos" }, { href: "/admin/alunos/novo", label: "Novo" }]}>
      <Panel className="max-w-3xl">
        <StudentCreateForm courses={courses ?? []} siteName={settings.company.name} loginUrl={`${siteUrl}/login`} />
      </Panel>
    </AdminPage>
  );
}
