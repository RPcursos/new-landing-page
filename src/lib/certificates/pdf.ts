import "server-only";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFImage, type PDFPage, type RGB } from "pdf-lib";
import QRCode from "qrcode";

/**
 * Certificado no modelo da RP Cursos e Treinamentos (enviado pelo cliente em 05/12/2026):
 * frente com moldura dourada e verde, dados do curso, período, cidade/data e assinatura;
 * verso com o conteúdo programático. Acrescenta código de autenticidade e QR Code.
 */
export type CertificateSnapshot = {
  student_name: string;
  course_title: string;
  workload_hours: number | null;
  workload_label: string | null;
  duration_label?: string | null;
  enrolled_at?: string | null;
  completed_at: string | null;
  issued_at: string;
  institution_name: string;
  issuer_name?: string | null;
  institution_cnpj: string | null;
  city?: string | null;
  legal_notice?: string | null;
  logo_url: string | null;
  responsible_name: string | null;
  responsible_role: string | null;
  certificate_text: string | null;
  verification_code: string;
  modules?: string[];
};

const A4_LANDSCAPE: [number, number] = [841.89, 595.28];
const GREEN = rgb(24 / 255, 122 / 255, 72 / 255);
const GREEN_DARK = rgb(16 / 255, 84 / 255, 50 / 255);
const GOLD = rgb(206 / 255, 160 / 255, 62 / 255);
const GOLD_DARK = rgb(176 / 255, 128 / 255, 30 / 255);
const GOLD_TEXT = rgb(190 / 255, 140 / 255, 40 / 255);
const CREAM = rgb(253 / 255, 252 / 255, 246 / 255);
const TEXT = rgb(30 / 255, 30 / 255, 30 / 255);
const MUTED = rgb(110 / 255, 110 / 255, 110 / 255);
const SIGNATURE = rgb(22 / 255, 44 / 255, 96 / 255);
const RULE = rgb(220 / 255, 214 / 255, 196 / 255);

/** As fontes padrão do PDF usam WinAnsi: remove caracteres fora desse conjunto. */
export function toWinAnsi(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
}

export function dateBR(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

type Fonts = { regular: PDFFont; bold: PDFFont; script: PDFFont | null };
type Segment = { text: string; bold?: boolean };

function centered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color: RGB = TEXT) {
  const t = font.name.includes("Helvetica") ? toWinAnsi(text) : text;
  const w = font.widthOfTextAtSize(t, size);
  page.drawText(t, { x: (page.getWidth() - w) / 2, y, size, font, color });
  return w;
}

/** Texto centralizado com espaçamento entre letras (ex.: "D E  C O N C L U S Ã O"). */
function spaced(page: PDFPage, text: string, y: number, font: PDFFont, size: number, spacing: number, color: RGB) {
  const chars = [...toWinAnsi(text)];
  const total = chars.reduce((acc, c) => acc + font.widthOfTextAtSize(c, size), 0) + spacing * (chars.length - 1);
  let x = (page.getWidth() - total) / 2;
  for (const c of chars) {
    page.drawText(c, { x, y, size, font, color });
    x += font.widthOfTextAtSize(c, size) + spacing;
  }
}

/** Linha centralizada com trechos em negrito. */
function rich(page: PDFPage, segments: Segment[], y: number, fonts: Fonts, size: number) {
  const parts = segments.map((s) => ({ text: toWinAnsi(s.text), font: s.bold ? fonts.bold : fonts.regular }));
  const total = parts.reduce((acc, p) => acc + p.font.widthOfTextAtSize(p.text, size), 0);
  let x = (page.getWidth() - total) / 2;
  for (const p of parts) {
    page.drawText(p.text, { x, y, size, font: p.font, color: TEXT });
    x += p.font.widthOfTextAtSize(p.text, size);
  }
}

