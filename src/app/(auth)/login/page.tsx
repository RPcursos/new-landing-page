import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GoogleButton } from "@/components/auth/google-button";
import { LoginForm } from "@/components/auth/login-form";
import { FormAlert } from "@/components/shared/form-field";
import { getSessionUser, homeFor, safeNext } from "@/lib/auth/dal";
import { googleAuthEnabled } from "@/lib/env";

export const metadata: Metadata = { title: "Entrar" };

const MESSAGES: Record<string, string> = {
  "link-invalido": "O link é inválido ou expirou. Solicite um novo.",
  "conta-inativa": "Sua conta está desativada. Fale com a equipe.",
  oauth: "Não foi possível concluir o login com Google.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next, "") : "";
  const user = await getSessionUser();
  if (user && user.status === "active") redirect(next || homeFor(user));
  const erro = typeof sp.erro === "string" ? MESSAGES[sp.erro] : undefined;

  return (
    <div>
      <h1 className="text-3xl font-bold">Entrar</h1>
      <p className="mt-2 text-muted-foreground">Acesse a área do aluno com seu e-mail ou nome de usuário.</p>
      <div className="mt-8 space-y-6">
        {erro ? <FormAlert>{erro}</FormAlert> : null}
        {googleAuthEnabled ? (
          <>
            <GoogleButton label="Entrar com Google" next={next || "/aluno"} />
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" /></div>
          </>
        ) : null}
        <LoginForm next={next || undefined} />
        <p className="text-center text-sm text-muted-foreground">
          Ainda não tem conta? <Link href={`/cadastro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-brand-green-700 hover:underline">Criar conta gratuita</Link>
        </p>
      </div>
    </div>
  );
}
