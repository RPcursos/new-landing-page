/**
 * Regras de preço exibidas ao público. Valores em centavos.
 * Promoções só são consideradas quando ativas e dentro da vigência.
 */
export type PricingType = "free" | "paid" | "on_request";

export type PromotionLink = {
  target_type: "course" | "certificate";
  promotional_price_cents: number;
  promotion: { id: string; title: string; is_active: boolean; starts_at: string; ends_at: string | null } | null;
};

export type CoursePricingInput = {
  pricing_type: PricingType;
  price_cents: number | null;
  certificate_available: boolean;
  certificate_price_cents: number | null;
  /** false = curso gratuito com matrícula pelo WhatsApp (taxa do certificado paga antes) */
  self_enrollment_enabled?: boolean;
  promotion_courses?: PromotionLink[] | null;
};

export type PriceView = {
  original: number | null;
  current: number | null;
  discountPercent: number | null;
  promotionTitle: string | null;
  promotionEndsAt: string | null;
};

export function isPromotionCurrent(
  p: { is_active: boolean; starts_at: string; ends_at: string | null } | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!p || !p.is_active) return false;
  if (new Date(p.starts_at) > now) return false;
  if (p.ends_at && new Date(p.ends_at) <= now) return false;
  return true;
}

export function discountPercent(original: number, current: number): number | null {
  if (original <= 0 || current >= original) return null;
  return Math.round(((original - current) / original) * 100);
}

function bestPromo(links: PromotionLink[] | null | undefined, target: "course" | "certificate", now: Date) {
  return (links ?? [])
    .filter((l) => l.target_type === target && isPromotionCurrent(l.promotion, now))
    .sort((a, b) => a.promotional_price_cents - b.promotional_price_cents)[0];
}

export function coursePrice(course: CoursePricingInput, now: Date = new Date()): PriceView {
  if (course.pricing_type !== "paid" || course.price_cents == null) {
    return { original: null, current: course.pricing_type === "free" ? 0 : null, discountPercent: null, promotionTitle: null, promotionEndsAt: null };
  }
  const promo = bestPromo(course.promotion_courses, "course", now);
  const current = promo && promo.promotional_price_cents < course.price_cents ? promo.promotional_price_cents : course.price_cents;
  return {
    original: course.price_cents,
    current,
    discountPercent: discountPercent(course.price_cents, current),
    promotionTitle: promo && current < course.price_cents ? promo.promotion?.title ?? null : null,
    promotionEndsAt: promo && current < course.price_cents ? promo.promotion?.ends_at ?? null : null,
  };
}

export function certificatePrice(course: CoursePricingInput, now: Date = new Date()): PriceView | null {
  if (!course.certificate_available || course.certificate_price_cents == null) return null;
  const promo = bestPromo(course.promotion_courses, "certificate", now);
  const original = course.certificate_price_cents;
  const current = promo && promo.promotional_price_cents < original ? promo.promotional_price_cents : original;
  return {
    original,
    current,
    discountPercent: discountPercent(original, current),
    promotionTitle: promo && current < original ? promo.promotion?.title ?? null : null,
    promotionEndsAt: promo && current < original ? promo.promotion?.ends_at ?? null : null,
  };
}

export function hasActivePromotion(course: CoursePricingInput, now: Date = new Date()): boolean {
  return (coursePrice(course, now).discountPercent ?? 0) > 0 || (certificatePrice(course, now)?.discountPercent ?? 0) > 0;
}

/** Rótulo honesto: um curso "gratuito" com certificado pago é descrito como tal. */
export function accessLabel(course: CoursePricingInput): string {
  if (course.pricing_type === "free") {
    return course.certificate_available && (course.certificate_price_cents ?? 0) > 0
      ? "Curso gratuito · certificado opcional pago"
      : "Gratuito";
  }
  if (course.pricing_type === "on_request") return "Valor sob consulta";
  return "Curso pago";
}
