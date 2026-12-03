import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const ALLOWED: EmailOtpType[] = ["email", "signup", "invite", "recovery", "email_change"];

/** Links dos e-mails do Supabase (confirmação, convite, recuperação, troca de e-mail) via token_hash. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"), "/aluno");

  if (tokenHash && type && ALLOWED.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      const url = new URL(next, origin);
      if (type === "email_change") url.searchParams.set("sucesso", "email-vinculado");
      return NextResponse.redirect(url);
    }
  }
  return NextResponse.redirect(new URL("/login?erro=link-invalido", origin));
}
