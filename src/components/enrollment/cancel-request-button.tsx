"use client";

import { useState } from "react";
import { useAction } from "@/components/admin/use-action";
import { Button } from "@/components/ui/button";
import { cancelEnrollmentRequestAction } from "@/lib/actions/student";

export function CancelRequestButton({ code }: { code: string }) {
  const [confirming, setConfirming] = useState(false);
  const { pending, run } = useAction();
  if (!confirming) {
    return <Button type="button" variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setConfirming(true)}>Desistir do pedido</Button>;
  }
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span>Cancelar o pedido {code}?</span>
      <Button type="button" variant="destructive" size="sm" disabled={pending} onClick={() => run(() => cancelEnrollmentRequestAction(code))}>Sim, cancelar</Button>
      <Button type="button" variant="outline" size="sm" onClick={() => setConfirming(false)}>Voltar</Button>
    </div>
  );
}
