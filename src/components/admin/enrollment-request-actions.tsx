"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { approveEnrollmentRequestAction, rejectEnrollmentRequestAction } from "@/lib/actions/admin/enrollments";
import { useAction } from "./use-action";

type Props = {
  id: string;
  code: string;
  studentName: string;
  courseTitle: string;
  status: "pending" | "approved" | "rejected" | "cancelled";
  /** Links wa.me já montados no servidor (null se o aluno não tem WhatsApp válido) */
  pendingLink: string | null;
  approvedLink: string | null;
};

function WaLink({ href, children, variant = "whatsapp" }: { href: string; children: React.ReactNode; variant?: "whatsapp" | "outline" }) {
  return (
    <Button asChild size="sm" variant={variant}>
      <a href={href} target="_blank" rel="noopener noreferrer"><WhatsAppIcon className="size-4" /> {children}<span className="sr-only"> (abre em nova aba)</span></a>
    </Button>
  );
}

export function EnrollmentRequestActions({ id, code, studentName, courseTitle, status, pendingLink, approvedLink }: Props) {
  const [dialog, setDialog] = useState<"approve" | "reject" | null>(null);
  const [text, setText] = useState("");
  const router = useRouter();
  const { pending, error, run, setError } = useAction();
  const close = () => { setDialog(null); setText(""); setError(null); };

  return (
    <div className="flex flex-wrap gap-2">
      {status === "pending" ? (
        <>
          {pendingLink ? <WaLink href={pendingLink} variant="outline">Chamar no WhatsApp</WaLink> : null}
          <Button size="sm" onClick={() => setDialog("approve")}>Liberar acesso</Button>
          <Button size="sm" variant="ghost" className="text-destructive" onClick={() => setDialog("reject")}>Recusar</Button>
        </>
      ) : status === "approved" && approvedLink ? (
        <WaLink href={approvedLink}>Avisar no WhatsApp</WaLink>
      ) : null}

      <Dialog open={!!dialog} onOpenChange={(o) => { if (!o) close(); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{dialog === "approve" ? `Liberar acesso — ${code}` : `Recusar pedido ${code}`}</DialogTitle>
            <DialogDescription>
              {dialog === "approve"
                ? `Confirme que o pagamento de ${studentName} foi recebido. O curso ${courseTitle} será liberado na conta do aluno.`
                : `O aluno verá o motivo na página do pedido. Use para pedidos sem pagamento ou duplicados.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="req-text">{dialog === "approve" ? "Observação (opcional)" : "Motivo"}</Label>
            <Textarea id="req-text" value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} placeholder={dialog === "approve" ? "Ex.: PIX recebido em 09/12" : "Ex.: pagamento não identificado"} />
          </div>
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={close}>Cancelar</Button>
            <Button
              variant={dialog === "reject" ? "destructive" : "default"}
              disabled={pending || (dialog === "reject" && text.trim().length < 5)}
              onClick={() => run(() => (dialog === "approve" ? approveEnrollmentRequestAction(id, text) : rejectEnrollmentRequestAction(id, text)), dialog === "approve"
                ? { refresh: false, onSuccess: () => { close(); router.push(`/admin/pedidos?liberado=${code}`); } }
                : { onSuccess: close })}
            >
              {pending ? "Processando…" : dialog === "approve" ? "Pagamento confirmado, liberar" : "Recusar pedido"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
