import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { FaqManager } from "@/components/admin/content-managers";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Perguntas frequentes" };

export default async function FaqAdminPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("faqs").select("id, question, answer, position, is_published, course_id, course:courses(title)").order("position");
  const faqs = (data ?? []).map(({ course, ...f }) => ({ ...f, course_title: course?.title ?? null }));
  return (
    <AdminPage title="Perguntas frequentes" description="Perguntas importadas do site antigo que precisam de revisão foram mantidas como “Em revisão”." breadcrumbs={[{ href: "/admin/configuracoes", label: "Configurações" }, { href: "/admin/configuracoes/faq", label: "FAQ" }]}>
      <FaqManager faqs={faqs} />
    </AdminPage>
  );
}
