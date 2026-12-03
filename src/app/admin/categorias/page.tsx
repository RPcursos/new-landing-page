import type { Metadata } from "next";
import { AdminPage } from "@/components/admin/admin-page";
import { CategoryManager } from "@/components/admin/category-manager";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Categorias" };

export default async function CategoriesPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, name, slug, description, image_url, position, is_active, courses(count)").order("position");
  const categories = (data ?? []).map(({ courses, ...c }) => ({ ...c, courses: courses?.[0]?.count ?? 0 }));
  return (
    <AdminPage title="Categorias" breadcrumbs={[{ href: "/admin/categorias", label: "Categorias" }]}>
      <CategoryManager categories={categories} />
    </AdminPage>
  );
}
