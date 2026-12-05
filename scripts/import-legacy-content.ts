/**
 * Importa data/legacy/*.json para o Supabase de forma idempotente.
 *
 *   pnpm legacy:import            → somente validação (dry-run), nada é gravado
 *   pnpm legacy:import --apply    → valida e grava
 *   pnpm legacy:import --apply --overwrite → também atualiza cursos já importados
 *
 * Regras:
 *  - Cursos são identificados por legacy_id (id do site antigo): reexecuções não duplicam.
 *  - Sem --overwrite, cursos existentes NÃO são alterados (protege edições feitas no painel).
 *  - Módulos só são criados para cursos que ainda não têm módulos.
 *  - A grade curricular vira módulos; NENHUMA aula é criada (conteúdo pendente do cliente).
 *  - Imagens dos cursos do site antigo são copiadas para o Storage (autorizado pelo cliente em 05/12/2026).
 *  - Modelo comercial (cliente, 05/12/2026): curso gratuito, taxa do certificado única
 *    (CERTIFICATE_PRICE_CENTS), matrícula pelo WhatsApp e liberação pelo painel.
 *  - Combo de certificados: 2 por R$ 100,00 (confirmado pelo cliente em 05/12/2026).
 *  - Depoimentos, estatísticas e contadores do site antigo NÃO são importados.
 *
 * Requer NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY (.env.local).
 */
import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { Database } from "../src/types/database";

config({ path: ".env.local" });
config();

const DATA = join(process.cwd(), "data", "legacy");
const args = new Set(process.argv.slice(2));
const APPLY = args.has("--apply");
const OVERWRITE = args.has("--overwrite");

const legacyCourseSchema = z.object({
  legacy_id: z.string().min(8),
  source_url: z.url(),
  title: z.string().trim().min(2).max(200),
  category: z.string().min(2).nullable(),
  short_description: z.string().max(400).nullable(),
  catalog_workload_label: z.string().nullable(),
  detail_workload_label: z.string().nullable(),
  workload_hours: z.number().int().positive().max(5000).nullable(),
  duration_label: z.string().nullable(),
  modality_label: z.string().nullable(),
  level: z.string().nullable(),
  objectives: z.array(z.string().min(1)),
  modules: z.array(z.string().min(1).max(200)),
  syllabus_summary: z.string().nullable(),
  market_relevance: z.string().nullable(),
  course_price_label: z.string().nullable(),
  certificate_price_cents: z.number().int().nonnegative().nullable(),
  detail_certificate_price_label: z.string().nullable(),
  image_source_url: z.string().nullable(),
  extraction_warnings: z.array(z.string()),
});

const coursesFileSchema = z.object({ declared_count: z.number().nullable(), courses: z.array(legacyCourseSchema) });
const categoriesFileSchema = z.object({ categories: z.array(z.object({ name: z.string(), course_count: z.number() })) });
const siteContentSchema = z.object({
  about_text: z.string().nullable(),
  faq: z.array(z.object({ question: z.string().min(3), answer: z.string().min(1) })),
});
const promotionsSchema = z.object({
  items: z.array(
    z.object({
      kind: z.literal("certificate_combo"),
      title: z.string(),
      description: z.string(),
      combo_quantity: z.number().int().min(2),
      combo_price_cents: z.number().int().positive(),
    }),
  ),
});

export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Taxa do certificado definida pelo cliente (05/12/2026), igual para todos os cursos. */
const CERTIFICATE_PRICE_CENTS = 5999;

/** Confere a assinatura binária da imagem (não confia na extensão nem no content-type). */
function imageType(bytes: Uint8Array): { ext: string; mime: string } | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { ext: "png", mime: "image/png" };
  if (String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" && String.fromCharCode(...bytes.slice(8, 12)) === "WEBP") return { ext: "webp", mime: "image/webp" };
  return null;
}

/** Categoria → imagem licenciada local. */
const CATEGORY_IMAGES: Record<string, string> = {
  "setor-administrativo-e-de-saude": "/images/categoria-administrativo-saude.jpg",
  "setor-operacional-e-de-comercio": "/images/categoria-operacional-comercio.jpg",
};

/**
 * FAQs do site antigo que descrevem regras do sistema anterior (prova com 70%,
 * acesso imediato por e-mail, formulário de contato) ficam como rascunho para
 * revisão do cliente.
 */
const FAQ_NEEDS_REVIEW = [/teste/i, /em instantes/i, /formulário de contato/i, /reconhecido em todo o brasil/i];

function read<T>(file: string, schema: z.ZodType<T>): T {
  const raw = JSON.parse(readFileSync(join(DATA, file), "utf8"));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    console.error(`✗ ${file} inválido:\n${z.prettifyError(parsed.error)}`);
    process.exit(1);
  }
  return parsed.data;
}

