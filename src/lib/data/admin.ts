import "server-only";
import type { CourseInput } from "@/lib/validation/admin";
import type { Database } from "@/types/database";

type CourseRow = Database["public"]["Tables"]["courses"]["Row"];

const centsToInput = (c: number | null | undefined) => (c === null || c === undefined ? "" : (c / 100).toFixed(2).replace(".", ","));

export function courseToFormDefaults(c?: CourseRow | null): CourseInput {
  return {
    title: c?.title ?? "",
    slug: c?.slug ?? "",
    category_id: c?.category_id ?? "",
    short_description: c?.short_description ?? "",
    description: c?.description ?? "",
    cover_image_url: c?.cover_image_url ?? "",
    workload_hours: c?.workload_hours ?? "",
    workload_label: c?.workload_label ?? "",
    duration_label: c?.duration_label ?? "",
    level: c?.level ?? "",
    modality: c?.modality ?? "online",
    target_audience: c?.target_audience ?? "",
    prerequisites: c?.prerequisites ?? "",
    objectives: (c?.objectives ?? []).join("\n"),
    market_relevance: c?.market_relevance ?? "",
    commercial_conditions: c?.commercial_conditions ?? "",
    instructor_name: c?.instructor_name ?? "",
    instructor_bio: c?.instructor_bio ?? "",
    pricing_type: c?.pricing_type ?? "free",
    price: c?.pricing_type === "free" ? "" : centsToInput(c?.price_cents),
    self_enrollment_enabled: c?.self_enrollment_enabled ?? true,
    certificate_available: c?.certificate_available ?? true,
    certificate_price: centsToInput(c?.certificate_price_cents),
    certificate_release_mode: c?.certificate_release_mode ?? "manual",
    is_featured: c?.is_featured ?? false,
  };
}

export { centsToInput };
