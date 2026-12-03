/**
 * Extrai o conteúdo público do site antigo (renderizado por JavaScript) para
 * data/legacy/*.json. Não acessa áreas privadas.
 *
 * Uso: pnpm legacy:extract
 *
 * Fontes:
 *  - Página /cursos e respostas JSON públicas carregadas pelo próprio navegador
 *    (catálogo) — usadas para nome, categoria, descrição curta, carga e preço.
 *  - Página individual /curso/<id> — carga horária, duração, modalidade, nível,
 *    objetivos, grade curricular, importância para o mercado, imagem e preços.
 *  - Página inicial — textos institucionais, FAQ, contato.
 */
import { chromium, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.LEGACY_SITE_URL ?? "https://rpcursosetreinamentos.lovable.app";
const OUT_DIR = join(process.cwd(), "data", "legacy");

type CatalogApiCourse = {
  id: string;
  name: string;
  description: string | null;
  category: string | null;
  workload: string | null;
  certificate_price: number | null;
  image_url: string | null;
  active: boolean;
};

export type LegacyCourse = {
  legacy_id: string;
  source_url: string;
  title: string;
  category: string | null;
  short_description: string | null;
  catalog_workload_label: string | null;
  detail_workload_label: string | null;
  workload_hours: number | null;
  duration_label: string | null;
  modality_label: string | null;
  level: string | null;
  objectives: string[];
  modules: string[];
  syllabus_summary: string | null;
  market_relevance: string | null;
  course_price_label: string | null;
  certificate_price_cents: number | null;
  detail_certificate_price_label: string | null;
  image_source_url: string | null;
  extraction_warnings: string[];
};

function between(text: string, start: string, ends: string[]): string | null {
  const i = text.indexOf(start);
  if (i < 0) return null;
  const from = i + start.length;
  let to = text.length;
  for (const e of ends) {
    const j = text.indexOf(e, from);
    if (j >= 0 && j < to) to = j;
  }
  return text.slice(from, to).trim();
}

function lineAfter(text: string, label: string): string | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const idx = lines.findIndex((l) => l === label);
  return idx >= 0 && idx + 1 < lines.length ? lines[idx + 1] : null;
}

export function parseCourseDetail(text: string) {
  const warnings: string[] = [];
  const detailWorkload = lineAfter(text, "Carga Horária");
  const duration = lineAfter(text, "Duração");
  const modality = lineAfter(text, "Modalidade");
  const level = lineAfter(text, "Nível");

  const objectivesBlock = between(text, "O que você vai aprender", ["Grade Curricular", "Importância para o Mercado"]);
  const objectives = objectivesBlock ? objectivesBlock.split("\n").map((l) => l.trim()).filter(Boolean) : [];
  if (!objectives.length) warnings.push("Objetivos de aprendizagem não encontrados na página.");

  const gradeBlock = between(text, "Grade Curricular", ["Importância para o Mercado", "Curso\n"]);
  const modules: string[] = [];
  let syllabusSummary: string | null = null;
  if (gradeBlock) {
    const lines = gradeBlock.split("\n").map((l) => l.trim()).filter(Boolean);
    syllabusSummary = lines[0] && /módulos/i.test(lines[0]) ? lines[0] : null;
    for (let i = 0; i < lines.length; i++) {
      if (/^\d{2}$/.test(lines[i]) && lines[i + 1]) {
        modules.push(lines[i + 1]);
        i++;
      }
    }
  }
  if (!modules.length) warnings.push("Grade curricular não encontrada na página.");

  const market = between(text, "Importância para o Mercado de Trabalho", ["\nCurso\n", "Inscreva-se agora"]);
  if (!market) warnings.push("Texto de importância para o mercado não encontrado.");

  const priceBlock = between(text, "\nCurso\n", ["Inscreva-se agora"]);
  let coursePrice: string | null = null;
  let certPrice: string | null = null;
  if (priceBlock) {
    const lines = priceBlock.split("\n").map((l) => l.trim()).filter(Boolean);
    coursePrice = lines[0] ?? null;
    const ci = lines.findIndex((l) => /certificado/i.test(l));
    certPrice = ci >= 0 ? lines[ci + 1] ?? null : null;
  }
  const hoursMatch = detailWorkload?.match(/(\d+)\s*horas?/i);
  return {
    detailWorkload,
    workloadHours: hoursMatch ? Number(hoursMatch[1]) : null,
    duration,
    modality,
    level,
    objectives,
    modules,
    syllabusSummary,
    market,
    coursePrice,
    certPrice,
    warnings,
  };
}

