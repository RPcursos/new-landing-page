import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Button } from "@/components/ui/button";
import { getSiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export const revalidate = 300;
export const metadata: Metadata = { title: "Sobre nós", alternates: { canonical: "/sobre" } };

export default async function AboutPage() {
  const { home, company, contact } = await getSiteSettings();
  return (
    <>
      <PageHeader eyebrow="Quem somos" title={home.about_title} />
      <div className="container-page grid gap-10 py-12 lg:grid-cols-2">
        <div className="space-y-5">
          <p className="text-lg leading-8 text-muted-foreground">{home.about_text}</p>
          <dl className="grid gap-4 rounded-lg border bg-white p-6 text-sm sm:grid-cols-2">
            <div><dt className="font-semibold">Razão de contato</dt><dd className="text-muted-foreground">{company.name}</dd></div>
            {company.president_name ? <div><dt className="font-semibold">Presidente</dt><dd className="text-muted-foreground">{company.president_name}</dd></div> : null}
            {company.cnpj ? <div><dt className="font-semibold">CNPJ</dt><dd className="text-muted-foreground">{company.cnpj}</dd></div> : null}
            {company.address ? <div><dt className="font-semibold">Endereço</dt><dd className="text-muted-foreground">{company.address}</dd></div> : null}
          </dl>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild><Link href="/cursos">Conhecer os cursos</Link></Button>
            <WhatsAppButton phone={contact.whatsapp} message={whatsappMessages.general()} variant="outline" />
          </div>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-lg">
          <Image src="/images/sobre-treinamento.jpg" alt="Turma participando de um treinamento" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
      </div>
    </>
  );
}
