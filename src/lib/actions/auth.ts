"use server";

import { redirect } from "next/navigation";
import { getSessionUser, homeFor, safeNext } from "@/lib/auth/dal";
import { siteUrl } from "@/lib/env";
import { getSiteSettings } from "@/lib/settings";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { loginSchema, newPasswordSchema, recoverSchema, signUpSchema, usernameSchema } from "@/lib/validation/auth";
import { GENERIC_ERROR, zodFieldErrors, type ActionResult } from "./types";

const INVALID_CREDENTIALS = "E-mail, usuário ou senha inválidos.";
const TOO_MANY = "Muitas tentativas. Aguarde alguns minutos e tente novamente.";

export async function signUpAction(input: unknown, next?: string): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Verifique os campos destacados.", fieldErrors: zodFieldErrors(parsed.error) };
  const ip = await clientIp();
  if (!(await rateLimit("signup-ip", ip, 5, 3600))) return { ok: false, error: TOO_MANY };

  const { legal } = await getSiteSettings();
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${siteUrl}/aluno`,
      // Dados de perfil e aceite declarados pelo próprio usuário. Papel NUNCA vem daqui.
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone ?? null,
        terms_version: legal.terms_version,
        privacy_version: legal.privacy_version,
        // Destino após confirmar o e-mail (pedido de matrícula); validado também no /auth/confirm
        enroll_next: typeof next === "string" && /^\/matricula\/[a-z0-9]+(-[a-z0-9]+)*$/.test(next) ? next : null,
      },
    },
  });
  if (error) {
    if (error.code === "weak_password") return { ok: false, error: "Escolha uma senha mais forte.", fieldErrors: { password: [error.message] } };
    if (error.status === 429) return { ok: false, error: TOO_MANY };
    console.error("signUp error", error.code);
    return { ok: false, error: GENERIC_ERROR };
  }
  // Mensagem idêntica para e-mails novos ou já cadastrados (evita enumeração)
  return { ok: true, message: "Enviamos um link de confirmação para o seu e-mail. Confirme para acessar a área do aluno." };
}

export async function signInAction(input: unknown): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Preencha os campos corretamente.", fieldErrors: zodFieldErrors(parsed.error) };
  const { identifier, password } = parsed.data;
  const ip = await clientIp();
  const [ipOk, idOk] = await Promise.all([
    rateLimit("login-ip", ip, 30, 900),
    rateLimit("login-id", identifier, 8, 900),
  ]);
  if (!ipOk || !idOk) return { ok: false, error: TOO_MANY };

  let email: string | null = null;
  if (identifier.includes("@")) {
    email = identifier.toLowerCase();
  } else {
    const username = usernameSchema.safeParse(identifier);
    if (username.success) {
      // Resolução no servidor com service role; o e-mail nunca é devolvido ao cliente.
      const { data } = await createAdminClient().rpc("resolve_login_identifier", { p_username: username.data });
      email = data?.[0]?.email ?? null;
    }
  }
  if (!email) return { ok: false, error: INVALID_CREDENTIALS };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return { ok: false, error: "Confirme seu e-mail pelo link que enviamos antes de entrar." };
    }
    return { ok: false, error: INVALID_CREDENTIALS };
  }

  const user = await getSessionUser();
  if (!user) {
    await supabase.auth.signOut();
    return { ok: false, error: GENERIC_ERROR };
  }
  if (user.status !== "active") {
    await supabase.auth.signOut();
    return { ok: false, error: "Sua conta está desativada. Fale com a equipe pelo WhatsApp." };
  }
  if (user.mustChangePassword) {
    const { data: sec } = await supabase
      .from("account_security")
      .select("temporary_credentials_expires_at")
      .eq("user_id", user.id)
      .maybeSingle();
    if (sec?.temporary_credentials_expires_at && new Date(sec.temporary_credentials_expires_at) < new Date()) {
      await supabase.auth.signOut();
      return { ok: false, error: "Suas credenciais temporárias expiraram. Solicite novas credenciais à equipe." };
    }
    redirect("/primeiro-acesso");
  }
  if (!user.termsAccepted && !user.isAdmin) redirect("/primeiro-acesso");
  redirect(safeNext(parsed.data.next, homeFor(user)));
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function requestPasswordResetAction(input: unknown): Promise<ActionResult> {
  const parsed = recoverSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Informe um e-mail válido.", fieldErrors: zodFieldErrors(parsed.error) };
  const ip = await clientIp();
  const [ipOk, idOk] = await Promise.all([rateLimit("recover-ip", ip, 10, 3600), rateLimit("recover-id", parsed.data.email, 3, 3600)]);
  if (!ipOk || !idOk) return { ok: false, error: TOO_MANY };
  if (!parsed.data.email.endsWith("@accounts.invalid")) {
    const supabase = await createClient();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, { redirectTo: `${siteUrl}/redefinir-senha` });
    if (error && error.status !== 429) console.error("reset error", error.code);
  }
  return { ok: true, message: "Se houver uma conta com este e-mail, você receberá um link para criar uma nova senha." };
}

/** Define nova senha para quem chegou pelo link de recuperação/convite (sessão já estabelecida). */
export async function updatePasswordAction(input: unknown): Promise<ActionResult> {
  const parsed = newPasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sua sessão expirou. Solicite um novo link." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return { ok: false, error: "A nova senha deve ser diferente da anterior.", fieldErrors: { password: ["Use uma senha diferente da atual."] } };
    if (error.code === "weak_password") return { ok: false, error: "Escolha uma senha mais forte." };
    return { ok: false, error: GENERIC_ERROR };
  }
  await createAdminClient()
    .from("account_security")
    .update({ must_change_password: false, temporary_credentials_expires_at: null })
    .eq("user_id", user.id);
  return { ok: true, message: "Senha atualizada com sucesso." };
}

/** Primeiro acesso: troca obrigatória de senha e/ou aceite dos termos vigentes. */
export async function completeFirstAccessAction(input: {
  password?: string;
  confirmPassword?: string;
  acceptTerms?: boolean;
  acceptPrivacy?: boolean;
}): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sua sessão expirou. Entre novamente." };
  const supabase = await createClient();

  if (user.mustChangePassword) {
    const parsed = newPasswordSchema.safeParse({ password: input.password, confirmPassword: input.confirmPassword });
    if (!parsed.success) return { ok: false, error: "Verifique a nova senha.", fieldErrors: zodFieldErrors(parsed.error) };
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) {
      if (error.code === "same_password") return { ok: false, error: "A nova senha deve ser diferente da senha temporária.", fieldErrors: { password: ["Use uma senha diferente da temporária."] } };
      return { ok: false, error: GENERIC_ERROR };
    }
    const { error: secError } = await createAdminClient()
      .from("account_security")
      .update({ must_change_password: false, temporary_credentials_expires_at: null })
      .eq("user_id", user.id);
    if (secError) return { ok: false, error: GENERIC_ERROR };
    await createAdminClient().from("audit_logs").insert({ actor_id: user.id, action: "account.first_password_set", entity_type: "profile", entity_id: user.id });
  }

  if (!user.termsAccepted && !user.isAdmin) {
    if (input.acceptTerms !== true || input.acceptPrivacy !== true) {
      return { ok: false, error: "É necessário aceitar os termos de uso e a política de privacidade.", fieldErrors: { acceptTerms: ["Obrigatório"] } };
    }
    const { legal } = await getSiteSettings();
    const { error } = await supabase.rpc("accept_legal_terms", { p_terms_version: legal.terms_version, p_privacy_version: legal.privacy_version });
    if (error) return { ok: false, error: GENERIC_ERROR };
  }
  redirect(homeFor(user));
}
