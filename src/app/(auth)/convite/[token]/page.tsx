import type { Metadata } from "next";
import Link from "next/link";
import { FirstAccessForm } from "@/components/auth/first-access-form";
import { FormAlert } from "@/components/shared/form-field";
import { acceptInvitationAction, previewInvitation } from "@/lib/actions/invitations";

export const metadata: Metadata = { title: "Convite", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function InvitationPage({ params }: PageProps<"/convite/[token]">) {
  const { token } = await params;
  const preview = await previewInvitation(token);
  if (!preview.valid) {
    return (
      <div>
        <h1 className="text-3xl font-bold">Convite indisponível</h1>
        <div className="mt-6 space-y-4">
          <FormAlert>Este convite é inválido, expirou ou já foi utilizado. Solicite um novo convite à equipe.</FormAlert>
          <Link href="/login" className="text-sm font-semibold text-brand-green-700 hover:underline">Ir para o login</Link>
        </div>
      </div>
    );
  }
  const submit = acceptInvitationAction.bind(null, token);
  return (
    <div>
      <h1 className="text-3xl font-bold">Bem-vindo(a), {preview.firstName}!</h1>
      <p className="mt-2 text-muted-foreground">Você foi convidado(a) para a área do aluno da RP Cursos e Treinamentos. Defina sua senha para começar.</p>
      <div className="mt-8">
        <FirstAccessForm needsPassword needsTerms submit={submit} submitLabel="Ativar meu acesso" />
      </div>
    </div>
  );
}