/** Fio dourado com losango ao centro. */
function divider(page: PDFPage, y: number, half = 70) {
  const cx = page.getWidth() / 2;
  page.drawLine({ start: { x: cx - half - 8, y }, end: { x: cx - 8, y }, thickness: 1.6, color: GOLD });
  page.drawLine({ start: { x: cx + 8, y }, end: { x: cx + half + 8, y }, thickness: 1.6, color: GOLD });
  diamond(page, cx, y, 3.2, GOLD_DARK);
}

function diamond(page: PDFPage, cx: number, cy: number, r: number, color: RGB) {
  page.drawRectangle({ x: cx, y: cy - r * Math.SQRT2, width: r * 2, height: r * 2, rotate: degrees(45), color });
}

function fitSize(font: PDFFont, text: string, max: number, maxWidth: number, min = 12) {
  let size = max;
  while (size > min && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.5;
  return size;
}

function truncate(font: PDFFont, text: string, size: number, maxWidth: number) {
  let t = toWinAnsi(text);
  if (font.widthOfTextAtSize(t, size) <= maxWidth) return t;
  while (t.length > 3 && font.widthOfTextAtSize(`${t}...`, size) > maxWidth) t = t.slice(0, -1);
  return `${t.trimEnd()}...`;
}

async function tryEmbedLogo(doc: PDFDocument, url: string | null): Promise<PDFImage | null> {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength > 1_500_000) return null;
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await doc.embedPng(bytes);
    if (bytes[0] === 0xff && bytes[1] === 0xd8) return await doc.embedJpg(bytes);
  } catch {
    /* sem logo */
  }
  return null;
}

async function tryEmbedScript(doc: PDFDocument): Promise<PDFFont | null> {
  try {
    doc.registerFontkit(fontkit);
    const bytes = await readFile(join(process.cwd(), "src/lib/certificates/fonts/GreatVibes-Regular.ttf"));
    return await doc.embedFont(bytes, { subset: true });
  } catch {
    return null; // sem a fonte manuscrita, a assinatura usa itálico padrão
  }
}

