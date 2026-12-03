import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SessionUser = {
  id: string;
  email: string | null;
  fullName: string;
  username: string;
  status: "active" | "inactive";
  isAdmin: boolean;
  mustChangePassword: boolean;
  usesInternalEmail: boolean;
  termsAccepted: boolean;
  avatarUrl: string | null;
};

/**
 * Lê o usuário atual validando o JWT no servidor (getUser consulta o Auth).
 * Papel e status vêm de tabelas protegidas — nunca de user_metadata.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return null;

  const [{ data: profile }, { data: roles }, { data: security }] = await Promise.all([
    supabase.from("profiles").select("full_name, username, status, avatar_url, terms_accepted_at").eq("id", auth.user.id).maybeSingle(),
    supabase.from("user_roles").select("role").eq("user_id", auth.user.id),
    supabase.from("account_security").select("must_change_password, uses_internal_email").eq("user_id", auth.user.id).maybeSingle(),
  ]);
  if (!profile) return null;

  const internal = security?.uses_internal_email ?? false;
  return {
    id: auth.user.id,
    email: internal ? null : auth.user.email ?? null,
    fullName: profile.full_name,
    username: profile.username,
    status: profile.status,
    isAdmin: (roles ?? []).some((r) => r.role === "admin"),
    mustChangePassword: security?.must_change_password ?? false,
    usesInternalEmail: internal,
    termsAccepted: !!profile.terms_accepted_at,
    avatarUrl: profile.avatar_url,
  };
});

/** Área do aluno: exige sessão, conta ativa, senha definitiva e termos aceitos. */
export async function requireStudent(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.status !== "active") redirect("/login?erro=conta-inativa");
  if (user.mustChangePassword || (!user.termsAccepted && !user.isAdmin)) redirect("/primeiro-acesso");
  return user;
}

/** Painel administrativo: exige papel admin ativo. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (!user.isAdmin || user.status !== "active") redirect("/aluno?erro=sem-permissao");
  if (user.mustChangePassword) redirect("/primeiro-acesso");
  return user;
}

/** Para Server Actions: retorna o admin ou lança erro (sem redirect). */
export async function assertAdmin(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user || !user.isAdmin || user.status !== "active" || user.mustChangePassword) {
    throw new Error("FORBIDDEN");
  }
  return user;
}

export function homeFor(user: Pick<SessionUser, "isAdmin">): string {
  return user.isAdmin ? "/admin" : "/aluno";
}

/** Garante que o parâmetro next seja um caminho interno (evita open redirect). */
export function safeNext(next: string | null | undefined, fallback = "/aluno"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
