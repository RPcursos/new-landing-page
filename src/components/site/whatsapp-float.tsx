import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { whatsappLink, whatsappMessages } from "@/lib/whatsapp";

/** Botão flutuante discreto; posicionado acima da área segura em celulares. */
export function WhatsAppFloat({ phone }: { phone: string }) {
  return (
    <a
      href={whatsappLink(phone, whatsappMessages.general())}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a equipe pelo WhatsApp (abre em nova aba)"
      className="fixed right-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 flex size-14 items-center justify-center rounded-full bg-[#1f7a4d] text-white shadow-lg transition-transform hover:scale-105 focus-visible:outline-offset-4 sm:right-6 sm:bottom-6"
    >
      <WhatsAppIcon className="size-7" />
    </a>
  );
}
