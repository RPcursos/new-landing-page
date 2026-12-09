import { CheckCircle2, Clock, XCircle } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CancelRequestButton } from "@/components/enrollment/cancel-request-button";
import { CopyButton } from "@/components/enrollment/copy-button";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/dal";
import { formatCents, formatDateTime } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { whatsappMessages } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Pedido de matrícula" };

export default async function OrderPage({ params }: PageProps<"/aluno/pedidos/[code]">) {
  const { code } = await params;
  if (!/^PED-[A-Z0-9]{6}$/.test(code)) notFound();
  const user = await requireStudent();
  const supabase = await createClient();
  const [{ data: req }, settings] = await Promise.all([
    supabase
      .from("enrollment_requests")
      .select("code, status, amount_cents, phone, decision_note, created_at, decided_at, course:courses(title, slug)")
      .eq("code", code)
      .eq("student_id", user.id)
      .maybeSingle(),
    getSiteSettings(),
  ]);
  if (!req || !req.course) notFound();
  const course = req.course as unknown as { title: string; slug: string };
  const amount = req.amount_cents != null ? formatCents(req.amount_cents) : null;
  const pix = settings.payment.pix_key;
  const proof = whatsappMessages.enrollmentProof({
    code: req.code,
    name: user.fullName,
    email: user.email ?? user.username,
    phone: req.phone,
    course: course.title,
    amount,
  });

  return (
    <div className="container-page max-w-3xl py-8 sm:py-10">
      <Link href="/aluno" className="text-sm font-medium text-brand-green-700 hover:underline">← Voltar ao painel</Link>

      {req.status === "pending" ? (
        <>
          <div className="mt-4 rounded-lg border border-gold-500/40 bg-gold-100/60 p-6" data-testid="order-pending">
            <p className="inline-flex items-center gap-2 text-sm font-semibold text-[#7a5a00]"><Clock className="size-4" aria-hidden="true" /> Aguardando pagamento</p>
            <h1 className="mt-2 text-2xl font-bold sm:text-3xl">Pedido recebido!</h1>
            <p className="mt-1 text-muted-foreground">Curso <strong className="text-foreground">{course.title}</strong></p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <span className="text-sm text-muted-foreground">Código do pedido</span>
              <span className="rounded-md border bg-white px-3 py-1 font-mono text-lg font-bold tracking-wider" data-testid="order-code">{req.code}</span>
              <CopyButton value={req.code} label="Copiar código" />
            </div>
          </div>

          <section className="mt-6 rounded-lg border bg-white p-6" aria-labelledby="pagamento">
            <h2 id="pagamento" className="text-lg font-bold">1. Faça o pagamento via PIX</h2>
            {amount ? <p className="mt-3 text-sm text-muted-foreground">Valor: <span className="font-heading text-2xl font-bold text-brand-green-800">{amount}</span></p> : null}
            {pix ? (
              <div className="mt-4 space-y-2">
                <p className="text-sm text-muted-foreground">Chave PIX</p>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="break-all rounded-md border bg-muted/40 px-3 py-2 font-mono text-base font-semibold" data-testid="pix-key">{pix}</span>
                  <CopyButton value={pix} label="Copiar chave" />
                </div>
                {settings.payment.pix_holder ? <p className="text-sm text-muted-foreground">Recebedor: <strong className="text-foreground">{settings.payment.pix_holder}</strong></p> : null}
              </div>
            ) : (
              <p className="mt-3 text-sm">Fale com a nossa equipe pelo WhatsApp para receber os dados de pagamento.</p>
            )}
            {settings.payment.instructions ? <p className="mt-4 text-sm leading-6 text-muted-foreground">{settings.payment.instructions}</p> : null}
          </section>

          <section className="mt-6 rounded-lg border bg-white p-6" aria-labelledby="comprovante">
            <h2 id="comprovante" className="text-lg font-bold">2. Envie o comprovante pelo WhatsApp</h2>
            <p className="mt-1 text-sm text-muted-foreground">O botão abre o WhatsApp com uma mensagem pronta com os dados do pedido. É só anexar o comprovante e enviar.</p>
            <WhatsAppButton phone={settings.contact.whatsapp} message={proof} label="Enviar comprovante pelo WhatsApp" size="lg" className="mt-4 w-full sm:w-auto" />
          </section>

          <section className="mt-6 rounded-lg border bg-white p-6">
            <h2 className="text-lg font-bold">3. Aguarde a liberação</h2>
            <p className="mt-1 text-sm text-muted-foreground">Assim que confirmarmos o pagamento, o curso aparece em <Link href="/aluno/cursos" className="font-medium text-brand-green-700 hover:underline">Meus cursos</Link>. Você entra sempre com o seu e-mail e senha.</p>
          </section>

          <div className="mt-6 flex justify-between gap-4 text-xs text-muted-foreground">
            <span>Pedido feito em {formatDateTime(req.created_at)}</span>
            <CancelRequestButton code={req.code} />
          </div>
        </>
      ) : req.status === "approved" ? (
        <div className="mt-4 rounded-lg border bg-white p-6">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-brand-green-700"><CheckCircle2 className="size-4" aria-hidden="true" /> Acesso liberado</p>
          <h1 className="mt-2 text-2xl font-bold">Pedido {req.code} confirmado</h1>
          <p className="mt-1 text-muted-foreground">Seu acesso ao curso {course.title} está liberado. Bons estudos!</p>
          <Button asChild className="mt-4"><Link href={`/aluno/cursos/${course.slug}`}>Ir para o curso</Link></Button>
        </div>
      ) : (
        <div className="mt-4 rounded-lg border bg-white p-6">
          <p className="inline-flex items-center gap-2 text-sm font-semibold text-destructive"><XCircle className="size-4" aria-hidden="true" /> {req.status === "cancelled" ? "Pedido cancelado" : "Pedido não aprovado"}</p>
          <h1 className="mt-2 text-2xl font-bold">Pedido {req.code}</h1>
          <p className="mt-1 text-muted-foreground">Curso {course.title}{req.decided_at ? ` · ${formatDateTime(req.decided_at)}` : ""}</p>
          {req.status === "rejected" && req.decision_note ? <p className="mt-3 text-sm">Motivo: {req.decision_note}</p> : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild><Link href={`/matricula/${course.slug}`}>Fazer um novo pedido</Link></Button>
            <WhatsAppButton phone={settings.contact.whatsapp} message={`Olá! Tenho uma dúvida sobre o pedido ${req.code}.`} label="Falar com a equipe" variant="outline" />
          </div>
        </div>
      )}
    </div>
  );
}