function drawFront(page: PDFPage, s: CertificateSnapshot, fonts: Fonts, logo: PDFImage | null, qr: PDFImage, validationUrl: string) {
  const [W, H] = A4_LANDSCAPE;

  // Fundo dourado, cantos verdes, fio e painel creme
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: GOLD });
  for (const [cx, cy] of [[0, 0], [W, 0], [0, H], [W, H]]) {
    // Degradê aproximado com círculos concêntricos translúcidos
    for (let size = 130; size >= 40; size -= 3) page.drawCircle({ x: cx, y: cy, size, color: GREEN, opacity: 0.045 });
  }
  page.drawRectangle({ x: 34, y: 34, width: W - 68, height: H - 68, borderColor: GOLD_DARK, borderWidth: 1.2 });
  page.drawRectangle({ x: 44, y: 44, width: W - 88, height: H - 88, color: CREAM });

  // Cabeçalho: logo + CERTIFICADO / DE CONCLUSÃO
  const title = "CERTIFICADO";
  const titleSize = 40;
  const titleW = fonts.bold.widthOfTextAtSize(title, titleSize);
  const logoH = 62;
  const logoW = logo ? (logo.width / logo.height) * logoH : 0;
  const gap = logo ? 14 : 0;
  const startX = (W - (logoW + gap + titleW)) / 2;
  if (logo) page.drawImage(logo, { x: startX, y: H - 160, width: logoW, height: logoH });
  page.drawText(title, { x: startX + logoW + gap, y: H - 132, size: titleSize, font: fonts.bold, color: GREEN });
  const sub = "DE CONCLUSÃO";
  const subChars = [...toWinAnsi(sub)];
  const subSpacing = (titleW - subChars.reduce((a, c) => a + fonts.regular.widthOfTextAtSize(c, 11), 0)) / (subChars.length - 1);
  let sx = startX + logoW + gap;
  for (const c of subChars) {
    page.drawText(c, { x: sx, y: H - 154, size: 11, font: fonts.regular, color: TEXT });
    sx += fonts.regular.widthOfTextAtSize(c, 11) + subSpacing;
  }

  divider(page, H - 190);
  centered(page, "Certificamos que", H - 215, fonts.regular, 11);

  const name = toWinAnsi(s.student_name.toUpperCase());
  const nameSize = fitSize(fonts.bold, name, 24, W - 260, 14);
  const nameW = centered(page, name, H - 250, fonts.bold, nameSize, GREEN);
  const lineW = Math.max(nameW + 30, 300);
  page.drawLine({ start: { x: (W - lineW) / 2, y: H - 262 }, end: { x: (W + lineW) / 2, y: H - 262 }, thickness: 1.4, color: GOLD });

  centered(page, s.certificate_text ?? "concluiu com aproveitamento o curso de", H - 290, fonts.regular, 11);
  const course = toWinAnsi(s.course_title);
  centered(page, course, H - 316, fonts.bold, fitSize(fonts.bold, course, 16, W - 260, 11), GOLD_TEXT);

  const workload = s.workload_label ?? (s.workload_hours ? `${s.workload_hours} horas` : null);
  let y = H - 344;
  if (workload) {
    rich(page, [{ text: "com carga horária de " }, { text: workload, bold: true }, ...(s.duration_label ? [{ text: " e duração de " }, { text: s.duration_label, bold: true }] : []), { text: "," }], y, fonts, 11);
    y -= 21;
  }
  const start = dateBR(s.enrolled_at);
  const end = dateBR(s.completed_at);
  if (start && end) {
    rich(page, [{ text: "no período de " }, { text: start, bold: true }, { text: " a " }, { text: end, bold: true }, { text: "," }], y, fonts, 11);
    y -= 21;
  }
  rich(page, [{ text: "promovido pela " }, { text: s.issuer_name ?? s.institution_name, bold: true }], y, fonts, 11);

  const place = [s.city, dateBR(s.completed_at ?? s.issued_at)].filter(Boolean).join(", ");
  centered(page, place, H - 432, fonts.regular, 10, MUTED);

  // Assinatura
  if (s.responsible_name) {
    if (fonts.script) {
      centered(page, s.responsible_name, H - 466, fonts.script, fitSize(fonts.script, s.responsible_name, 28, 300, 18), SIGNATURE);
    }
    page.drawLine({ start: { x: W / 2 - 105, y: H - 474 }, end: { x: W / 2 + 105, y: H - 474 }, thickness: 0.8, color: TEXT });
    centered(page, s.responsible_name, H - 488, fonts.bold, 10);
    if (s.responsible_role) centered(page, s.responsible_role, H - 499, fonts.regular, 8, MUTED);
    centered(page, s.issuer_name ?? s.institution_name, H - 509, fonts.regular, 8, MUTED);
  }

  // Rodapé institucional
  page.drawLine({ start: { x: 120, y: 74 }, end: { x: W - 190, y: 74 }, thickness: 0.6, color: RULE });
  const footer = [s.institution_cnpj ? `CNPJ: ${s.institution_cnpj}` : null, s.legal_notice ?? null].filter((l): l is string => !!l);
  footer.forEach((line, i) => centered(page, line, 62 - i * 10, fonts.regular, 7, MUTED));

  // Autenticidade: QR + código (canto inferior direito)
  page.drawImage(qr, { x: W - 132, y: 54, width: 72, height: 72 });
  const right = W - 140;
  const label = "Código de autenticidade";
  const host = validationUrl.replace(/^https?:\/\//, "").split("?")[0];
  const items: [string, PDFFont, number, RGB][] = [
    [label, fonts.regular, 7, MUTED],
    [s.verification_code, fonts.bold, 8.5, GREEN_DARK],
    [`Valide em ${host.split("/")[0]}`, fonts.regular, 6.5, MUTED],
  ];
  items.forEach(([t, f, size, color], i) => {
    const txt = toWinAnsi(t);
    page.drawText(txt, { x: right - f.widthOfTextAtSize(txt, size), y: 108 - i * 12, size, font: f, color });
  });
}

