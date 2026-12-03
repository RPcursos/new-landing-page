"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { issueCertificateAction, reissueCertificateAction, revokeCertificateAction } from "@/lib/actions/admin/certificates";
import { setEnrollmentExpiryAction, setEnrollmentStatusAction, setLessonProgressAdminAction } from "@/lib/actions/admin/enrollments";
import type { ActionResult } from "@/lib/actions/types";
import { useAction } from "./use-action";

type Pending = { title: string; description?: string; reasonLabel?: string; confirm: string; run: (reason: string) => Promise<ActionResult<unknown>> } | null;

function ReasonDialog({ pending, onClose }: { pending: Pending; onClose: () => void }) {
  const [reason, setReason] = useState("");
  const { pending: busy, error, run } = useAction();
  return (
    <Dialog open={!!pending} onOpenChange={(o) => { if (!o) { onClose(); setReason(""); } }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{pending?.title}</DialogTitle>
          {pending?.description ? <DialogDescription>{pending.description}</DialogDescription> : null}
        </DialogHeader>
        {pending?.reasonLabel ? (
          <div className="space-y-1.5">
            <Label htmlFor="reason">{pending.reasonLabel}</Label>
            <Textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={1000} />
            <p className="text-xs text-muted-foreground">Obrigatório (mínimo 5 caracteres). Registrado na auditoria.</p>
          </div>
        ) : null}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={() => { onClose(); setReason(""); }}>Cancelar</Button>
          <Button disabled={busy || (!!pending?.reasonLabel && reason.trim().length < 5)} onClick={() => pending && run(() => pending.run(reason), { onSuccess: () => { onClose(); setReason(""); } })}>
            {busy ? "Processando…" : pending?.confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function EnrollmentActions({
  enrollmentId,
  status,
  certificate,
  certificateAvailable,
  expiresAt,
}: {
  enrollmentId: string;
  status: string;
  certificate: { id: string } | null;
  certificateAvailable: boolean;
  expiresAt: string | null;
}) {
  const [pending, setPending] = useState<Pending>(null);
  const [expiryOpen, setExpiryOpen] = useState(false);
  const [expiry, setExpiry] = useState(expiresAt ? expiresAt.slice(0, 10) : "");
  const expiryAction = useAction();
  const statusChange = (to: "active" | "suspended" | "revoked" | "expired", title: string) =>
    setPending({ title, reasonLabel: "Justificativa", confirm: "Confirmar", run: (r) => setEnrollmentStatusAction(enrollmentId, to, r) });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm">Ações</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {certificateAvailable && !certificate && status === "completed" ? (
            <DropdownMenuItem onSelect={() => setPending({ title: "Emitir certificado?", description: "Confirme que o pagamento do certificado foi recebido (quando aplicável). Os dados ficam congelados no certificado.", confirm: "Emitir", run: () => issueCertificateAction(enrollmentId) })}>
              Emitir certificado
            </DropdownMenuItem>
          ) : null}
          {certificateAvailable && !certificate && (status === "active" || status === "expired") ? (
            <DropdownMenuItem onSelect={() => setPending({ title: "Emissão excepcional", description: "O curso ainda não foi concluído. A emissão antecipada exige justificativa e fica marcada como excepcional.", reasonLabel: "Justificativa", confirm: "Emitir excepcionalmente", run: (r) => issueCertificateAction(enrollmentId, r) })}>
              Emitir certificado (excepcional)
            </DropdownMenuItem>
          ) : null}
          {certificate ? (
            <>
              <DropdownMenuItem asChild><a href={`/api/certificados/${certificate.id}/pdf`} target="_blank" rel="noopener">Ver certificado (PDF)</a></DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setPending({ title: "Reemitir certificado", description: "O certificado atual será revogado e um novo será emitido com os dados atuais do aluno e do curso.", reasonLabel: "Motivo da reemissão", confirm: "Reemitir", run: (r) => reissueCertificateAction(certificate.id, r) })}>
                Reemitir certificado
              </DropdownMenuItem>
              <DropdownMenuItem className="text-destructive" onSelect={() => setPending({ title: "Revogar certificado", description: "A validação pública passará a indicar que o certificado foi revogado.", reasonLabel: "Motivo da revogação", confirm: "Revogar", run: (r) => revokeCertificateAction(certificate.id, r) })}>
                Revogar certificado
              </DropdownMenuItem>
            </>
          ) : null}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setExpiryOpen(true)}>Alterar validade do acesso</DropdownMenuItem>
          {status !== "active" && status !== "completed" ? <DropdownMenuItem onSelect={() => statusChange("active", "Reativar matrícula")}>Reativar matrícula</DropdownMenuItem> : null}
          {status === "active" || status === "completed" ? <DropdownMenuItem onSelect={() => statusChange("suspended", "Suspender matrícula")}>Suspender acesso</DropdownMenuItem> : null}
          {status !== "revoked" ? <DropdownMenuItem className="text-destructive" onSelect={() => statusChange("revoked", "Revogar matrícula")}>Revogar matrícula</DropdownMenuItem> : null}
        </DropdownMenuContent>
      </DropdownMenu>
      <ReasonDialog pending={pending} onClose={() => setPending(null)} />
      <Dialog open={expiryOpen} onOpenChange={setExpiryOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Validade do acesso</DialogTitle><DialogDescription>Deixe vazio para acesso sem prazo.</DialogDescription></DialogHeader>
          <Label htmlFor="expiry">Acesso até</Label>
          <Input id="expiry" type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} />
          {expiryAction.error ? <p role="alert" className="text-sm text-destructive">{expiryAction.error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setExpiryOpen(false)}>Cancelar</Button>
            <Button disabled={expiryAction.pending} onClick={() => expiryAction.run(() => setEnrollmentExpiryAction(enrollmentId, expiry || null), { onSuccess: () => setExpiryOpen(false) })}>Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Correção de progresso aula a aula, com justificativa obrigatória. */
export function ProgressCorrection({ enrollmentId, lessons }: { enrollmentId: string; lessons: { id: string; title: string; module: string; completed: boolean; required: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState<{ id: string; title: string; completed: boolean } | null>(null);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>Corrigir progresso</Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader><DialogTitle>Correção de progresso</DialogTitle><DialogDescription>Marque ou desmarque aulas. Cada alteração exige justificativa e fica auditada.</DialogDescription></DialogHeader>
          {lessons.length ? (
            <ul className="divide-y text-sm">
              {lessons.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2">
                  <span><span className="block text-xs text-muted-foreground">{l.module}</span>{l.title}{!l.required ? <span className="text-xs text-muted-foreground"> (opcional)</span> : null}</span>
                  <Button size="sm" variant={l.completed ? "outline" : "default"} onClick={() => setTarget({ id: l.id, title: l.title, completed: l.completed })}>
                    {l.completed ? "Desmarcar" : "Marcar concluída"}
                  </Button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Este curso ainda não possui aulas cadastradas.</p>}
        </DialogContent>
      </Dialog>
      <ReasonDialog
        pending={target ? { title: `${target.completed ? "Desmarcar" : "Marcar"}: ${target.title}`, reasonLabel: "Justificativa", confirm: "Aplicar", run: (r) => setLessonProgressAdminAction(enrollmentId, target.id, !target.completed, r) } : null}
        onClose={() => setTarget(null)}
      />
    </>
  );
}
