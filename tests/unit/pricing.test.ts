import { describe, expect, it } from "vitest";
import { accessLabel, certificatePrice, coursePrice, discountPercent, isPromotionCurrent } from "@/lib/pricing";

const now = new Date("2026-12-03T12:00:00Z");
const promo = (over: Partial<{ is_active: boolean; starts_at: string; ends_at: string | null }> = {}) => ({
  id: "p1",
  title: "Promo",
  is_active: true,
  starts_at: "2026-12-01T00:00:00Z",
  ends_at: "2026-12-10T00:00:00Z",
  ...over,
});

describe("promoções", () => {
  it("considera somente promoções ativas e vigentes", () => {
    expect(isPromotionCurrent(promo(), now)).toBe(true);
    expect(isPromotionCurrent(promo({ is_active: false }), now)).toBe(false);
    expect(isPromotionCurrent(promo({ starts_at: "2026-12-05T00:00:00Z" }), now)).toBe(false);
    expect(isPromotionCurrent(promo({ ends_at: "2026-12-02T00:00:00Z" }), now)).toBe(false);
    expect(isPromotionCurrent(promo({ ends_at: null }), now)).toBe(true);
  });

  it("calcula o percentual de desconto", () => {
    expect(discountPercent(10000, 7500)).toBe(25);
    expect(discountPercent(10000, 10000)).toBeNull();
    expect(discountPercent(0, 0)).toBeNull();
  });

  it("aplica preço promocional de curso pago somente quando vigente", () => {
    const course = {
      pricing_type: "paid" as const,
      price_cents: 20000,
      certificate_available: true,
      certificate_price_cents: 4999,
      promotion_courses: [{ target_type: "course" as const, promotional_price_cents: 15000, promotion: promo() }],
    };
    expect(coursePrice(course, now)).toMatchObject({ original: 20000, current: 15000, discountPercent: 25 });
    const expired = { ...course, promotion_courses: [{ ...course.promotion_courses[0], promotion: promo({ ends_at: "2026-12-02T00:00:00Z" }) }] };
    expect(coursePrice(expired, now)).toMatchObject({ current: 20000, discountPercent: null });
  });

  it("calcula o preço do certificado e rótulos de acesso", () => {
    const free = { pricing_type: "free" as const, price_cents: 0, certificate_available: true, certificate_price_cents: 4999 };
    expect(certificatePrice(free, now)?.current).toBe(4999);
    expect(certificatePrice({ ...free, certificate_available: false, certificate_price_cents: null }, now)).toBeNull();
    expect(accessLabel(free)).toMatch(/grat/i);
  });
});
