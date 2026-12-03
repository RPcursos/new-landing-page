"use server";

import { revalidatePath } from "next/cache";
import { siteUrl } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { generateInviteToken, generateTemporaryPassword, makeInternalEmail, sha256Hex } from "@/lib/security/tokens";
import { createStudentSchema, noteSchema, updateStudentSchema, uuidSchema } from "@/lib/validation/admin";
import { z } from "zod";
import { GENERIC_ERROR, zodFieldErrors, type ActionResult } from "../types";
import { audit, dbError, withAdmin } from "./shared";

/**
 * Resultado exibido UMA única vez ao administrador. A senha temporária e o token
 * do convite não são persistidos em texto puro (somente o hash do token) nem
 * registrados em logs ou na auditoria.
 */
export type CreatedStudent = {
  studentId: string;
  username: string;
  mode: "invite-link" | "invite-email" | "credentials";
  inviteUrl?: string;
  temporaryPassword?: string;
  expiresAt?: string;
};

type Supa = Parameters<Parameters<typeof withAdmin>[0]>[0]["supabase"];

async function ensureStudentTarget(supabase: Supa, studentId: string) {
  const id = uuidSchema.parse(studentId);
  const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", id);
  if (!roles?.length) throw new Error("NOT_FOUND");
  if (roles.some((r) => r.role === "admin")) throw new Error("TARGET_IS_ADMIN");
  return id;
}

async function enrollCourses(supabase: Supa, adminId: string, studentId: string, courseIds: string[], source: "admin" | "invitation", confirmation: string | null) {
  if (!courseIds.length) return;
  const rows = courseIds.map((course_id) => ({
    student_id: studentId,
    course_id,
    source,
    status: "active" as const,
    created_by: adminId,
    commercial_confirmation: confirmation,
  }));
  const { error } = await supabase.from("enrollments").upsert(rows, { onConflict: "student_id,course_id", ignoreDuplicates: true });
  if (error) throw error;
}

async function createInvitation(supabase: Supa, adminId: string, studentId: string, courseIds: string[], days: number) {
  const token = generateInviteToken();
  const expiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
  // Convites anteriores ainda pendentes são revogados (somente um link válido por vez)
  await supabase.from("invitations").update({ revoked_at: new Date().toISOString() }).eq("student_id", studentId).is("used_at", null).is("revoked_at", null);
  const { data, error } = await supabase
    .from("invitations")
    .insert({ student_id: studentId, token_hash: sha256Hex(token), expires_at: expiresAt, created_by: adminId })
    .select("id")
    .single();
  if (error || !data) throw error ?? new Error("invite");
  if (courseIds.length) {
    await supabase.from("invitation_courses").insert(courseIds.map((course_id) => ({ invitation_id: data.id, course_id })));
  }
  return { id: data.id, url: `${siteUrl}/convite/${token}`, expiresAt };
}

