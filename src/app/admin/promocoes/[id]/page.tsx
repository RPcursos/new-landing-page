import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPage, Panel } from "@/components/admin/admin-page";
import { PromotionForm, type PromoDefaults } from "@/components/admin/promotion-form";
import { requireAdmin } from "@/lib/auth/dal";
import { centsToInput } from "@/lib/data/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Promoção" };

/** Converte ISO para o formato do input datetime-local no fuso de Brasília. */
function toLocalInput(iso: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  const parts = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).format(d);
  return parts.replace(" ", "T");
}

export default async function PromotionEditPage({ params }: PageProps<"/admin/promocoes/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const isNew = id === "novo";
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: courses }, promo] = await Promise.all([
    supabase.from("courses").select("id, title, price_cents, pricing_type, certificate_price_cents, certificate_available").neq("status", "archived").order("title"),
    isNew ? Promise.resolve({ data: null }) : supabase.from("promotions").select("*, promotion_courses(course_id, promotional_price_cents)").eq("id", id).maybeSingle(),
  ]);
  const p = promo.data;
  if (!isNew && !p) notFound();
  const defaults: PromoDefaults = {
    title: p?.title ?? "",
    description: p?.description ?? "",
    kind: p?.kind ?? "course_price",
    starts_at: toLocalInput(p?.starts_at ?? new Date().toISOString()),
    ends_at: toLocalInput(p?.ends_at ?? null),
    is_active: p?.is_active ?? true,
    is_featured: p?.is_featured ?? false,
    banner_image_url: p?.banner_image_url ?? "",
    combo_quantity: p?.combo_quantity?.toString() ?? "",
    combo_price: centsToInput(p?.combo_price_cents),
    items: (p?.promotion_courses ?? []).map((i) => ({ course_id: i.course_id, price: centsToInput(i.promotional_price_cents) })),
  };
  return (
    <AdminPage title={isNew ? "Nova promoção" : p!.title} breadcrumbs={[{ href: "/admin/promocoes", label: "Promoções" }, { href: `/admin/promocoes/${id}`, label: isNew ? "Nova" : "Editar" }]}>
      <Panel className="max-w-3xl"><PromotionForm id={isNew ? null : id} defaults={defaults} courses={courses ?? []} /></Panel>
    </AdminPage>
  );
}
