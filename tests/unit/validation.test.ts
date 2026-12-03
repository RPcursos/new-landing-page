import { describe, expect, it } from "vitest";
import { courseSchema, createStudentSchema, promotionSchema, settingsSchemas } from "@/lib/validation/admin";
import { signUpSchema } from "@/lib/validation/auth";

const baseCourse = {
  title: "Curso Teste",
  modality: "online",
  pricing_type: "free",
  price: "",
  self_enrollment_enabled: true,
  certificate_available: true,
  certificate_price: "49,99",
  certificate_release_mode: "manual",
  is_featured: false,
  objectives: "Objetivo 1\nObjetivo 2\n",
};

describe("validação de cursos", () => {
  it("converte preços e objetivos", () => {
    const r = courseSchema.parse(baseCourse);
    expect(r.certificate_price).toBe(4999);
    expect(r.objectives).toEqual(["Objetivo 1", "Objetivo 2"]);
  });
  it("aceita objetivos já convertidos (reenvio do cliente)", () => {
    expect(courseSchema.parse({ ...baseCourse, objectives: ["A"] }).objectives).toEqual(["A"]);
  });
  it("exige preço em curso pago e proíbe autoinscrição", () => {
    expect(courseSchema.safeParse({ ...baseCourse, pricing_type: "paid", self_enrollment_enabled: false }).success).toBe(false);
    expect(courseSchema.safeParse({ ...baseCourse, pricing_type: "paid", price: "199,90", self_enrollment_enabled: true }).success).toBe(false);
    expect(courseSchema.safeParse({ ...baseCourse, pricing_type: "paid", price: "199,90", self_enrollment_enabled: false }).success).toBe(true);
  });
  it("rejeita preço negativo", () => {
    expect(courseSchema.safeParse({ ...baseCourse, certificate_price: "-1" }).success).toBe(false);
  });
});

describe("validação de alunos e cadastro", () => {
  it("exige e-mail quando o convite é enviado por e-mail", () => {
    expect(createStudentSchema.safeParse({ mode: "invite", full_name: "Ana Souza", send_email: true }).success).toBe(false);
    expect(createStudentSchema.safeParse({ mode: "credentials", full_name: "Ana Souza" }).success).toBe(true);
  });
  it("valida o formato do usuário", () => {
    expect(createStudentSchema.safeParse({ mode: "credentials", full_name: "Ana Souza", username: "Ana Souza!" }).success).toBe(false);
  });
  it("cadastro público exige aceite de termos e senhas iguais", () => {
    const ok = { fullName: "Ana Souza", email: "ana@example.com", password: "senhaForte1", confirmPassword: "senhaForte1", acceptTerms: true, acceptPrivacy: true };
    expect(signUpSchema.safeParse(ok).success).toBe(true);
    expect(signUpSchema.safeParse({ ...ok, acceptTerms: false }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...ok, confirmPassword: "outra1234" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...ok, password: "curta1", confirmPassword: "curta1" }).success).toBe(false);
  });
});

describe("validação de promoções e configurações", () => {
  it("término deve ser posterior ao início", () => {
    const r = promotionSchema.safeParse({ title: "Combo", kind: "certificate_combo", starts_at: "2026-12-10T00:00:00Z", ends_at: "2026-12-01T00:00:00Z", is_active: true, is_featured: false, combo_quantity: 3, combo_price: "100,00" });
    expect(r.success).toBe(false);
  });
  it("combo exige quantidade e preço", () => {
    const r = promotionSchema.safeParse({ title: "Combo", kind: "certificate_combo", starts_at: "2026-12-01T00:00:00Z", is_active: true, is_featured: false });
    expect(r.success).toBe(false);
  });
  it("WhatsApp em formato internacional", () => {
    const base = { whatsapp_display: "", email: "", instagram_url: "", facebook_url: "", business_hours: "" };
    expect(settingsSchemas.contact.safeParse({ ...base, whatsapp: "5594981084394" }).success).toBe(true);
    expect(settingsSchemas.contact.safeParse({ ...base, whatsapp: "(94) 98108-4394" }).success).toBe(false);
  });
});