export async function createStudentAction(input: unknown): Promise<ActionResult<CreatedStudent>> {
  return withAdmin(async ({ supabase, admin }) => {
    const parsed = createStudentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const d = parsed.data;
    const service = createAdminClient();

    if (d.username) {
      const { count } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("username", d.username);
      if (count) return { ok: false, error: "Este nome de usuário já está em uso.", fieldErrors: { username: ["Este nome de usuário já está em uso."] } };
    }

    let userId: string;
    let temporaryPassword: string | undefined;
    let expiresAt: string | undefined;
    const mode: CreatedStudent["mode"] = d.mode === "credentials" ? "credentials" : d.send_email ? "invite-email" : "invite-link";

    if (mode === "invite-email") {
      // O próprio Supabase envia o convite; o e-mail é confirmado quando o aluno clica no link.
      const { data, error } = await service.auth.admin.inviteUserByEmail(d.email!, {
        data: { full_name: d.full_name, phone: d.phone ?? null },
        redirectTo: `${siteUrl}/redefinir-senha`,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.code === "email_exists" ? "Já existe uma conta com este e-mail." : "Não foi possível enviar o convite. Verifique a configuração de e-mail (SMTP)." };
      }
      userId = data.user.id;
      if (d.username) await service.from("profiles").update({ username: d.username }).eq("id", userId);
    } else {
      const isCredentials = mode === "credentials";
      temporaryPassword = isCredentials ? generateTemporaryPassword() : undefined;
      expiresAt = isCredentials ? new Date(Date.now() + d.expires_in_days * 86_400_000).toISOString() : undefined;
      // Sem e-mail real: identificador interno em domínio reservado (.invalid), nunca exibido nem usado para envio.
      const { data, error } = await service.auth.admin.createUser({
        email: makeInternalEmail(),
        email_confirm: true,
        password: temporaryPassword,
        user_metadata: { full_name: d.full_name, phone: d.phone ?? null },
        app_metadata: {
          ...(d.username ? { username: d.username } : {}),
          must_change_password: isCredentials,
          ...(expiresAt ? { temporary_credentials_expires_at: expiresAt } : {}),
        },
      });
      if (error || !data.user) return { ok: false, error: GENERIC_ERROR };
      userId = data.user.id;
      // O GoTrue grava app_metadata depois do INSERT (o gatilho não o enxerga):
      // os sinalizadores de segurança e o username são aplicados explicitamente aqui.
      const { error: secError } = await service
        .from("account_security")
        .update({ must_change_password: isCredentials, temporary_credentials_expires_at: expiresAt ?? null, uses_internal_email: true })
        .eq("user_id", userId);
      if (secError) {
        await service.auth.admin.deleteUser(userId);
        return { ok: false, error: GENERIC_ERROR };
      }
      if (d.username) {
        const { error: unError } = await service.from("profiles").update({ username: d.username }).eq("id", userId);
        if (unError) {
          await service.auth.admin.deleteUser(userId);
          return { ok: false, error: dbError(unError) };
        }
      }
    }

    await enrollCourses(supabase, admin.id, userId, d.course_ids, mode === "credentials" ? "admin" : "invitation", d.commercial_confirmation);

    let inviteUrl: string | undefined;
    if (mode === "invite-link") {
      const inv = await createInvitation(supabase, admin.id, userId, d.course_ids, d.expires_in_days);
      inviteUrl = inv.url;
      expiresAt = inv.expiresAt;
    }

    const { data: profile } = await supabase.from("profiles").select("username").eq("id", userId).single();
    await audit(supabase, "student.created", "student", userId, { mode, courses: d.course_ids.length });
    revalidatePath("/admin/alunos");
    return {
      ok: true,
      message: "Aluno cadastrado.",
      data: { studentId: userId, username: profile?.username ?? "", mode, inviteUrl, temporaryPassword, expiresAt },
    };
  });
}

export async function updateStudentAction(studentId: string, input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = await ensureStudentTarget(supabase, studentId);
    const parsed = updateStudentSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
    const { error } = await supabase.from("profiles").update({ ...parsed.data, phone: parsed.data.phone ?? null }).eq("id", id);
    if (error) return { ok: false, error: dbError(error) };
    await audit(supabase, "student.updated", "student", id, { fields: Object.keys(parsed.data) });
    revalidatePath(`/admin/alunos/${id}`);
    return { ok: true, message: "Dados atualizados. Certificados já emitidos não são alterados; reemita se necessário." };
  });
}

export async function setStudentStatusAction(studentId: string, status: "active" | "inactive"): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = await ensureStudentTarget(supabase, studentId);
    z.enum(["active", "inactive"]).parse(status);
    const { error } = await supabase.from("profiles").update({ status }).eq("id", id);
    if (error) return { ok: false, error: dbError(error) };
    // Bloqueia também a renovação de sessão no Auth
    await createAdminClient().auth.admin.updateUserById(id, { ban_duration: status === "inactive" ? "876000h" : "none" });
    await audit(supabase, status === "inactive" ? "student.deactivated" : "student.activated", "student", id);
    revalidatePath(`/admin/alunos/${id}`);
    revalidatePath("/admin/alunos");
    return { ok: true, message: status === "inactive" ? "Aluno desativado." : "Aluno reativado." };
  });
}

/** Gera novo convite por link (revoga os anteriores). */
export async function resendInvitationAction(studentId: string, courseIds: string[] = []): Promise<ActionResult<{ inviteUrl: string; expiresAt: string }>> {
  return withAdmin(async ({ supabase, admin }) => {
    const id = await ensureStudentTarget(supabase, studentId);
    const courses = z.array(uuidSchema).max(50).parse(courseIds);
    const { data: account } = await supabase.rpc("admin_get_student_account", { p_student_id: id }).single();
    if (account && !account.uses_internal_email) {
      return { ok: false, error: "Este aluno possui e-mail próprio. Use “Enviar recuperação de senha”." };
    }
    const inv = await createInvitation(supabase, admin.id, id, courses, 7);
    await audit(supabase, "invitation.created", "invitation", inv.id, { student_id: id });
    revalidatePath(`/admin/alunos/${id}`);
    revalidatePath("/admin/convites");
    return { ok: true, message: "Novo convite gerado. O anterior foi revogado.", data: { inviteUrl: inv.url, expiresAt: inv.expiresAt } };
  });
}

