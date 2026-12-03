import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { FirstAccessForm } from "@/components/auth/first-access-form";
import { FormAlert } from "@/components/shared/form-field";
import { completeFirstAccessAction } from "@/lib/actions/auth";
import { getSessionUser, homeFor } from "@/lib/auth/dal";

export const metadata: Metadata = { title: "Primeiro acesso" };

export default async function FirstAccessPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const needsPassword = user.mustChangePassword;
  const needsTerms = !user.termsAccepted && !user.isAdmin;
  if (!needsPassword && !needsTerms) redirect(homeFor(user));

  return (
    <div>
      <h1 className="text-3xl font-bold">Primeiro acesso</h1>
      <p className="mt-2 text-muted-foreground">Olá, {user.fullName.split(" ")[0]}! Antes de continuar, conclua as etapas abaixo.</p>
      <div className="mt-8 space-y-6">
        {needsPassword ? (
          <FormAlert tone="info">Por segurança, substitua a senha temporária recebida por uma senha pessoal. O conteúdo dos cursos fica bloqueado até a troca.</FormAlert>
        ) : null}
        <FirstAccessForm needsPassword={needsPassword} needsTerms={needsTerms} submit={completeFirstAccessAction} />
        {user.usesInternalEmail ? (
          <p className="text-sm text-muted-foreground">Depois, recomendamos vincular um e-mail real em <strong>Meu perfil</strong> para poder recuperar sua senha.</p>
        ) : null}
      </div>
    </div>
  );
}
