"use server";

import { revalidatePath } from "next/cache";
import { enrollmentSchema, reasonSchema, uuidSchema } from "@/lib/validation/admin";
import { z } from "zod";
import { zodFieldErrors, type ActionResult } from "../types";
import { audit, dbError, withAdmin } from "./shared";

function revalidateEnrollment(studentId?: string) {
  revalidatePath("/admin/matriculas");
  if (studentId) revalidatePath(`/admin/alunos/${studentId}`);
  revalidatePath("/aluno", "layout");
}

/** Matrícula manual (após confirmação comercial). Não depende do clique no WhatsApp. */
export async function createEnrollmentAction(input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase, admin }) => {
    const parsed = enrollmentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const d = parsed.data;
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", d.student_id);
    if (!roles?.some((r) => r.role === "student")) return { ok: false, error: "Aluno não encontrado." };
    const { data: course } = await supabase.from("courses").select("status").eq("id", d.course_id).single();
    if (!course || course.status === "archived") return { ok: false, error: "Curso arquivado ou inexistente." };
    const expires = d.expires_at ? new Date(`${d.expires_at}T23:59:59-03:00`).toISOString() : null;
    if (expires && new Date(expires) <= new Date()) return { ok: false, error: "A data de expiração deve ser futura.", fieldErrors: { expires_at: ["Use uma data futura."] } };
    const { error } = await supabase.from("enrollments").insert({
      student_id: d.student_id,
      course_id: d.course_id,
      status: "active",
      source: "admin",
      expires_at: expires,
      commercial_confirmation: d.commercial_confirmation,
      created_by: admin.id,
    });
    if (error) return { ok: false, error: dbError(error) };
    revalidateEnrollment(d.student_id);
    return { ok: true, message: "Matrícula criada e acesso liberado." };
  });
}

export async function setEnrollmentStatusAction(enrollmentId: string, status: string, reason: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(enrollmentId);
    const s = z.enum(["active", "suspended", "revoked", "expired"]).safeParse(status);
    const r = reasonSchema.safeParse(reason);
    if (!s.success) return { ok: false, error: "Status inválido." };
    if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Informe a justificativa." };
    const { data: current } = await supabase.from("enrollments").select("status, progress_percent, expires_at").eq("id", id).single();
    if (!current) return { ok: false, error: "Matrícula não encontrada." };
    const patch: { status: typeof s.data; expires_at?: null } = { status: s.data };
    // Reativar matrícula concluída mantém o status de concluída; expiração vencida é removida ao reativar
    if (s.data === "active" && Number(current.progress_percent) >= 100) patch.status = "completed" as never;
    if (s.data === "active" && current.expires_at && new Date(current.expires_at) <= new Date()) patch.expires_at = null;
    const { data, error } = await supabase.from("enrollments").update(patch).eq("id", id).select("student_id").single();
    if (error || !data) return { ok: false, error: dbError(error) };
    await audit(supabase, "enrollment.status_changed", "enrollment", id, { from: current.status, to: patch.status, reason: r.data });
    revalidateEnrollment(data.student_id);
    return { ok: true, message: "Matrícula atualizada." };
  });
}

export async function setEnrollmentExpiryAction(enrollmentId: string, date: string | null): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(enrollmentId);
    const parsed = z.union([z.iso.date(), z.null(), z.literal("")]).safeParse(date);
    if (!parsed.success) return { ok: false, error: "Data inválida." };
    const expires = parsed.data ? new Date(`${parsed.data}T23:59:59-03:00`).toISOString() : null;
    const { data, error } = await supabase.from("enrollments").update({ expires_at: expires }).eq("id", id).select("student_id").single();
    if (error || !data) return { ok: false, error: dbError(error) };
    revalidateEnrollment(data.student_id);
    return { ok: true, message: expires ? "Validade atualizada." : "Validade removida (acesso sem prazo)." };
  });
}

/** Correção administrativa de progresso — exige justificativa e fica auditada. */
export async function setLessonProgressAdminAction(enrollmentId: string, lessonId: string, completed: boolean, reason: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const eid = uuidSchema.parse(enrollmentId);
    const lid = uuidSchema.parse(lessonId);
    const r = reasonSchema.safeParse(reason);
    if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Informe a justificativa." };
    const { error } = await supabase.rpc("admin_set_lesson_progress", { p_enrollment_id: eid, p_lesson_id: lid, p_completed: completed, p_reason: r.data });
    if (error) return { ok: false, error: dbError(error) };
    const { data } = await supabase.from("enrollments").select("student_id").eq("id", eid).single();
    revalidateEnrollment(data?.student_id);
    return { ok: true, message: "Progresso corrigido." };
  });
}

// ============================================================ Pedidos de matrícula
function revalidateRequests() {
  revalidatePath("/admin", "layout");
  revalidatePath("/aluno", "layout");
}

/** Pagamento confirmado: cria a matrícula (ou reaproveita a ativa) e libera o acesso. */
export async function approveEnrollmentRequestAction(requestId: string, note: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(requestId);
    const n = z.string().trim().max(500, "Use no máximo 500 caracteres.").safeParse(note ?? "");
    if (!n.success) return { ok: false, error: n.error.issues[0]?.message ?? "Observação inválida." };
    const { error } = await supabase.rpc("admin_approve_enrollment_request", { p_request_id: id, p_note: n.data || undefined });
    if (error) return { ok: false, error: dbError(error) };
    revalidateRequests();
    return { ok: true, message: "Acesso liberado. Avise o aluno pelo WhatsApp." };
  });
}

export async function rejectEnrollmentRequestAction(requestId: string, reason: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(requestId);
    const r = reasonSchema.safeParse(reason);
    if (!r.success) return { ok: false, error: r.error.issues[0]?.message ?? "Informe o motivo." };
    const { error } = await supabase.rpc("admin_reject_enrollment_request", { p_request_id: id, p_reason: r.data });
    if (error) return { ok: false, error: dbError(error) };
    revalidateRequests();
    return { ok: true, message: "Pedido recusado." };
  });
}
