import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { whatsappLink } from "@/lib/whatsapp";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

type Props = {
  phone: string;
  message?: string;
  label?: string;
  className?: string;
  size?: ComponentProps<typeof Button>["size"];
  variant?: ComponentProps<typeof Button>["variant"];
};

/** Abre o WhatsApp em nova aba com a mensagem codificada. Não concede acesso a cursos. */
export function WhatsAppButton({ phone, message, label = "Falar pelo WhatsApp", className, size, variant = "whatsapp" }: Props) {
  return (
    <Button asChild size={size} variant={variant} className={cn(className)}>
      <a href={whatsappLink(phone, message)} target="_blank" rel="noopener noreferrer" data-testid="whatsapp-link">
        <WhatsAppIcon className="size-5" />
        {label}
        <span className="sr-only"> (abre em nova aba)</span>
      </a>
    </Button>
  );
}
