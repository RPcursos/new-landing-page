import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { TestimonialManager } from "@/components/admin/content-managers";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Depoimentos" };

export default async function TestimonialsAdminPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: items }, { data: courses }] = await Promise.all([
    supabase.from("testimonials").select("id, author_name, author_role, content, course_id, is_published, position").order("position"),
    supabase.from("courses").select("id, title").order("title"),
  ]);
  return (
    <AdminPage title="Depoimentos" breadcrumbs={[{ href: "/admin/configuracoes", label: "Configurações" }, { href: "/admin/configuracoes/depoimentos", label: "Depoimentos" }]}>
      <TestimonialManager items={items ?? []} courses={courses ?? []} />
    </AdminPage>
  );
}
