"use server";

import { redirect } from "next/navigation";
import { getSiteSettings } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { sha256Hex } from "@/lib/security/tokens";
import { newPasswordSchema } from "@/lib/validation/auth";
import { GENERIC_ERROR, zodFieldErrors, type ActionResult } from "./types";

const INVALID = "Este convite é inválido, expirou ou já foi utilizado. Solicite um novo à equipe.";

export type InvitationPreview = { valid: true; firstName: string } | { valid: false };

/** Valida o token (somente hash é consultado) e devolve dados mínimos para a tela. */
export async function previewInvitation(token: string): Promise<InvitationPreview> {
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return { valid: false };
  if (!(await rateLimit("invite-view", await clientIp(), 30, 600))) return { valid: false };
  const admin = createAdminClient();
  const { data } = await admin
    .from("invitations")
    .select("id, expires_at, used_at, revoked_at, student:profiles(full_name, status)")
    .eq("token_hash", sha256Hex(token))
    .maybeSingle();
  if (!data || data.used_at || data.revoked_at || new Date(data.expires_at) <= new Date() || data.student?.status !== "active") {
    return { valid: false };
  }
  return { valid: true, firstName: data.student.full_name.split(" ")[0] ?? "" };
}

export async function acceptInvitationAction(
  token: string,
  input: { password?: string; confirmPassword?: string; acceptTerms?: boolean; acceptPrivacy?: boolean },
): Promise<ActionResult> {
  if (!(await rateLimit("invite-accept", await clientIp(), 10, 600))) {
    return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  }
  const parsed = newPasswordSchema.safeParse({ password: input.password, confirmPassword: input.confirmPassword });
  if (!parsed.success) return { ok: false, error: "Verifique a senha.", fieldErrors: zodFieldErrors(parsed.error) };
  if (input.acceptTerms !== true || input.acceptPrivacy !== true) {
    return { ok: false, error: "É necessário aceitar os termos de uso e a política de privacidade." };
  }
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) return { ok: false, error: INVALID };

  const admin = createAdminClient();
  const tokenHash = sha256Hex(token);
  // consume_invitation valida prazo/uso/revogação com bloqueio de linha e matricula nos cursos pré-selecionados
  const { data: studentId, error: consumeError } = await admin.rpc("consume_invitation", { p_token_hash: tokenHash });
  if (consumeError || !studentId) return { ok: false, error: INVALID };

  const { data: authUser, error: userError } = await admin.auth.admin.getUserById(studentId);
  if (userError || !authUser.user?.email) return { ok: false, error: GENERIC_ERROR };

  const { error: pwError } = await admin.auth.admin.updateUserById(studentId, { password: parsed.data.password });
  if (pwError) return { ok: false, error: pwError.code === "weak_password" ? "Escolha uma senha mais forte." : GENERIC_ERROR };

  const { legal } = await getSiteSettings();
  await Promise.all([
    admin.from("account_security").update({ must_change_password: false, temporary_credentials_expires_at: null }).eq("user_id", studentId),
    admin
      .from("profiles")
      .update({ terms_accepted_at: new Date().toISOString(), terms_version: legal.terms_version, privacy_version: legal.privacy_version })
      .eq("id", studentId),
  ]);

  const supabase = await createClient();
  await supabase.auth.signOut();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email: authUser.user.email, password: parsed.data.password });
  if (signInError) redirect("/login");
  redirect("/aluno");
}
