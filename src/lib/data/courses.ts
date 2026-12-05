import "server-only";
import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import type { Database } from "@/types/database";

export const COURSE_CARD_SELECT = `
  id, title, slug, short_description, cover_image_url, workload_hours, workload_label, modality,
  pricing_type, price_cents, certificate_available, certificate_price_cents, self_enrollment_enabled, is_featured, published_at,
  category:categories(id, name, slug),
  promotion_courses(target_type, promotional_price_cents, promotion:promotions(id, title, is_active, starts_at, ends_at))
` as const;

export type CourseCardData = {
  id: string;
  title: string;
  slug: string;
  short_description: string | null;
  cover_image_url: string | null;
  workload_hours: number | null;
  workload_label: string | null;
  modality: Database["public"]["Enums"]["course_modality"];
  pricing_type: Database["public"]["Enums"]["pricing_type"];
  price_cents: number | null;
  certificate_available: boolean;
  certificate_price_cents: number | null;
  self_enrollment_enabled: boolean;
  is_featured: boolean;
  published_at: string | null;
  category: { id: string; name: string; slug: string } | null;
  promotion_courses: {
    target_type: "course" | "certificate";
    promotional_price_cents: number;
    promotion: { id: string; title: string; is_active: boolean; starts_at: string; ends_at: string | null } | null;
  }[];
};

export const PAGE_SIZE = 12;

export type CatalogFilters = {
  q?: string;
  categoria?: string;
  modalidade?: string;
  preco?: string;
  promocao?: string;
  ordem?: string;
  pagina?: string;
};

export const PRICE_RANGES = [
  { value: "gratuito", label: "Gratuito" },
  { value: "ate-100", label: "Até R$ 100" },
  { value: "100-500", label: "R$ 100 a R$ 500" },
  { value: "acima-500", label: "Acima de R$ 500" },
  { value: "sob-consulta", label: "Sob consulta" },
] as const;

export const SORT_OPTIONS = [
  { value: "relevancia", label: "Destaques primeiro" },
  { value: "recentes", label: "Publicados recentemente" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "nome", label: "Nome (A–Z)" },
] as const;

export const MODALITIES = [
  { value: "online", label: "Online" },
  { value: "presencial", label: "Presencial" },
  { value: "hibrido", label: "Híbrido" },
] as const;

export function modalityLabel(m: string | null | undefined) {
  return MODALITIES.find((x) => x.value === m)?.label ?? "Online";
}

