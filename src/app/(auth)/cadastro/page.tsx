import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GoogleButton } from "@/components/auth/google-button";
import { SignUpForm } from "@/components/auth/signup-form";
import { getSessionUser, homeFor, safeNext } from "@/lib/auth/dal";
import { googleAuthEnabled } from "@/lib/env";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage({ searchParams }: PageProps<"/cadastro">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNext(sp.next, "") : "";
  const user = await getSessionUser();
  if (user) redirect(next || homeFor(user));
  return (
    <div>
      <h1 className="text-3xl font-bold">Criar conta</h1>
      <p className="mt-2 text-muted-foreground">Crie sua conta para acessar os seus cursos e acompanhar o seu progresso.</p>
      <div className="mt-8 space-y-6">
        {googleAuthEnabled ? (
          <>
            <GoogleButton label="Criar conta com Google" next={next || "/aluno"} />
            <p className="text-xs text-muted-foreground">Ao continuar com Google, você deverá aceitar os termos de uso e a política de privacidade no primeiro acesso.</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" /></div>
          </>
        ) : null}
        <SignUpForm next={next || undefined} />
        <p className="text-center text-sm text-muted-foreground">
          Já tem conta? <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-semibold text-brand-green-700 hover:underline">Entrar</Link>
        </p>
      </div>
    </div>
  );
}
