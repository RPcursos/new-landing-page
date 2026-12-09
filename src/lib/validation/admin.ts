import { z } from "zod";
import { parseMoneyToCents } from "@/lib/format";
import { phoneSchema } from "./auth";

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Máximo de ${max} caracteres.`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const httpsUrl = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine((v) => v === null || /^https:\/\/[^\s]+$/i.test(v), "Use um endereço https:// válido.");

/** Aceita URL https ou caminho interno (/images/...). */
const imageUrl = z
  .string()
  .trim()
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))
  .refine(
    (v) => v === null || /^https:\/\/[^\s]+$/i.test(v) || /^\/[A-Za-z0-9/_.-]+$/.test(v) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[^\s]*$/.test(v),
    "Use https:// ou um caminho interno.",
  );

/** Valor monetário digitado ("49,99") → centavos. Vazio → null. */
export const money = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v, ctx) => {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return Math.round(v);
    const cents = parseMoneyToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido." });
      return z.NEVER;
    }
    return cents;
  });

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use letras minúsculas, números e hífens.")
  .max(80);

export const uuidSchema = z.uuid("Identificador inválido.");
export const reasonSchema = z.string().trim().min(5, "Descreva a justificativa (mínimo 5 caracteres).").max(1000);

// ---------------------------------------------------------------- Categorias
export const categorySchema = z.object({
  name: z.string().trim().min(2, "Informe o nome.").max(120),
  slug: slugSchema.optional().or(z.literal("")),
  description: optText(1000),
  image_url: imageUrl,
  position: z.coerce.number().int().min(0).max(10000).default(0),
  is_active: z.coerce.boolean().default(true),
});

// ---------------------------------------------------------------- Cursos
export const courseSchema = z
  .object({
    title: z.string().trim().min(2, "Informe o título.").max(200),
    slug: slugSchema.optional().or(z.literal("")),
    category_id: uuidSchema.nullable().optional().or(z.literal("").transform(() => null)),
    short_description: optText(400),
    description: optText(20000),
    cover_image_url: imageUrl,
    workload_hours: z.union([z.coerce.number().int().min(1).max(5000), z.literal("").transform(() => null), z.null()]).optional(),
    workload_label: optText(80),
    duration_label: optText(80),
    level: optText(80),
    modality: z.enum(["online", "presencial", "hibrido"]),
    target_audience: optText(2000),
    prerequisites: optText(2000),
    objectives: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .nullable()
      .transform((v) => (Array.isArray(v) ? v : (v ?? "").split("\n")).map((s) => s.trim().slice(0, 300)).filter(Boolean).slice(0, 30)),
    market_relevance: optText(4000),
    commercial_conditions: optText(4000),
    instructor_name: optText(120),
    instructor_bio: optText(2000),
    pricing_type: z.enum(["free", "paid", "on_request"]),
    price: money,
    self_enrollment_enabled: z.coerce.boolean(),
    certificate_available: z.coerce.boolean(),
    certificate_price: money,
    certificate_release_mode: z.enum(["manual", "automatic"]),
    is_featured: z.coerce.boolean(),
  })
  .superRefine((d, ctx) => {
    if (d.pricing_type === "paid" && !(d.price && d.price > 0)) ctx.addIssue({ code: "custom", path: ["price"], message: "Informe o preço do curso pago." });
    if (d.pricing_type !== "free" && d.self_enrollment_enabled)
      ctx.addIssue({ code: "custom", path: ["self_enrollment_enabled"], message: "A autoinscrição só é permitida em cursos gratuitos." });
    if (!d.certificate_available && d.certificate_price)
      ctx.addIssue({ code: "custom", path: ["certificate_price"], message: "Remova o preço ou habilite o certificado." });
  });
export type CourseInput = z.input<typeof courseSchema>;

export const moduleSchema = z.object({
  title: z.string().trim().min(1, "Informe o título.").max(200),
  description: optText(2000),
});

export const lessonSchema = z.object({
  module_id: uuidSchema,
  title: z.string().trim().min(1, "Informe o título.").max(200),
  description: optText(2000),
  content_type: z.enum(["video", "text", "pdf", "material", "external_link"]),
  duration_minutes: z.union([z.coerce.number().int().min(0).max(10000), z.literal("").transform(() => null), z.null()]).optional(),
  is_required: z.coerce.boolean(),
  is_preview: z.coerce.boolean(),
  body: optText(100000),
  video_url: httpsUrl,
  external_url: httpsUrl,
});

export const materialLinkSchema = z.object({
  title: z.string().trim().min(1, "Informe o título.").max(200),
  external_url: z.string().trim().regex(/^https:\/\/[^\s]+$/i, "Use um endereço https:// válido."),
});

// ---------------------------------------------------------------- Alunos
export const createStudentSchema = z
  .object({
    mode: z.enum(["invite", "credentials"]),
    full_name: z.string().trim().min(3, "Informe o nome completo.").max(120),
    email: z.union([z.email("E-mail inválido.").trim().toLowerCase(), z.literal("")]).optional(),
    phone: phoneSchema,
    username: z.union([z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,29}$/, "Use 3 a 30 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado."), z.literal("")]).optional(),
    send_email: z.coerce.boolean().default(false),
    course_ids: z.array(uuidSchema).max(50).default([]),
    commercial_confirmation: optText(500),
    expires_in_days: z.coerce.number().int().min(1).max(30).default(7),
  })
  .superRefine((d, ctx) => {
    if (d.send_email && !d.email) ctx.addIssue({ code: "custom", path: ["email"], message: "Informe o e-mail para enviar o convite." });
  });
export type CreateStudentInput = z.input<typeof createStudentSchema>;

export const updateStudentSchema = z.object({
  full_name: z.string().trim().min(2).max(120),
  phone: phoneSchema,
  username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,29}$/, "Nome de usuário inválido."),
});

export const noteSchema = z.object({ content: z.string().trim().min(1, "Escreva a anotação.").max(4000) });

// ---------------------------------------------------------------- Matrículas
export const enrollmentSchema = z.object({
  student_id: uuidSchema,
  course_id: uuidSchema,
  expires_at: z.union([z.iso.date(), z.literal("").transform(() => null), z.null()]).optional(),
  commercial_confirmation: optText(500),
});

export const enrollmentStatusSchema = z.object({
  id: uuidSchema,
  status: z.enum(["active", "suspended", "revoked", "expired", "completed"]),
  reason: reasonSchema,
});

// ---------------------------------------------------------------- Promoções
export const promotionSchema = z
  .object({
    title: z.string().trim().min(2, "Informe o título.").max(160),
    description: optText(2000),
    kind: z.enum(["course_price", "certificate_price", "certificate_combo"]),
    starts_at: z.string().min(1, "Informe o início."),
    ends_at: z.string().optional().nullable().transform((v) => (v ? v : null)),
    is_active: z.coerce.boolean(),
    is_featured: z.coerce.boolean(),
    banner_image_url: imageUrl,
    combo_quantity: z.union([z.coerce.number().int().min(2).max(50), z.literal("").transform(() => null), z.null()]).optional(),
    combo_price: money,
    items: z.array(z.object({ course_id: uuidSchema, price: money })).max(500).default([]),
  })
  .superRefine((d, ctx) => {
    const start = new Date(d.starts_at);
    if (Number.isNaN(start.getTime())) ctx.addIssue({ code: "custom", path: ["starts_at"], message: "Data inválida." });
    if (d.ends_at) {
      const end = new Date(d.ends_at);
      if (Number.isNaN(end.getTime()) || end <= start) ctx.addIssue({ code: "custom", path: ["ends_at"], message: "O término deve ser posterior ao início." });
    }
    if (d.kind === "certificate_combo") {
      if (!d.combo_quantity) ctx.addIssue({ code: "custom", path: ["combo_quantity"], message: "Informe a quantidade de certificados." });
      if (!d.combo_price) ctx.addIssue({ code: "custom", path: ["combo_price"], message: "Informe o preço do combo." });
    } else if (d.items.length === 0) {
      ctx.addIssue({ code: "custom", path: ["items"], message: "Selecione ao menos um curso com preço promocional." });
    }
    d.items.forEach((it, i) => {
      if (it.price === null) ctx.addIssue({ code: "custom", path: ["items", i, "price"], message: "Informe o preço promocional." });
    });
  });
export type PromotionInput = z.input<typeof promotionSchema>;

// ---------------------------------------------------------------- Conteúdo institucional
export const faqSchema = z.object({
  question: z.string().trim().min(3, "Informe a pergunta.").max(300),
  answer: z.string().trim().min(1, "Informe a resposta.").max(4000),
  position: z.coerce.number().int().min(0).max(10000).default(0),
  is_published: z.coerce.boolean(),
  course_id: uuidSchema.nullable().optional().or(z.literal("").transform(() => null)),
});

export const testimonialSchema = z.object({
  author_name: z.string().trim().min(2, "Informe o nome.").max(120),
  author_role: optText(120),
  content: z.string().trim().min(5, "Informe o depoimento.").max(1500),
  course_id: uuidSchema.nullable().optional().or(z.literal("").transform(() => null)),
  is_published: z.coerce.boolean(),
  position: z.coerce.number().int().min(0).max(10000).default(0),
  consent_confirmed: z.literal(true, { error: "Confirme que o depoimento é real e autorizado pelo autor." }),
});

export const legalDocumentSchema = z.object({
  kind: z.enum(["terms", "privacy"]),
  version: z.string().trim().min(1).max(40).regex(/^[A-Za-z0-9._-]+$/, "Use letras, números, ponto ou hífen."),
  title: z.string().trim().min(2).max(160),
  content: z.string().trim().min(20, "O documento está muito curto.").max(100000),
});

const benefit = z.object({ title: z.string().trim().min(1).max(80), text: z.string().trim().min(1).max(300) });

export const settingsSchemas = {
  company: z.object({
    name: z.string().trim().min(2).max(120),
    cnpj: optText(20),
    president_name: optText(120),
    address: optText(300),
    logo_url: imageUrl,
    favicon_url: imageUrl,
  }),
  contact: z.object({
    whatsapp: z.string().trim().regex(/^\d{12,13}$/, "Use o formato internacional só com números, ex.: 5594981084394."),
    whatsapp_display: optText(40),
    email: z.union([z.email("E-mail inválido."), z.literal(""), z.null()]).optional().transform((v) => (v ? v : null)),
    instagram_url: httpsUrl,
    facebook_url: httpsUrl,
    business_hours: optText(200),
  }),
  home: z.object({
    hero_eyebrow: optText(120),
    hero_title: z.string().trim().min(5).max(160),
    hero_subtitle: z.string().trim().min(5).max(400),
    hero_image_url: imageUrl,
    benefits: z.array(benefit).max(8),
    steps: z.array(benefit).max(8),
    about_title: z.string().trim().min(2).max(160),
    about_text: z.string().trim().max(6000),
    final_cta_title: z.string().trim().min(2).max(160),
    final_cta_text: z.string().trim().max(600),
  }),
  certificate: z.object({
    responsible_name: optText(120),
    responsible_role: optText(120),
    body_text: optText(300),
    info_text: optText(1000),
    legal_notice: optText(600),
  }),
  certificate_validation: z.object({ show_full_name: z.coerce.boolean() }),
  payment: z.object({ pix_key: optText(140), pix_holder: optText(120), instructions: optText(600) }),
  seo: z.object({ title: z.string().trim().min(2).max(70), description: z.string().trim().min(10).max(200), og_image_url: imageUrl }),
  footer: z.object({ text: optText(300) }),
} as const;
export type SettingsKey = keyof typeof settingsSchemas;