/** Escapa curingas do ILIKE e caracteres especiais da sintaxe de filtros do PostgREST. */
export function sanitizeSearch(q: string): string {
  return q.replace(/[%_\\]/g, (c) => `\\${c}`).replace(/[(),.:*"']/g, " ").trim().slice(0, 80);
}

export const getCategories = cache(async () => {
  const { data } = await createPublicClient()
    .from("categories")
    .select("id, name, slug, description, image_url, position")
    .eq("is_active", true)
    .order("position")
    .order("name");
  return data ?? [];
});

export async function getCategoryCounts() {
  const { data } = await createPublicClient().from("courses").select("category_id").eq("status", "published");
  const counts = new Map<string, number>();
  for (const row of data ?? []) if (row.category_id) counts.set(row.category_id, (counts.get(row.category_id) ?? 0) + 1);
  return counts;
}

async function promotedCourseIds(): Promise<string[]> {
  // RLS retorna somente vínculos de promoções vigentes
  const { data } = await createPublicClient()
    .from("promotion_courses")
    .select("course_id, promotion:promotions(is_active, starts_at, ends_at)");
  const now = Date.now();
  return [
    ...new Set(
      (data ?? [])
        .filter((r) => {
          const p = r.promotion;
          return p && p.is_active && new Date(p.starts_at).getTime() <= now && (!p.ends_at || new Date(p.ends_at).getTime() > now);
        })
        .map((r) => r.course_id),
    ),
  ];
}

export async function listCourses(filters: CatalogFilters) {
  const supabase = createPublicClient();
  const page = Math.max(1, Number.parseInt(filters.pagina ?? "1", 10) || 1);
  let query = supabase.from("courses").select(COURSE_CARD_SELECT, { count: "exact" }).eq("status", "published");

  if (filters.q) {
    const q = sanitizeSearch(filters.q);
    if (q) query = query.or(`title.ilike.%${q}%,short_description.ilike.%${q}%`);
  }
  if (filters.categoria) {
    const categories = await getCategories();
    const cat = categories.find((c) => c.slug === filters.categoria);
    query = query.eq("category_id", cat?.id ?? "00000000-0000-0000-0000-000000000000");
  }
  if (filters.modalidade && MODALITIES.some((m) => m.value === filters.modalidade)) {
    query = query.eq("modality", filters.modalidade as "online" | "presencial" | "hibrido");
  }
  switch (filters.preco) {
    case "gratuito":
      query = query.eq("pricing_type", "free");
      break;
    case "ate-100":
      query = query.eq("pricing_type", "paid").lte("price_cents", 10000);
      break;
    case "100-500":
      query = query.eq("pricing_type", "paid").gt("price_cents", 10000).lte("price_cents", 50000);
      break;
    case "acima-500":
      query = query.eq("pricing_type", "paid").gt("price_cents", 50000);
      break;
    case "sob-consulta":
      query = query.eq("pricing_type", "on_request");
      break;
  }
  if (filters.promocao === "1") {
    const ids = await promotedCourseIds();
    query = query.in("id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);
  }
  switch (filters.ordem) {
    case "recentes":
      query = query.order("published_at", { ascending: false, nullsFirst: false });
      break;
    case "menor-preco":
      query = query.order("price_cents", { ascending: true, nullsFirst: false });
      break;
    case "maior-preco":
      query = query.order("price_cents", { ascending: false, nullsFirst: false });
      break;
    case "nome":
      query = query.order("title");
      break;
    default:
      query = query.order("is_featured", { ascending: false }).order("title");
  }
  const from = (page - 1) * PAGE_SIZE;
  const { data, count, error } = await query.order("id").range(from, from + PAGE_SIZE - 1);
  if (error) throw error;
  return {
    courses: (data ?? []) as unknown as CourseCardData[],
    total: count ?? 0,
    page,
    pageCount: Math.max(1, Math.ceil((count ?? 0) / PAGE_SIZE)),
  };
}

export async function getFeaturedCourses(limit = 6) {
  const supabase = createPublicClient();
  const { data } = await supabase
    .from("courses")
    .select(COURSE_CARD_SELECT)
    .eq("status", "published")
    .order("is_featured", { ascending: false })
    .order("published_at", { ascending: false, nullsFirst: false })
    .limit(limit);
  return (data ?? []) as unknown as CourseCardData[];
}

export async function getPromotedCourses(limit = 6) {
  const ids = await promotedCourseIds();
  if (!ids.length) return [];
  const { data } = await createPublicClient()
    .from("courses")
    .select(COURSE_CARD_SELECT)
    .eq("status", "published")
    .in("id", ids)
    .limit(limit);
  return (data ?? []) as unknown as CourseCardData[];
}

export const COURSE_DETAIL_SELECT = `
  *,
  category:categories(id, name, slug),
  modules:course_modules(id, title, description, position, lessons(id, title, content_type, duration_minutes, position, is_preview)),
  promotion_courses(target_type, promotional_price_cents, promotion:promotions(id, title, is_active, starts_at, ends_at)),
  faqs(id, question, answer, position, is_published)
` as const;

export type CourseDetail = Database["public"]["Tables"]["courses"]["Row"] & {
  category: { id: string; name: string; slug: string } | null;
  modules: {
    id: string;
    title: string;
    description: string | null;
    position: number;
    lessons: { id: string; title: string; content_type: string; duration_minutes: number | null; position: number; is_preview: boolean }[];
  }[];
  promotion_courses: CourseCardData["promotion_courses"];
  faqs: { id: string; question: string; answer: string; position: number; is_published: boolean }[];
};

export function sortCourseDetail(course: CourseDetail): CourseDetail {
  course.modules.sort((a, b) => a.position - b.position);
  for (const m of course.modules) m.lessons.sort((a, b) => a.position - b.position);
  course.faqs = course.faqs.filter((f) => f.is_published).sort((a, b) => a.position - b.position);
  return course;
}

export const getPublishedCourseBySlug = cache(async (slug: string) => {
  const { data } = await createPublicClient()
    .from("courses")
    .select(COURSE_DETAIL_SELECT)
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return data ? sortCourseDetail(data as unknown as CourseDetail) : null;
});

export async function getRelatedCourses(course: { id: string; category_id: string | null }, limit = 3) {
  let query = createPublicClient().from("courses").select(COURSE_CARD_SELECT).eq("status", "published").neq("id", course.id);
  if (course.category_id) query = query.eq("category_id", course.category_id);
  const { data } = await query.order("is_featured", { ascending: false }).limit(limit);
  return (data ?? []) as unknown as CourseCardData[];
}

export async function getCurrentPromotions() {
  const { data } = await createPublicClient()
    .from("promotions")
    .select("id, title, description, kind, starts_at, ends_at, is_featured, banner_image_url, combo_quantity, combo_price_cents, promotion_courses(target_type, promotional_price_cents, course:courses(id, title, slug, status))")
    .order("is_featured", { ascending: false })
    .order("starts_at", { ascending: false });
  const now = Date.now();
  // A RLS já filtra pela vigência; o filtro abaixo é uma segunda verificação.
  return (data ?? []).filter((p) => new Date(p.starts_at).getTime() <= now && (!p.ends_at || new Date(p.ends_at).getTime() > now));
}

export async function getPublishedFaqs() {
  const { data } = await createPublicClient()
    .from("faqs")
    .select("id, question, answer, position")
    .is("course_id", null)
    .eq("is_published", true)
    .order("position");
  return data ?? [];
}

export async function getPublishedTestimonials() {
  const { data } = await createPublicClient()
    .from("testimonials")
    .select("id, author_name, author_role, content, course:courses(title)")
    .eq("is_published", true)
    .order("position");
  return data ?? [];
}

export async function getCurrentLegalDocument(kind: "terms" | "privacy") {
  const { data } = await createPublicClient()
    .from("legal_documents")
    .select("id, version, title, content, published_at")
    .eq("kind", kind)
    .eq("is_current", true)
    .maybeSingle();
  return data;
}
