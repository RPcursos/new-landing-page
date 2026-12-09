import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Continuar", robots: { index: false, follow: false } };

const COPY: Record<string, { title: string; text: string; action: string }> = {
  invite: { title: "Bem-vindo(a)!", text: "Clique em continuar para aceitar o convite e criar a sua senha.", action: "Continuar e criar senha" },
  recovery: { title: "Redefinir senha", text: "Clique em continuar para criar uma nova senha.", action: "Continuar" },
  signup: { title: "Confirmar cadastro", text: "Clique em continuar para confirmar o seu e-mail.", action: "Confirmar e-mail" },
  email: { title: "Confirmar e-mail", text: "Clique no botão abaixo para confirmar o seu e-mail.", action: "Confirmar e-mail" },
  email_change: { title: "Confirmar novo e-mail", text: "Clique em continuar para confirmar o seu novo e-mail.", action: "Confirmar e-mail" },
};

/** Etapa com clique: o link do e-mail só é usado quando a pessoa aperta o botão. */
export default async function ConfirmarPage({ searchParams }: PageProps<"/confirmar">) {
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const tokenHash = one(sp.token_hash);
  const type = one(sp.type);
  const next = one(sp.next);
  const copy = COPY[type];

  if (!tokenHash || !copy) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Link inválido</h1>
        <p className="text-muted-foreground">Este link está incompleto ou expirou. Peça um novo link à equipe.</p>
        <Button asChild variant="outline"><Link href="/login">Ir para o login</Link></Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">{copy.title}</h1>
      <p className="text-muted-foreground">{copy.text}</p>
      <form method="post" action="/auth/confirm">
        <input type="hidden" name="token_hash" value={tokenHash} />
        <input type="hidden" name="type" value={type} />
        <input type="hidden" name="next" value={next} />
        <Button type="submit" size="lg" className="w-full">{copy.action}</Button>
      </form>
    </div>
  );
}