async function collectCatalog(page: Page) {
  const apiCourses: CatalogApiCourse[] = [];
  page.on("response", async (res) => {
    const url = res.url();
    if (url.includes("/rest/v1/courses?") && res.request().method() === "GET") {
      try {
        const json = (await res.json()) as unknown;
        if (Array.isArray(json)) apiCourses.push(...(json as CatalogApiCourse[]));
      } catch {
        /* ignora respostas não JSON */
      }
    }
  });
  await page.goto(`${BASE}/cursos`, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const catalogText = await page.evaluate(() => document.body.innerText);
  const countMatch = catalogText.match(/(\d+)\s+cursos encontrados/);
  const links = await page.evaluate(() =>
    [...new Set([...document.querySelectorAll<HTMLAnchorElement>("a[href*='/curso/']")].map((a) => a.href))],
  );
  const byId = new Map<string, CatalogApiCourse>();
  for (const c of apiCourses) byId.set(c.id, c);
  return { links, apiCourses: [...byId.values()], declaredCount: countMatch ? Number(countMatch[1]) : null };
}

async function extractFaq(page: Page) {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.waitForTimeout(1500);
  const faq = await page.evaluate(async () => {
    const section = document.querySelector("#faq");
    if (!section) return [];
    const triggers = [...section.querySelectorAll<HTMLButtonElement>("button[aria-expanded]")];
    const out: { question: string; answer: string }[] = [];
    for (const t of triggers) {
      t.click();
      await new Promise((r) => setTimeout(r, 250));
      const id = t.getAttribute("aria-controls");
      const panel = id ? document.getElementById(id) : null;
      out.push({ question: t.innerText.trim(), answer: (panel?.innerText ?? "").trim() });
    }
    return out;
  });
  const sections = await page.evaluate(() =>
    [...document.querySelectorAll("section")].map((s) => ({
      id: s.id || null,
      heading: (s.querySelector("h1,h2")?.textContent ?? "").trim(),
      text: (s as HTMLElement).innerText.trim(),
    })),
  );
  const header = await page.evaluate(() => (document.body.innerText.split("\n").find((l) => l.includes("Oferta")) ?? "").trim());
  return { faq, sections, header };
}

async function main() {
  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage();

  console.log("Coletando catálogo…");
  const { links, apiCourses, declaredCount } = await collectCatalog(page);
  console.log(`Links de curso: ${links.length}; registros no catálogo: ${apiCourses.length}; total declarado: ${declaredCount}`);

  const courses: LegacyCourse[] = [];
  const detailPage = await browser.newPage();
  for (const [i, url] of links.entries()) {
    const legacyId = url.split("/curso/")[1]?.split(/[?#]/)[0] ?? url;
    await detailPage.goto(url, { waitUntil: "networkidle" });
    await detailPage.waitForTimeout(600);
    const text = await detailPage.evaluate(() => document.body.innerText);
    const image = await detailPage.evaluate(() => {
      const imgs = [...document.querySelectorAll<HTMLImageElement>("img")].map((i) => i.src);
      return imgs.find((s) => /\/assets\/.+\.(jpe?g|png|webp)$/i.test(s) && !/logo|footer|avatar|seal/i.test(s)) ?? null;
    });
    const api = apiCourses.find((c) => c.id === legacyId);
    const d = parseCourseDetail(text);
    const titleFromPage = between(text, "Voltar aos cursos", ["\n\n"])?.split("\n").map((l) => l.trim()).filter(Boolean)[1] ?? null;
    const warnings = [...d.warnings];
    if (!api) warnings.push("Curso presente na listagem, mas ausente da resposta do catálogo.");
    if (api && titleFromPage && api.name.trim() !== titleFromPage.trim()) {
      warnings.push(`Título divergente: catálogo "${api.name}" x página "${titleFromPage}".`);
    }
    if (api?.workload && d.detailWorkload && api.workload.replace(/\s/g, "") !== `${d.workloadHours}h`) {
      warnings.push(`Carga horária divergente: catálogo "${api.workload}" x página "${d.detailWorkload}".`);
    }
    const declaredModules = d.syllabusSummary?.match(/(\d+)\s+módulos/)?.[1];
    if (declaredModules && Number(declaredModules) !== d.modules.length) {
      warnings.push(`Quantidade de módulos divergente: resumo "${declaredModules}" x lista ${d.modules.length}.`);
    }
    const summaryHours = d.syllabusSummary?.match(/total:\s*(\d+)\s*horas/)?.[1];
    if (summaryHours && d.workloadHours && Number(summaryHours) !== d.workloadHours) {
      warnings.push(`Carga horária do resumo da grade (${summaryHours}h) difere da ficha (${d.workloadHours}h).`);
    }
    const certCents = api?.certificate_price != null ? Math.round(api.certificate_price * 100) : null;
    if (d.certPrice && certCents != null) {
      const pageCents = Math.round(Number(d.certPrice.replace(/[^\d,]/g, "").replace(",", ".")) * 100);
      if (pageCents !== certCents) warnings.push(`Preço do certificado divergente: catálogo ${certCents} x página ${pageCents}.`);
    }
    courses.push({
      legacy_id: legacyId,
      source_url: url,
      title: (api?.name ?? titleFromPage ?? "").trim(),
      category: api?.category ?? null,
      short_description: api?.description ?? null,
      catalog_workload_label: api?.workload ?? null,
      detail_workload_label: d.detailWorkload,
      workload_hours: d.workloadHours,
      duration_label: d.duration,
      modality_label: d.modality,
      level: d.level,
      objectives: d.objectives,
      modules: d.modules,
      syllabus_summary: d.syllabusSummary,
      market_relevance: d.market,
      course_price_label: d.coursePrice,
      certificate_price_cents: certCents,
      detail_certificate_price_label: d.certPrice,
      image_source_url: api?.image_url ?? image,
      extraction_warnings: warnings,
    });
    process.stdout.write(`\r${i + 1}/${links.length} ${courses.at(-1)?.title.slice(0, 40).padEnd(40)}`);
  }
  console.log();

  const categories = [...new Set(courses.map((c) => c.category).filter((c): c is string => !!c))].map((name) => ({
    name,
    course_count: courses.filter((c) => c.category === name).length,
  }));

  const { faq, sections, header } = await extractFaq(page);
  await browser.close();

  const sectionText = (id: string) => sections.find((s) => s.id === id)?.text ?? null;
  const siteContent = {
    extracted_at: new Date().toISOString(),
    source: BASE,
    company: {
      name: "RP Cursos e Treinamentos",
      president: "Rogener Peniche",
      cnpj_published: "63.653.491/0001-90",
    },
    contact: {
      whatsapp_published: "5594981084394",
      whatsapp_display: "(94) 98108-4394",
      instagram_url: "https://www.instagram.com/rpcursose",
      facebook_url: "https://www.facebook.com/share/18eWUhVFQR/",
    },
    about_text: sectionText("sobre"),
    how_it_works_text: sectionText("como-funciona"),
    certificate_tips_text: sectionText("linkedin-curriculo"),
    faq,
    // Conteúdos publicados no site antigo que NÃO são importados como fatos (ver MIGRATION_REPORT.md)
    not_imported: {
      unverified_testimonials: [sectionText("sucesso"), sectionText("depoimentos")].filter(Boolean),
      market_statistics: sectionText("mercado-de-trabalho"),
      referral_program: sectionText("indique"),
      certificate_gallery: sectionText("galeria"),
      partners: sectionText("parceiros"),
    },
  };

  const promotions = {
    extracted_at: new Date().toISOString(),
    banner_text: header || null,
    items: [
      {
        kind: "certificate_combo",
        title: "Combo 3 certificados",
        description: "Combo de três certificados por R$ 100,00.",
        combo_quantity: 3,
        combo_price_cents: 10000,
        evidence: header || "Texto do site: Combo 3 certificados por R$ 100,00",
        dates_known: false,
      },
    ],
    standard_certificate_price_cents: 4999,
  };

  writeFileSync(join(OUT_DIR, "courses.json"), JSON.stringify({ extracted_at: new Date().toISOString(), source: `${BASE}/cursos`, declared_count: declaredCount, courses }, null, 2));
  writeFileSync(join(OUT_DIR, "categories.json"), JSON.stringify({ categories }, null, 2));
  writeFileSync(join(OUT_DIR, "site-content.json"), JSON.stringify(siteContent, null, 2));
  writeFileSync(join(OUT_DIR, "promotions.json"), JSON.stringify(promotions, null, 2));
  console.log(`Salvo em ${OUT_DIR}: ${courses.length} cursos, ${categories.length} categorias, ${faq.length} perguntas.`);
}

if (process.argv[1]?.endsWith("extract-legacy-content.ts")) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