export async function revokeInvitationAction(invitationId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = uuidSchema.parse(invitationId);
    const { data, error } = await supabase
      .from("invitations")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", id)
      .is("used_at", null)
      .is("revoked_at", null)
      .select("student_id")
      .maybeSingle();
    if (error) return { ok: false, error: dbError(error) };
    if (!data) return { ok: false, error: "Convite já utilizado ou revogado." };
    await audit(supabase, "invitation.revoked", "invitation", id);
    revalidatePath("/admin/convites");
    revalidatePath(`/admin/alunos/${data.student_id}`);
    return { ok: true, message: "Convite revogado." };
  });
}

/** Novas credenciais temporárias (exibidas uma única vez). */
export async function resetTemporaryCredentialsAction(studentId: string): Promise<ActionResult<{ username: string; temporaryPassword: string; expiresAt: string }>> {
  return withAdmin(async ({ supabase }) => {
    const id = await ensureStudentTarget(supabase, studentId);
    const temporaryPassword = generateTemporaryPassword();
    const expiresAt = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const service = createAdminClient();
    const { error } = await service.auth.admin.updateUserById(id, { password: temporaryPassword });
    if (error) return { ok: false, error: GENERIC_ERROR };
    await service.from("account_security").update({ must_change_password: true, temporary_credentials_expires_at: expiresAt }).eq("user_id", id);
    // Encerra sessões ativas: o aluno precisa entrar com as novas credenciais
    await service.auth.admin.signOut(id, "global").catch(() => undefined);
    const { data: profile } = await supabase.from("profiles").select("username").eq("id", id).single();
    await audit(supabase, "student.temporary_credentials_reset", "student", id);
    revalidatePath(`/admin/alunos/${id}`);
    return { ok: true, message: "Novas credenciais geradas.", data: { username: profile?.username ?? "", temporaryPassword, expiresAt } };
  });
}

export async function sendPasswordRecoveryAction(studentId: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = await ensureStudentTarget(supabase, studentId);
    const { data: account } = await supabase.rpc("admin_get_student_account", { p_student_id: id }).single();
    if (!account?.email) return { ok: false, error: "Aluno sem e-mail vinculado. Gere novas credenciais temporárias ou um convite." };
    const { error } = await createAdminClient().auth.resetPasswordForEmail(account.email, { redirectTo: `${siteUrl}/redefinir-senha` });
    if (error) return { ok: false, error: "Não foi possível enviar o e-mail. Verifique a configuração SMTP." };
    await audit(supabase, "student.recovery_sent", "student", id);
    return { ok: true, message: "E-mail de recuperação enviado." };
  });
}

export async function addStudentNoteAction(studentId: string, input: unknown): Promise<ActionResult> {
  return withAdmin(async ({ supabase, admin }) => {
    const id = await ensureStudentTarget(supabase, studentId);
    const parsed = noteSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Escreva a anotação.", fieldErrors: zodFieldErrors(parsed.error) };
    const { error } = await supabase.from("student_notes").insert({ student_id: id, author_id: admin.id, content: parsed.data.content });
    if (error) return { ok: false, error: dbError(error) };
    revalidatePath(`/admin/alunos/${id}`);
    return { ok: true, message: "Anotação registrada." };
  });
}

/** Exclusão de conta (LGPD). Bloqueada se houver certificados emitidos (precisam permanecer verificáveis). */
export async function deleteStudentAction(studentId: string, confirmation: string): Promise<ActionResult> {
  return withAdmin(async ({ supabase }) => {
    const id = await ensureStudentTarget(supabase, studentId);
    if (confirmation !== "EXCLUIR") return { ok: false, error: "Digite EXCLUIR para confirmar." };
    const { count } = await supabase.from("certificates").select("id", { count: "exact", head: true }).eq("student_id", id);
    if ((count ?? 0) > 0) {
      return { ok: false, error: "O aluno possui certificados registrados. Desative a conta; os certificados precisam permanecer verificáveis." };
    }
    await audit(supabase, "student.deleted", "student", id);
    const { error } = await createAdminClient().auth.admin.deleteUser(id);
    if (error) return { ok: false, error: GENERIC_ERROR };
    revalidatePath("/admin/alunos");
    return { ok: true, message: "Conta excluída." };
  });
}
