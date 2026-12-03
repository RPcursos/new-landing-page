"use server";

import { revalidatePath } from "next/cache";
import { randomFileName, validateUpload } from "@/lib/security/uploads";
import {
  faqSchema,
  legalDocumentSchema,
  promotionSchema,
  settingsSchemas,
  testimonialSchema,
  uuidSchema,
  type SettingsKey,
} from "@/lib/validation/admin";
import type { Json } from "@/types/database";
import { z } from "zod";
import { zodFieldErrors, type ActionResult } from "../types";
import { audit, dbError, withAdmin } from "./shared";

function revalidateSite() {
  revalidatePath("/", "layout");
}

// ============================================================ Configurações
export async function saveSettingsAction(key: SettingsKey, input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase, admin }) => {
    const schema = settingsSchemas[key];
    if (!schema) return { ok: false, error: "Seção inválida." };
    const parsed = schema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const { data: current } = await supabase.from("site_settings").select("value").eq("key", key).maybeSingle();
    const value = { ...((current?.value as Record<string, unknown>) ?? {}), ...parsed.data } as NonNullable<Json>;
    const { error } = await supabase.from("site_settings").upsert({ key, value, is_public: true, updated_by: admin.id, updated_at: new Date().toISOString() });
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "settings.updated", "site_settings", key, { fields: Object.keys(parsed.data) });
    revalidateSite();
    return { ok: true, message: "Configurações salvas." };
  });
}

/** Upload de logo, favicon, imagem do hero ou banner (bucket público branding). */
export async function uploadBrandingAction(formData: FormData): Promise<ActionResult<{ url: string }>> {
  return withAdmin(async ({ supabase }) => {
    const target = z.enum(["logo", "favicon", "hero", "banner", "og"]).safeParse(formData.get("target"));
    if (!target.success) return { ok: false, error: "Destino inválido." };
    const checked = await validateUpload(formData.get("file"), target.data === "favicon" ? "icon" : "image");
    if (!checked.ok) return { ok: false, error: checked.error };
    if (checked.file.size > 1024 * 1024) return { ok: false, error: "O arquivo excede 1 MB." };
    const path = `${target.data}/${randomFileName(checked.file.ext)}`;
    const { error } = await supabase.storage.from("branding").upload(path, checked.file.bytes, { contentType: checked.file.mime });
    if (error) return { ok: false, error: "Falha ao enviar o arquivo." };
    const url = supabase.storage.from("branding").getPublicUrl(path).data.publicUrl;
    await audit(supabase, "branding.uploaded", "site_settings", target.data);
    return { ok: true, message: "Arquivo enviado. Salve a seção para aplicar.", data: { url } };
  });
}

// ============================================================ FAQ
export async function saveFaqAction(id: string | null, input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = faqSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const row = { ...parsed.data, course_id: parsed.data.course_id ?? null };
    const { error } = id ? await supabase.from("faqs").update(row).eq("id", uuidSchema.parse(id)) : await supabase.from("faqs").insert(row);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, id ? "faq.updated" : "faq.created", "faq", id);
    revalidateSite();
    revalidatePath("/admin/configuracoes/faq");
    return { ok: true, message: "Pergunta salva." };
  });
}

export async function deleteFaqAction(id: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const fid = uuidSchema.parse(id);
    const { error } = await supabase.from("faqs").delete().eq("id", fid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "faq.deleted", "faq", fid);
    revalidateSite();
    revalidatePath("/admin/configuracoes/faq");
    return { ok: true, message: "Pergunta excluída." };
  });
}

// ============================================================ Depoimentos (somente reais e autorizados)
export async function saveTestimonialAction(id: string | null, input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const parsed = testimonialSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const { consent_confirmed: _c, ...row } = parsed.data;
    const data = { ...row, course_id: row.course_id ?? null };
    const { error } = id ? await supabase.from("testimonials").update(data).eq("id", uuidSchema.parse(id)) : await supabase.from("testimonials").insert(data);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, id ? "testimonial.updated" : "testimonial.created", "testimonial", id, { consent_confirmed: true });
    revalidateSite();
    revalidatePath("/admin/configuracoes/depoimentos");
    return { ok: true, message: "Depoimento salvo." };
  });
}

export async function deleteTestimonialAction(id: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const tid = uuidSchema.parse(id);
    const { error } = await supabase.from("testimonials").delete().eq("id", tid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "testimonial.deleted", "testimonial", tid);
    revalidateSite();
    revalidatePath("/admin/configuracoes/depoimentos");
    return { ok: true, message: "Depoimento excluído." };
  });
}

