import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

/** Retorno do OAuth (Google) com fluxo PKCE. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"), "/aluno");
  const oauthError = searchParams.get("error_description") ?? searchParams.get("error");

  if (oauthError) {
    // Ex.: identidade Google já vinculada a outra conta
    const url = new URL(next.startsWith("/aluno/perfil") ? "/aluno/perfil" : "/login", origin);
    url.searchParams.set("erro", "oauth");
    return NextResponse.redirect(url);
  }
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, origin));
  }
  return NextResponse.redirect(new URL("/login?erro=link-invalido", origin));
}
