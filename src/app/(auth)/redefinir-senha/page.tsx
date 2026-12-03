import type { Metadata } from "next";
import Link from "next/link";
import { NewPasswordForm } from "@/components/auth/new-password-form";
import { FormAlert } from "@/components/shared/form-field";
import { getSessionUser, homeFor } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Definir nova senha" };

export default async function ResetPasswordPage() {
  const user = await getSessionUser();
  return (
    <div>
      <h1 className="text-3xl font-bold">Definir nova senha</h1>
      {user ? (
        <>
          <p className="mt-2 text-muted-foreground">Olá, {user.fullName.split(" ")[0]}. Escolha uma nova senha para sua conta.</p>
          <div className="mt-8"><NewPasswordForm redirectTo={homeFor(user)} /></div>
        </>
      ) : (
        <div className="mt-8 space-y-4">
          <FormAlert>O link de redefinição é inválido ou expirou.</FormAlert>
          <Link href="/recuperar-senha" className="text-sm font-semibold text-brand-green-700 hover:underline">Solicitar um novo link</Link>
        </div>
      )}
    </div>
  );
}
