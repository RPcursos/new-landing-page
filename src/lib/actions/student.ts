"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/dal";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { isInternalEmail } from "@/lib/security/tokens";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";
import { changePasswordSchema, enrollmentRequestSchema, linkEmailSchema, privacyRequestSchema, profileSchema } from "@/lib/validation/student";
import { z } from "zod";
import { GENERIC_ERROR, zodFieldErrors, type ActionResult } from "./types";

const uuid = z.uuid();

/** Inscrição gratuita (a função SQL só aceita cursos gratuitos, publicados e com autoinscrição). */
export async function enrollSelfAction(courseId: string, courseSlug: string): Promise<ActionResult> {
  if (!uuid.safeParse(courseId).success) return { ok: false, error: "Curso inválido." };
  const slug = courseSlug.replace(/[^a-z0-9-]/g, "");
  const user = await getSessionUser();
  if (!user) redirect(`/cadastro?next=${encodeURIComponent(`/cursos/${slug}`)}`);
  if (user.mustChangePassword || !user.termsAccepted) redirect("/primeiro-acesso");
  const supabase = await createClient();
  const { error } = await supabase.rpc("enroll_self", { p_course_id: courseId });
  if (error) return { ok: false, error: error.code === "42501" ? error.message : GENERIC_ERROR };
  revalidatePath("/aluno", "layout");
  redirect(`/aluno/cursos/${slug}`);
}

export async function setLessonCompletionAction(lessonId: string, completed: boolean): Promise<ActionResult<{ progress: number; status: string }>> {
  if (!uuid.safeParse(lessonId).success) return { ok: false, error: "Aula inválida." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_lesson_completion", { p_lesson_id: lessonId, p_completed: completed });
  if (error) return { ok: false, error: error.code === "42501" ? "Você não tem acesso a esta aula." : GENERIC_ERROR };
  const result = data as { progress_percent: number; status: string };
  revalidatePath("/aluno", "layout");
  return { ok: true, data: { progress: Number(result.progress_percent), status: result.status } };
}

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: parsed.data.fullName, phone: parsed.data.phone ?? null })
    .eq("id", user.id);
  if (error) {
    // O banco bloqueia troca de nome quando há certificado emitido (trigger guard_profile_update)
    if (error.code === "42501") return { ok: false, error: error.message };
    return { ok: false, error: GENERIC_ERROR };
  }
  revalidatePath("/aluno", "layout");
  return { ok: true, message: "Dados atualizados." };
}

export async function changePasswordAction(input: unknown): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const parsed = changePasswordSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
  if (!(await rateLimit("change-pw", user.id, 5, 900))) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  const email = auth.user?.email;
  if (!email) return { ok: false, error: GENERIC_ERROR };
  // Confirma a senha atual antes de trocar
  const { error: verifyError } = await supabase.auth.signInWithPassword({ email, password: parsed.data.currentPassword });
  if (verifyError) return { ok: false, error: "Senha atual incorreta.", fieldErrors: { currentPassword: ["Senha atual incorreta."] } };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { ok: false, error: error.code === "same_password" ? "A nova senha deve ser diferente da atual." : GENERIC_ERROR };
  return { ok: true, message: "Senha alterada com sucesso." };
}

/** Vincula (ou troca) o e-mail. O Supabase envia um link de confirmação para o novo endereço. */
export async function linkEmailAction(input: unknown): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const parsed = linkEmailSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Informe um e-mail válido.", fieldErrors: zodFieldErrors(parsed.error) };
  if (isInternalEmail(parsed.data.email)) return { ok: false, error: "Informe um e-mail válido." };
  if (!(await rateLimit("link-email", `${user.id}:${await clientIp()}`, 3, 3600))) return { ok: false, error: "Muitas tentativas. Aguarde." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ email: parsed.data.email }, { emailRedirectTo: `${siteUrl}/aluno/perfil` });
  if (error) {
    if (error.code === "email_exists") return { ok: false, error: "Não foi possível usar este e-mail. Fale com a equipe se ele for seu." };
    return { ok: false, error: GENERIC_ERROR };
  }
  return { ok: true, message: "Enviamos um link de confirmação para o novo e-mail. O vínculo é concluído após a confirmação." };
}

export async function createPrivacyRequestAction(input: unknown): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "Sessão expirada." };
  const parsed = privacyRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Verifique os campos.", fieldErrors: zodFieldErrors(parsed.error) };
  if (!(await rateLimit("privacy-req", user.id, 5, 86400))) return { ok: false, error: "Limite diário de solicitações atingido." };
  const supabase = await createClient();
  const { error } = await supabase.from("privacy_requests").insert({ user_id: user.id, kind: parsed.data.kind, message: parsed.data.message });
  if (error) return { ok: false, error: GENERIC_ERROR };
  revalidatePath("/aluno/perfil");
  return { ok: true, message: "Solicitação registrada. Nossa equipe responderá em breve." };
}

/** Registra o acesso à aula (retomar de onde parou). Erros são silenciosos. */
export async function touchLessonAction(lessonId: string): Promise<void> {
  if (!uuid.safeParse(lessonId).success) return;
  const supabase = await createClient();
  await supabase.rpc("touch_lesson", { p_lesson_id: lessonId });
}

const courseSlug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);

/** Pedido de matrícula (curso com matrícula pelo WhatsApp). Leva à página do pedido, com PIX e comprovante. */
export async function requestEnrollmentAction(courseId: string, slug: string, input: unknown): Promise<ActionResult> {
  if (!uuid.safeParse(courseId).success || !courseSlug.safeParse(slug).success) return { ok: false, error: "Curso inválido." };
  const parsed = enrollmentRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Verifique o número informado.", fieldErrors: zodFieldErrors(parsed.error) };
  const user = await getSessionUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/matricula/${slug}`)}`);
  if (user.mustChangePassword || !user.termsAccepted) redirect("/primeiro-acesso");
  if (!(await rateLimit("enroll-request", user.id, 20, 3600))) return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("request_enrollment", { p_course_id: courseId, p_phone: parsed.data.phone });
  if (error) {
    if (error.code === "23505") redirect(`/aluno/cursos/${slug}`);
    if (["22023", "P0002", "54000"].includes(error.code ?? "")) return { ok: false, error: error.message };
    console.error("request_enrollment error", error.code);
    return { ok: false, error: GENERIC_ERROR };
  }
  revalidatePath("/aluno", "layout");
  revalidatePath("/admin", "layout");
  redirect(`/aluno/pedidos/${data}`);
}

export async function cancelEnrollmentRequestAction(code: string): Promise<ActionResult> {
  if (!/^PED-[A-Z0-9]{6}$/.test(code)) return { ok: false, error: "Pedido inválido." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("cancel_enrollment_request", { p_code: code });
  if (error) return { ok: false, error: error.code === "P0002" ? error.message : GENERIC_ERROR };
  revalidatePath("/aluno", "layout");
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Pedido cancelado." };
}
