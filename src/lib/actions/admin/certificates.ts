"use server";

import { revalidatePath } from "next/cache";
import { reasonSchema, uuidSchema } from "@/lib/validation/admin";
import { type ActionResult } from "../types";
import { dbError, withAdmin } from "./shared";

function revalidateCerts() {
  revalidatePath("/admin/certificados");
  revalidatePath("/admin/alunos", "layout");
  revalidatePath("/aluno/certificados");
}

/** Emissão normal (curso concluído) ou excepcional (antes da conclusão, com justificativa). */
export async function issueCertificateAction(enrollmentId: string, exceptionalReason?: string): Promise<ActionResult<{ id: string }>> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(enrollmentId);
    let reason: string | null = null;
    if (exceptionalReason !== undefined && exceptionalReason !== "") {
      const r = reasonSchema.safeParse(exceptionalReason);
      if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Justificativa inválida." };
      reason = r.data;
    }
    const { data, error } = await supabase.rpc("admin_issue_certificate", { p_enrollment_id: id, p_exceptional_reason: reason ?? undefined });
    if (error || !data) return { ok: false, error: dbError(error) };
    revalidateCerts();
    return { ok: true, message: "Certificado emitido.", data: { id: data } };
  });
}

export async function revokeCertificateAction(certificateId: string, reason: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(certificateId);
    const r = reasonSchema.safeParse(reason);
    if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Informe o motivo." };
    const { error } = await supabase.rpc("admin_revoke_certificate", { p_certificate_id: id, p_reason: r.data });
    if (error) return { ok: false, error: dbError(error) };
    revalidateCerts();
    return { ok: true, message: "Certificado revogado. A validação pública passa a indicar a revogação." };
  });
}

export async function reissueCertificateAction(certificateId: string, reason: string): Promise<ActionResult<{ id: string }>> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(certificateId);
    const r = reasonSchema.safeParse(reason);
    if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Informe o motivo." };
    const { data, error } = await supabase.rpc("admin_reissue_certificate", { p_certificate_id: id, p_reason: r.data });
    if (error || !data) return { ok: false, error: dbError(error) };
    revalidateCerts();
    return { ok: true, message: "Certificado reemitido com novo código. O anterior foi revogado.", data: { id: data } };
  });
}
