"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";

export function CopyButton({ value, label = "Copiar" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={async () => {
        await navigator.clipboard.writeText(value);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />} {copied ? "Copiado" : label}
    </Button>
  );
}

/** Exibe dados sensíveis gerados agora (senha temporária, link de convite). Não ficam salvos. */
export function SecretReveal({ items, shareText }: { items: { label: string; value: string; mono?: boolean }[]; shareText?: string }) {
  return (
    <div className="space-y-4 rounded-lg border-2 border-gold-500/60 bg-gold-100/40 p-5">
      <p className="text-sm font-semibold text-[#5c4415]">
        Copie agora: estes dados são exibidos uma única vez e não ficam salvos no sistema.
      </p>
      <dl className="space-y-3">
        {items.map((it) => (
          <div key={it.label} className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{it.label}</dt>
              <dd className={it.mono ? "break-all font-mono text-base" : "break-all"}>{it.value}</dd>
            </div>
            <CopyButton value={it.value} />
          </div>
        ))}
      </dl>
      {shareText ? (
        <div className="flex flex-wrap gap-2 border-t border-gold-500/30 pt-4">
          <CopyButton value={shareText} label="Copiar mensagem" />
          <Button asChild variant="whatsapp" size="sm">
            <a href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noopener noreferrer">
              <WhatsAppIcon className="size-4" /> Compartilhar no WhatsApp
            </a>
          </Button>
        </div>
      ) : null}
    </div>
  );
}