// ============================================================ Documentos legais (versionados)
export async function publishLegalDocumentAction(input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase, admin }) => {
    const parsed = legalDocumentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const d = parsed.data;
    const { error: unsetError } = await supabase.from("legal_documents").update({ is_current: false }).eq("kind", d.kind).eq("is_current", true);
    if (unsetError) return { ok: false, error: dbError(unsetError) };
    const { error } = await supabase.from("legal_documents").insert({ ...d, is_current: true, created_by: admin.id });
    if (error) {
      // Restaura a versão anterior como vigente em caso de falha
      const { data: last } = await supabase.from("legal_documents").select("id").eq("kind", d.kind).order("published_at", { ascending: false }).limit(1).maybeSingle();
      if (last) await supabase.from("legal_documents").update({ is_current: true }).eq("id", last.id);
      return { ok: false, error: error.code === "23505" ? "Esta versão já existe. Use outro identificador." : dbError(error) };
    }
    const { data: legal } = await supabase.from("site_settings").select("value").eq("key", "legal").maybeSingle();
    const value = { ...((legal?.value as Record<string, unknown>) ?? {}), [d.kind === "terms" ? "terms_version" : "privacy_version"]: d.version } as NonNullable<Json>;
    await supabase.from("site_settings").upsert({ key: "legal", value, is_public: true, updated_by: admin.id });
    await audit(supabase, "legal.published", "legal_document", d.kind, { version: d.version });
    revalidateSite();
    return { ok: true, message: "Nova versão publicada. Novos cadastros passam a aceitar esta versão." };
  });
}

// ============================================================ Solicitações LGPD/suporte
export async function updatePrivacyRequestAction(id: string, status: string, note: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase, admin }) => {
    const rid = uuidSchema.parse(id);
    const s = z.enum(["open", "in_progress", "resolved", "rejected"]).safeParse(status);
    if (!s.success) return { ok: false, error: "Status inválido." };
    const n = z.string().trim().max(2000).parse(note ?? "");
    const done = s.data === "resolved" || s.data === "rejected";
    const { error } = await supabase
      .from("privacy_requests")
      .update({ status: s.data, resolution_note: n || null, resolved_at: done ? new Date().toISOString() : null, resolved_by: done ? admin.id : null })
      .eq("id", rid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "privacy_request.updated", "privacy_request", rid, { status: s.data });
    revalidatePath("/admin/solicitacoes");
    return { ok: true, message: "Solicitação atualizada." };
  });
}

// ============================================================ Promoções
export async function savePromotionAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string }>> {
  return withAdmin(async ({ supabase }) => {
    const parsed = promotionSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const { items, combo_price, ...d } = parsed.data;
    const isCombo = d.kind === "certificate_combo";
    const row = {
      ...d,
      starts_at: new Date(d.starts_at).toISOString(),
      ends_at: d.ends_at ? new Date(d.ends_at).toISOString() : null,
      combo_quantity: isCombo ? d.combo_quantity ?? null : null,
      combo_price_cents: isCombo ? combo_price : null,
    };
    const query = id
      ? supabase.from("promotions").update(row).eq("id", uuidSchema.parse(id)).select("id").single()
      : supabase.from("promotions").insert(row).select("id").single();
    const { data, error } = await query;
    if (error || !data) return { ok: false, error: dbError(error) };

    // Substitui os itens da promoção; o gatilho validate_promotion_course garante preço promocional < preço original
    await supabase.from("promotion_courses").delete().eq("promotion_id", data.id);
    if (!isCombo && items.length) {
      const target = d.kind === "course_price" ? "course" : "certificate";
      const { error: itemError } = await supabase
        .from("promotion_courses")
        .insert(items.map((it) => ({ promotion_id: data.id, course_id: it.course_id, target_type: target as "course" | "certificate", promotional_price_cents: it.price ?? 0 })));
      if (itemError) {
        await supabase.from("promotions").update({ is_active: false }).eq("id", data.id);
        return { ok: false, error: `${dbError(itemError)} A promoção foi salva como inativa.` };
      }
    }
    await audit(supabase, id ? "promotion.updated" : "promotion.created", "promotion", data.id, { title: d.title, kind: d.kind });
    revalidateSite();
    revalidatePath("/admin/promocoes");
    return { ok: true, message: "Promoção salva.", data: { id: data.id } };
  });
}

export async function setPromotionActiveAction(id: string, active: boolean): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const pid = uuidSchema.parse(id);
    const { error } = await supabase.from("promotions").update({ is_active: active }).eq("id", pid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, active ? "promotion.activated" : "promotion.deactivated", "promotion", pid);
    revalidateSite();
    revalidatePath("/admin/promocoes");
    return { ok: true, message: active ? "Promoção ativada." : "Promoção encerrada." };
  });
}

export async function deletePromotionAction(id: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const pid = uuidSchema.parse(id);
    const { error } = await supabase.from("promotions").delete().eq("id", pid);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "promotion.deleted", "promotion", pid);
    revalidateSite();
    revalidatePath("/admin/promocoes");
    return { ok: true, message: "Promoção excluída." };
  });
}
