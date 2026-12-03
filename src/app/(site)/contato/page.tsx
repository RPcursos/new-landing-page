import { Clock, Mail, MapPin } from "lucide-react";
import { FacebookIcon as Facebook, InstagramIcon as Instagram } from "@/components/shared/social-icons";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { getSiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export const revalidate = 300;
export const metadata: Metadata = { title: "Contato", alternates: { canonical: "/contato" } };

export default async function ContactPage() {
  const { contact, company } = await getSiteSettings();
  return (
    <>
      <PageHeader eyebrow="Atendimento" title="Fale com a gente" description="Matrículas, certificados e dúvidas são atendidos pela equipe diretamente pelo WhatsApp." />
      <div className="container-page grid gap-6 py-12 md:grid-cols-2">
        <div className="rounded-lg border bg-white p-6">
          <h2 className="text-xl font-bold">WhatsApp</h2>
          <p className="mt-2 text-muted-foreground">{contact.whatsapp_display ?? contact.whatsapp}</p>
          <WhatsAppButton phone={contact.whatsapp} message={whatsappMessages.general()} size="lg" className="mt-5" />
        </div>
        <div className="space-y-4 rounded-lg border bg-white p-6 text-sm">
          <h2 className="text-xl font-bold">Outros canais</h2>
          {contact.email ? <p className="flex items-center gap-2"><Mail className="size-4 text-brand-green-700" aria-hidden="true" /> <a className="hover:underline" href={`mailto:${contact.email}`}>{contact.email}</a></p> : null}
          {contact.business_hours ? <p className="flex items-center gap-2"><Clock className="size-4 text-brand-green-700" aria-hidden="true" /> {contact.business_hours}</p> : null}
          {company.address ? <p className="flex items-center gap-2"><MapPin className="size-4 text-brand-green-700" aria-hidden="true" /> {company.address}</p> : null}
          {contact.instagram_url ? <p className="flex items-center gap-2"><Instagram className="size-4 text-brand-green-700" aria-hidden="true" /> <a className="hover:underline" href={contact.instagram_url} target="_blank" rel="noopener noreferrer">Instagram</a></p> : null}
          {contact.facebook_url ? <p className="flex items-center gap-2"><Facebook className="size-4 text-brand-green-700" aria-hidden="true" /> <a className="hover:underline" href={contact.facebook_url} target="_blank" rel="noopener noreferrer">Facebook</a></p> : null}
        </div>
      </div>
    </>
  );
}