async function main() {
  // ---------------------------------------------------------------- validação
  const coursesFile = read("courses.json", coursesFileSchema);
  const { categories } = read("categories.json", categoriesFileSchema);
  const site = read("site-content.json", siteContentSchema);
  const promos = read("promotions.json", promotionsSchema);

  const problems: string[] = [];
  const ids = new Set<string>();
  const slugs = new Map<string, string>();
  for (const c of coursesFile.courses) {
    if (ids.has(c.legacy_id)) problems.push(`legacy_id duplicado: ${c.legacy_id}`);
    ids.add(c.legacy_id);
    const s = slugify(c.title);
    if (slugs.has(s)) problems.push(`slug duplicado "${s}" (${slugs.get(s)} / ${c.title})`);
    slugs.set(s, c.title);
    if (!c.category) problems.push(`sem categoria: ${c.title}`);
    if (c.course_price_label && !/gratuito/i.test(c.course_price_label)) problems.push(`preço de curso não reconhecido: ${c.title} (${c.course_price_label})`);
  }
  if (coursesFile.declared_count != null && coursesFile.declared_count !== coursesFile.courses.length) {
    problems.push(`catálogo declara ${coursesFile.declared_count} cursos, extraídos ${coursesFile.courses.length}`);
  }
  for (const cat of categories) {
    const n = coursesFile.courses.filter((c) => c.category === cat.name).length;
    if (n !== cat.course_count) problems.push(`categoria ${cat.name}: contagem ${cat.course_count} x ${n}`);
  }

  console.log("Validação:");
  console.log(`  cursos: ${coursesFile.courses.length} (declarados: ${coursesFile.declared_count ?? "?"})`);
  console.log(`  categorias: ${categories.map((c) => `${c.name} (${c.course_count})`).join(", ")}`);
  console.log(`  módulos (grade curricular): ${coursesFile.courses.reduce((a, c) => a + c.modules.length, 0)}`);
  console.log(`  FAQ: ${site.faq.length} · promoções: ${promos.items.length}`);
  console.log(`  avisos de extração: ${coursesFile.courses.reduce((a, c) => a + c.extraction_warnings.length, 0)}`);
  if (problems.length) {
    console.error(`✗ ${problems.length} problema(s) bloqueante(s):\n  - ${problems.join("\n  - ")}`);
    process.exit(1);
  }
  console.log("✓ Dados válidos.");
  if (!APPLY) {
    console.log("Dry-run: nada foi gravado. Use --apply para importar.");
    return;
  }

  // ---------------------------------------------------------------- importação
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error("Defina NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SECRET_KEY em .env.local");
    process.exit(1);
  }
  const db = createClient<Database>(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const stats = { coversUploaded: 0, categoriesCreated: 0, coursesCreated: 0, coursesUpdated: 0, coursesSkipped: 0, modulesCreated: 0, faqsCreated: 0, promotionsCreated: 0 };

  const categoryIds = new Map<string, string>();
  for (const [i, cat] of categories.entries()) {
    const slug = slugify(cat.name);
    const { data: existing } = await db.from("categories").select("id").eq("slug", slug).maybeSingle();
    if (existing) {
      categoryIds.set(cat.name, existing.id);
      continue;
    }
    const { data, error } = await db
      .from("categories")
      .insert({ name: cat.name, slug, position: i, image_url: CATEGORY_IMAGES[slug] ?? null })
      .select("id")
      .single();
    if (error) throw error;
    categoryIds.set(cat.name, data.id);
    stats.categoriesCreated++;
  }

  // Capas: cada imagem distinta do site antigo é baixada uma vez e enviada ao Storage.
  const coverUrls = new Map<string, string>();
  for (const src of new Set(coursesFile.courses.map((c) => c.image_source_url).filter((u): u is string => !!u))) {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`imagem indisponível: ${src} (${res.status})`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    const type = imageType(bytes);
    if (!type || bytes.length > 5 * 1024 * 1024) throw new Error(`imagem inválida ou grande demais: ${src}`);
    const name = (src.split("/").pop() ?? "capa").replace(/\.[a-z]+$/i, "").replace(/[^a-z0-9-]/gi, "-").toLowerCase();
    const path = `legacy/${name}.${type.ext}`;
    const { error } = await db.storage.from("course-covers").upload(path, bytes, { contentType: type.mime, upsert: true });
    if (error) throw error;
    coverUrls.set(src, db.storage.from("course-covers").getPublicUrl(path).data.publicUrl);
  }
  stats.coversUploaded = coverUrls.size;

  for (const c of coursesFile.courses) {
    const payload: Database["public"]["Tables"]["courses"]["Insert"] = {
      legacy_id: c.legacy_id,
      legacy_source_url: c.source_url,
      title: c.title.trim(),
      slug: slugify(c.title),
      category_id: c.category ? categoryIds.get(c.category) ?? null : null,
      short_description: c.short_description,
      description: c.short_description,
      // Carga horária da ficha do curso (coincide com o resumo da grade). O catálogo antigo
      // mostrava faixas ("80h a 120h"/"60h a 80h") — divergência registrada no relatório.
      workload_hours: c.workload_hours,
      workload_label: null,
      duration_label: c.duration_label,
      level: c.level,
      modality: "online",
      objectives: c.objectives,
      market_relevance: c.market_relevance,
      pricing_type: "free",
      price_cents: null,
      self_enrollment_enabled: false, // matrícula pelo WhatsApp
      certificate_available: true,
      certificate_price_cents: CERTIFICATE_PRICE_CENTS,
      cover_image_url: c.image_source_url ? coverUrls.get(c.image_source_url) ?? null : null,
      certificate_release_mode: "manual",
      status: "published",
    };

    const { data: existing } = await db.from("courses").select("id").eq("legacy_id", c.legacy_id).maybeSingle();
    let courseId: string;
    if (existing) {
      courseId = existing.id;
      if (OVERWRITE) {
        const { slug: _slug, status: _status, ...rest } = payload; // preserva slug e status definidos no painel
        void _slug;
        void _status;
        const { error } = await db.from("courses").update(rest).eq("id", courseId);
        if (error) throw error;
        stats.coursesUpdated++;
      } else {
        // Sem --overwrite, só preenche a capa de cursos que ainda não têm uma.
        if (payload.cover_image_url) await db.from("courses").update({ cover_image_url: payload.cover_image_url }).eq("id", courseId).is("cover_image_url", null);
        stats.coursesSkipped++;
      }
    } else {
      let slug = payload.slug;
      const { data: clash } = await db.from("courses").select("id").eq("slug", slug).maybeSingle();
      if (clash) slug = `${slug}-${c.legacy_id.slice(0, 6)}`;
      const { data, error } = await db.from("courses").insert({ ...payload, slug }).select("id").single();
      if (error) throw error;
      courseId = data.id;
      stats.coursesCreated++;
    }

    const { count } = await db.from("course_modules").select("id", { count: "exact", head: true }).eq("course_id", courseId);
    if (!count && c.modules.length) {
      const { error } = await db
        .from("course_modules")
        .insert(c.modules.map((title, position) => ({ course_id: courseId, title, position })));
      if (error) throw error;
      stats.modulesCreated += c.modules.length;
    }
  }

  for (const [position, f] of site.faq.entries()) {
    const { data: existing } = await db.from("faqs").select("id").is("course_id", null).eq("question", f.question).maybeSingle();
    if (existing) continue;
    const needsReview = FAQ_NEEDS_REVIEW.some((r) => r.test(f.answer));
    const { error } = await db.from("faqs").insert({ question: f.question, answer: f.answer, position, is_published: !needsReview });
    if (error) throw error;
    stats.faqsCreated++;
  }

  if (site.about_text) {
    const { data: home } = await db.from("site_settings").select("value").eq("key", "home").maybeSingle();
    const value = (home?.value ?? {}) as Record<string, unknown>;
    if (!value.about_imported_from_legacy) {
      const paragraph = site.about_text.split("\n").map((l) => l.trim()).filter(Boolean)[1] ?? null;
      if (paragraph) {
        await db
          .from("site_settings")
          .upsert({ key: "home", value: { ...value, about_text: paragraph, about_imported_from_legacy: true } });
      }
    }
  }

  for (const p of promos.items) {
    const { data: existing } = await db.from("promotions").select("id").eq("kind", p.kind).eq("title", p.title).maybeSingle();
    if (existing) continue;
    const { error } = await db.from("promotions").insert({
      title: p.title,
      description: p.description,
      kind: p.kind,
      combo_quantity: p.combo_quantity,
      combo_price_cents: p.combo_price_cents,
      starts_at: new Date().toISOString(),
      ends_at: null,
      is_active: true,
      is_featured: true,
    });
    if (error) throw error;
    stats.promotionsCreated++;
  }

  await db.from("audit_logs").insert({
    actor_id: null,
    action: "legacy.imported",
    entity_type: "import",
    entity_id: null,
    metadata: { ...stats, overwrite: OVERWRITE, at: new Date().toISOString() },
  });

  console.log("✓ Importação concluída:", stats);
}

if (process.argv[1]?.endsWith("import-legacy-content.ts")) {
  main().catch((err) => {
    console.error("✗ Falha na importação:", err?.message ?? err);
    process.exit(1);
  });
}
