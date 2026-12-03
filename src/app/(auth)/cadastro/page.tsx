import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { GoogleButton } from "@/components/auth/google-button";
import { SignUpForm } from "@/components/auth/signup-form";
import { getSessionUser, homeFor } from "@/lib/auth/dal";
import { googleAuthEnabled } from "@/lib/env";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage() {
  const user = await getSessionUser();
  if (user) redirect(homeFor(user));
  return (
    <div>
      <h1 className="text-3xl font-bold">Criar conta</h1>
      <p className="mt-2 text-muted-foreground">Cadastre-se gratuitamente para se inscrever nos cursos e acompanhar seu progresso.</p>
      <div className="mt-8 space-y-6">
        {googleAuthEnabled ? (
          <>
            <GoogleButton label="Criar conta com Google" />
            <p className="text-xs text-muted-foreground">Ao continuar com Google, você deverá aceitar os termos de uso e a política de privacidade no primeiro acesso.</p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border" /> ou <span className="h-px flex-1 bg-border" /></div>
          </>
        ) : null}
        <SignUpForm />
        <p className="text-center text-sm text-muted-foreground">
          Já tem conta? <Link href="/login" className="font-semibold text-brand-green-700 hover:underline">Entrar</Link>
        </p>
      </div>
    </div>
  );
}
