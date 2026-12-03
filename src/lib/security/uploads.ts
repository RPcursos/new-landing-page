import "server-only";
import { randomBytes } from "node:crypto";

export type UploadKind = "image" | "icon" | "material";

type Detected = { mime: string; ext: string };

const OFFICE: Record<string, Detected> = {
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", ext: "docx" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", ext: "pptx" },
  xlsx: { mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", ext: "xlsx" },
  zip: { mime: "application/zip", ext: "zip" },
};

/** Identifica o tipo real do arquivo pelos primeiros bytes (não confia no MIME informado pelo navegador). */
export function sniff(bytes: Uint8Array, fileName: string): Detected | null {
  const b = bytes;
  const startsWith = (...sig: number[]) => sig.every((v, i) => b[i] === v);
  if (startsWith(0xff, 0xd8, 0xff)) return { mime: "image/jpeg", ext: "jpg" };
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mime: "image/png", ext: "png" };
  if (startsWith(0x52, 0x49, 0x46, 0x46) && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return { mime: "image/webp", ext: "webp" };
  if (startsWith(0x00, 0x00, 0x01, 0x00)) return { mime: "image/x-icon", ext: "ico" };
  if (startsWith(0x25, 0x50, 0x44, 0x46, 0x2d)) return { mime: "application/pdf", ext: "pdf" };
  if (startsWith(0x50, 0x4b, 0x03, 0x04)) {
    const ext = fileName.toLowerCase().split(".").pop() ?? "";
    return OFFICE[ext] ?? OFFICE.zip;
  }
  return null;
}

const RULES: Record<UploadKind, { maxBytes: number; mimes: string[] }> = {
  image: { maxBytes: 2 * 1024 * 1024, mimes: ["image/jpeg", "image/png", "image/webp"] },
  icon: { maxBytes: 1024 * 1024, mimes: ["image/png", "image/x-icon", "image/jpeg", "image/webp"] },
  material: {
    maxBytes: 10 * 1024 * 1024,
    mimes: ["application/pdf", "image/jpeg", "image/png", ...Object.values(OFFICE).map((o) => o.mime)],
  },
};

export type ValidatedUpload = { bytes: Uint8Array; mime: string; ext: string; size: number; originalName: string };

export async function validateUpload(file: unknown, kind: UploadKind): Promise<{ ok: true; file: ValidatedUpload } | { ok: false; error: string }> {
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "Selecione um arquivo." };
  const rule = RULES[kind];
  if (file.size > rule.maxBytes) return { ok: false, error: `O arquivo excede ${Math.round(rule.maxBytes / 1024 / 1024)} MB.` };
  const bytes = new Uint8Array(await file.arrayBuffer());
  const detected = sniff(bytes, file.name);
  if (!detected || !rule.mimes.includes(detected.mime)) return { ok: false, error: "Tipo de arquivo não permitido." };
  return { ok: true, file: { bytes, mime: detected.mime, ext: detected.ext, size: file.size, originalName: file.name.slice(0, 120) } };
}

export function randomFileName(ext: string) {
  return `${Date.now().toString(36)}-${randomBytes(8).toString("hex")}.${ext}`;
}
