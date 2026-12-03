import type { Metadata } from "next";
import Link from "next/link";
import { RecoverForm } from "@/components/auth/recover-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function RecoverPage() {
  return (
    <div>
      <h1 className="text-3xl font-bold">Recuperar senha</h1>
      <p className="mt-2 text-muted-foreground">Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.</p>
      <div className="mt-8 space-y-6">
        <RecoverForm />
        <p className="text-center text-sm"><Link href="/login" className="font-semibold text-brand-green-700 hover:underline">Voltar para o login</Link></p>
      </div>
    </div>
  );
}
