import { Mail, MapPin } from "lucide-react";
import { FacebookIcon as Facebook, InstagramIcon as Instagram } from "@/components/shared/social-icons";
import Link from "next/link";
import { Logo } from "@/components/site/logo";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import type { SiteSettings } from "@/lib/settings";
import { whatsappLink, whatsappMessages } from "@/lib/whatsapp";

export function SiteFooter({ settings }: { settings: SiteSettings }) {
  const { company, contact } = settings;
  const year = new Date().getFullYear();
  return (
    <footer className="mt-auto bg-brand-green-900 text-white/85">
      <div className="container-page grid gap-10 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Logo name={company.name} logoUrl={company.logo_url} inverted />
          {settings.footer.text ? <p className="mt-4 max-w-sm text-sm text-white/75">{settings.footer.text}</p> : null}
          {company.cnpj ? <p className="mt-3 text-sm text-white/75">CNPJ {company.cnpj}</p> : null}
        </div>
        <div>
          <h2 className="mb-3 font-heading text-sm font-semibold uppercase tracking-wider text-gold-500">Plataforma</h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="hover:text-white hover:underline" href="/cursos">Cursos</Link></li>
            <li><Link className="hover:text-white hover:underline" href="/promocoes">Promoções</Link></li>
            <li><Link className="hover:text-white hover:underline" href="/certificados">Certificados</Link></li>
            <li><Link className="hover:text-white hover:underline" href="/validar-certificado">Validar certificado</Link></li>
            <li><Link className="hover:text-white hover:underline" href="/login">Área do aluno</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="mb-3 font-heading text-sm font-semibold uppercase tracking-wider text-gold-500">Contato</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <a className="inline-flex items-center gap-2 hover:text-white hover:underline" href={whatsappLink(contact.whatsapp, whatsappMessages.general())} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="size-4" /> {contact.whatsapp_display ?? "WhatsApp"}
              </a>
            </li>
            {contact.email ? (
              <li>
                <a className="inline-flex items-center gap-2 hover:text-white hover:underline" href={`mailto:${contact.email}`}>
                  <Mail className="size-4" aria-hidden="true" /> {contact.email}
                </a>
              </li>
            ) : null}
            {company.address ? (
              <li className="inline-flex items-start gap-2"><MapPin className="mt-0.5 size-4" aria-hidden="true" /> {company.address}</li>
            ) : null}
            <li className="flex gap-3 pt-1">
              {contact.instagram_url ? (
                <a href={contact.instagram_url} target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="rounded-md p-1 hover:bg-white/10"><Instagram className="size-5" /></a>
              ) : null}
              {contact.facebook_url ? (
                <a href={contact.facebook_url} target="_blank" rel="noopener noreferrer" aria-label="Facebook" className="rounded-md p-1 hover:bg-white/10"><Facebook className="size-5" /></a>
              ) : null}
            </li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-white/65 sm:flex-row sm:items-center sm:justify-between">
          <p>© {year} {company.name}. Todos os direitos reservados.</p>
          <p className="flex gap-4">
            <Link className="hover:text-white hover:underline" href="/termos">Termos de uso</Link>
            <Link className="hover:text-white hover:underline" href="/privacidade">Política de privacidade</Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
