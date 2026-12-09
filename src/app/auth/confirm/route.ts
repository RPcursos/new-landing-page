import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const isEnrollPath = (v: unknown): v is string => typeof v === "string" && /^\/matricula\/[a-z0-9]+(-[a-z0-9]+)*$/.test(v);

const ALLOWED: EmailOtpType[] = ["email", "signup", "invite", "recovery", "email_change"];

/**
 * Links dos e-mails do Supabase (confirmação, convite, recuperação, troca de e-mail).
 *
 * GET não consome o token: leitores de link (prévia do WhatsApp, verificação de
 * segurança do Outlook/Hotmail etc.) abrem o endereço sozinhos e gastariam o link
 * antes da pessoa. O GET leva a /confirmar, que mostra um botão; o token só é
 * validado no POST desse formulário, feito por um clique humano.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const url = new URL("/confirmar", origin);
  for (const key of ["token_hash", "type", "next"]) {
    const value = searchParams.get(key);
    if (value) url.searchParams.set(key, value);
  }
  return NextResponse.redirect(url);
}

export async function POST(request: NextRequest) {
  const { origin } = request.nextUrl;
  // Só aceita o formulário do próprio site (evita login forçado a partir de outro site)
  const from = request.headers.get("origin");
  if (from && from !== origin) return NextResponse.redirect(new URL("/login?erro=link-invalido", origin), 303);

  const form = await request.formData();
  const tokenHash = String(form.get("token_hash") ?? "");
  const type = String(form.get("type") ?? "") as EmailOtpType;
  const next = safeNext(String(form.get("next") ?? ""), "/aluno");

  if (tokenHash && ALLOWED.includes(type)) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      // Quem se cadastrou pelo botão "Quero me matricular" volta para o pedido daquele curso.
      // (Só define o destino do redirecionamento; não é usado para autorização.)
      const enrollNext = data.user?.user_metadata?.enroll_next;
      const target = (type === "signup" || type === "email") && next === "/aluno" && isEnrollPath(enrollNext) ? enrollNext : next;
      const url = new URL(target, origin);
      if (type === "email_change") url.searchParams.set("sucesso", "email-vinculado");
      return NextResponse.redirect(url, 303);
    }
  }
  return NextResponse.redirect(new URL("/login?erro=link-invalido", origin), 303);
}
