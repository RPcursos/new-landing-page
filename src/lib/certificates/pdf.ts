import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import QRCode from "qrcode";

export type CertificateSnapshot = {
  student_name: string;
  course_title: string;
  workload_hours: number | null;
  workload_label: string | null;
  completed_at: string | null;
  issued_at: string;
  institution_name: string;
  institution_cnpj: string | null;
  logo_url: string | null;
  responsible_name: string | null;
  responsible_role: string | null;
  certificate_text: string | null;
  verification_code: string;
  modules?: string[];
};

const GREEN = rgb(16 / 255, 61 / 255, 45 / 255);
const GREEN_2 = rgb(25 / 255, 103 / 255, 71 / 255);
const GOLD = rgb(197 / 255, 160 / 255, 82 / 255);
const TEXT = rgb(24 / 255, 35 / 255, 30 / 255);
const MUTED = rgb(75 / 255, 90 / 255, 82 / 255);

/** As fontes padrão do PDF usam WinAnsi: remove caracteres fora desse conjunto. */
export function toWinAnsi(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "");
}

function dateBR(iso: string | null): string | null {
  if (!iso) return null;
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date(iso));
}

function wrap(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = toWinAnsi(text).split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (font.widthOfTextAtSize(test, size) > maxWidth && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

function centered(page: PDFPage, text: string, y: number, font: PDFFont, size: number, color = TEXT) {
  const t = toWinAnsi(text);
  const w = font.widthOfTextAtSize(t, size);
  page.drawText(t, { x: (page.getWidth() - w) / 2, y, size, font, color });
}

async function tryEmbedLogo(doc: PDFDocument, url: string | null) {
  if (!url || !/^https:\/\//.test(url)) return null;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    if (bytes.byteLength > 1_500_000) return null;
    const type = res.headers.get("content-type") ?? "";
    if (type.includes("png")) return await doc.embedPng(bytes);
    if (type.includes("jpeg") || type.includes("jpg")) return await doc.embedJpg(bytes);
  } catch {
    /* sem logo */
  }
  return null;
}

export async function renderCertificatePdf(snapshot: CertificateSnapshot, validationUrl: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle(toWinAnsi(`Certificado - ${snapshot.course_title}`));
  doc.setAuthor(toWinAnsi(snapshot.institution_name));
  doc.setSubject(snapshot.verification_code);
  doc.setCreator("RP Cursos e Treinamentos");

  const page = doc.addPage([841.89, 595.28]); // A4 paisagem
  const W = page.getWidth();
  const H = page.getHeight();
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serifBold = await doc.embedFont(StandardFonts.TimesRomanBold);

  // Moldura
  page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 1, 1) });
  page.drawRectangle({ x: 18, y: 18, width: W - 36, height: H - 36, borderColor: GREEN, borderWidth: 3 });
  page.drawRectangle({ x: 26, y: 26, width: W - 52, height: H - 52, borderColor: GOLD, borderWidth: 1 });
  page.drawRectangle({ x: 26, y: H - 96, width: W - 52, height: 70, color: GREEN });

  const logo = await tryEmbedLogo(doc, snapshot.logo_url);
  if (logo) {
    const scale = Math.min(150 / logo.width, 46 / logo.height);
    page.drawImage(logo, { x: 48, y: H - 84, width: logo.width * scale, height: logo.height * scale });
  }
  centered(page, snapshot.institution_name.toUpperCase(), H - 66, bold, 16, rgb(1, 1, 1));

  centered(page, "CERTIFICADO", H - 160, serifBold, 40, GREEN);
  page.drawRectangle({ x: W / 2 - 60, y: H - 172, width: 120, height: 2, color: GOLD });

  centered(page, "Certificamos que", H - 210, regular, 14, MUTED);
  const nameSize = snapshot.student_name.length > 40 ? 24 : 30;
  centered(page, snapshot.student_name, H - 248, serifBold, nameSize, TEXT);

  const workload = snapshot.workload_label ?? (snapshot.workload_hours ? `${snapshot.workload_hours} horas` : null);
  const completed = dateBR(snapshot.completed_at);
  const body =
    `${snapshot.certificate_text ?? "concluiu o curso"} "${snapshot.course_title}"` +
    (workload ? `, com carga horária de ${workload}` : "") +
    (completed ? `, concluído em ${completed}` : "") +
    ".";
  let y = H - 285;
  for (const line of wrap(body, regular, 14, W - 220)) {
    centered(page, line, y, regular, 14, TEXT);
    y -= 20;
  }

  // Rodapé: responsável, emissão, QR
  const issued = dateBR(snapshot.issued_at) ?? "";
  if (snapshot.responsible_name) {
    page.drawLine({ start: { x: 110, y: 130 }, end: { x: 330, y: 130 }, thickness: 1, color: MUTED });
    const n = toWinAnsi(snapshot.responsible_name);
    page.drawText(n, { x: 220 - bold.widthOfTextAtSize(n, 12) / 2, y: 114, size: 12, font: bold, color: TEXT });
    if (snapshot.responsible_role) {
      const r = toWinAnsi(snapshot.responsible_role);
      page.drawText(r, { x: 220 - regular.widthOfTextAtSize(r, 10) / 2, y: 100, size: 10, font: regular, color: MUTED });
    }
  }
  page.drawText(toWinAnsi(`Emitido em ${issued}`), { x: 110, y: 70, size: 10, font: regular, color: MUTED });
  if (snapshot.institution_cnpj) page.drawText(toWinAnsi(`CNPJ ${snapshot.institution_cnpj}`), { x: 110, y: 56, size: 9, font: regular, color: MUTED });

  const qrPng = await QRCode.toBuffer(validationUrl, { margin: 1, width: 240, color: { dark: "#103D2D", light: "#FFFFFF" } });
  const qr = await doc.embedPng(qrPng);
  page.drawImage(qr, { x: W - 190, y: 62, width: 96, height: 96 });
  const codeLabel = "Código de autenticidade";
  page.drawText(codeLabel, { x: W - 330, y: 128, size: 9, font: regular, color: MUTED });
  page.drawText(snapshot.verification_code, { x: W - 330, y: 112, size: 11, font: bold, color: GREEN_2 });
  for (const [i, line] of wrap(`Valide em ${validationUrl.replace(/^https?:\/\//, "").split("?")[0]}`, regular, 8, 130).entries()) {
    page.drawText(line, { x: W - 330, y: 96 - i * 10, size: 8, font: regular, color: MUTED });
  }

  // Verso com conteúdo programático (quando houver)
  if (snapshot.modules?.length) {
    const back = doc.addPage([841.89, 595.28]);
    back.drawRectangle({ x: 18, y: 18, width: W - 36, height: H - 36, borderColor: GREEN, borderWidth: 2 });
    back.drawText("CONTEUDO PROGRAMATICO", { x: 60, y: H - 70, size: 14, font: bold, color: GREEN });
    back.drawText(toWinAnsi(snapshot.course_title), { x: 60, y: H - 90, size: 11, font: regular, color: MUTED });
    const colWidth = (W - 140) / 2;
    snapshot.modules.slice(0, 40).forEach((m, i) => {
      const col = i < 20 ? 0 : 1;
      const row = i % 20;
      const label = toWinAnsi(`${String(i + 1).padStart(2, "0")}. ${m}`);
      const text = regular.widthOfTextAtSize(label, 10) > colWidth ? `${label.slice(0, 70)}...` : label;
      back.drawText(text, { x: 60 + col * (colWidth + 20), y: H - 125 - row * 20, size: 10, font: regular, color: TEXT });
    });
    back.drawText(`Codigo de autenticidade: ${snapshot.verification_code}`, { x: 60, y: 40, size: 9, font: regular, color: MUTED });
  }
  return doc.save();
}
