import { Award, FileCheck2, QrCode, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Button } from "@/components/ui/button";
import { getCurrentPromotions } from "@/lib/data/courses";
import { formatCents } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export const revalidate = 300;
export const metadata: Metadata = { title: "Certificados", alternates: { canonical: "/certificados" } };

export default async function CertificatesInfoPage() {
  const [{ certificate, contact }, promos] = await Promise.all([getSiteSettings(), getCurrentPromotions().catch(() => [])]);
  const combo = promos.find((p) => p.kind === "certificate_combo");
  return (
    <>
      <PageHeader eyebrow="Certificação" title="Certificados" description={certificate.info_text ?? undefined}>
        <Button asChild variant="gold"><Link href="/validar-certificado">Validar um certificado</Link></Button>
      </PageHeader>
      <div className="container-page space-y-10 py-12">
        <ul className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Award, title: "Conclusão do curso", text: "O certificado fica disponível para solicitação após a conclusão das aulas obrigatórias." },
            { icon: FileCheck2, title: "Liberação pela equipe", text: "A emissão é liberada pela equipe após a confirmação da solicitação e do pagamento, quando aplicável." },
            { icon: QrCode, title: "Código e QR Code", text: "Cada certificado tem um código único de autenticidade e um QR Code para validação." },
            { icon: ShieldCheck, title: "Validação pública", text: "Qualquer pessoa pode confirmar a autenticidade na página de validação, sem acessar dados pessoais." },
          ].map((item) => (
            <li key={item.title} className="rounded-lg border bg-white p-6">
              <item.icon className="size-7 text-brand-green-700" aria-hidden="true" />
              <h2 className="mt-3 text-base font-bold">{item.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{item.text}</p>
            </li>
          ))}
        </ul>
        {combo ? (
          <div className="flex flex-col justify-between gap-4 rounded-lg border-2 border-gold-500 bg-gold-100/50 p-6 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-lg font-bold">{combo.title}</h2>
              <p className="font-heading text-xl font-extrabold text-brand-green-800">{combo.combo_quantity} certificados por {formatCents(combo.combo_price_cents)}</p>
            </div>
            <WhatsAppButton phone={contact.whatsapp} message={whatsappMessages.certificateCombo()} label="Quero o combo" />
          </div>
        ) : null}
        {certificate.legal_notice ? <p className="text-sm text-muted-foreground">{certificate.legal_notice}</p> : null}
      </div>
    </>
  );
}