function drawBack(page: PDFPage, s: CertificateSnapshot, fonts: Fonts, logo: PDFImage | null) {
  const [W, H] = A4_LANDSCAPE;
  const modules = (s.modules ?? []).slice(0, 30);
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: CREAM });
  page.drawRectangle({ x: 20, y: 20, width: W - 40, height: H - 40, borderColor: GREEN, borderWidth: 3 });
  page.drawRectangle({ x: 34, y: 34, width: W - 68, height: H - 68, borderColor: GOLD, borderWidth: 0.8 });
  for (const [cx, cy] of [[48, 48], [W - 48, 48], [48, H - 48], [W - 48, H - 48]]) diamond(page, cx - 4, cy, 4, GOLD);

  if (logo) {
    const h = 42;
    const w = (logo.width / logo.height) * h;
    page.drawImage(logo, { x: (W - w) / 2, y: H - 100, width: w, height: h });
  }
  spaced(page, "CONTEÚDO PROGRAMÁTICO", H - 135, fonts.bold, 19, 3, GREEN);
  divider(page, H - 155, 34);
  const course = toWinAnsi(s.course_title);
  centered(page, course, H - 180, fonts.bold, fitSize(fonts.bold, course, 14, W - 200, 10), GOLD_TEXT);
  const workload = s.workload_label ?? (s.workload_hours ? `${s.workload_hours} horas` : null);
  if (workload) centered(page, `Carga Horária: ${workload}`, H - 197, fonts.regular, 10);

  // Duas colunas, em ordem por linha (01 | 02, 03 | 04 ...)
  const rows = Math.ceil(modules.length / 2);
  const rowH = rows > 10 ? 22 : 30;
  const top = H - 240 - Math.max(0, (10 - rows) * rowH) / 2;
  const colW = (W - 240 - 24) / 2;
  modules.forEach((m, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 120 + col * (colW + 24);
    const yy = top - row * rowH;
    const num = String(i + 1).padStart(2, "0");
    page.drawText(num, { x: x + 10, y: yy, size: 10, font: fonts.bold, color: GREEN });
    page.drawText(truncate(fonts.regular, m, 9, colW - 50), { x: x + 40, y: yy, size: 9, font: fonts.regular, color: TEXT });
    page.drawLine({ start: { x, y: yy - 9 }, end: { x: x + colW, y: yy - 9 }, thickness: 0.5, color: RULE });
  });

  page.drawLine({ start: { x: 120, y: 88 }, end: { x: W - 120, y: 88 }, thickness: 0.6, color: RULE });
  const issuer = [s.issuer_name ?? s.institution_name, s.institution_cnpj ? `CNPJ: ${s.institution_cnpj}` : null].filter(Boolean).join(" - ");
  centered(page, issuer, 75, fonts.regular, 7, MUTED);
  if (s.legal_notice) centered(page, s.legal_notice, 65, fonts.regular, 7, MUTED);
  centered(page, `Código de autenticidade: ${s.verification_code}`, 52, fonts.regular, 7, MUTED);
}

export async function renderCertificatePdf(snapshot: CertificateSnapshot, validationUrl: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(toWinAnsi(`Certificado - ${snapshot.course_title}`));
  doc.setAuthor(toWinAnsi(snapshot.issuer_name ?? snapshot.institution_name));
  doc.setSubject(snapshot.verification_code);
  doc.setCreator("RP Cursos e Treinamentos");

  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    script: await tryEmbedScript(doc),
  };
  const logo = await tryEmbedLogo(doc, snapshot.logo_url);
  const qrPng = await QRCode.toBuffer(validationUrl, { margin: 1, width: 240, color: { dark: "#105432", light: "#FDFCF6" } });
  const qr = await doc.embedPng(qrPng);

  drawFront(doc.addPage(A4_LANDSCAPE), snapshot, fonts, logo, qr, validationUrl);
  if (snapshot.modules?.length) drawBack(doc.addPage(A4_LANDSCAPE), snapshot, fonts, logo);
  return doc.save();
}
