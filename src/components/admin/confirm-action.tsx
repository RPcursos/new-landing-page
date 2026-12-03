"use client";

import { useState, type ReactNode } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import type { ActionResult } from "@/lib/actions/types";
import { useAction } from "./use-action";

type Props = {
  trigger: ReactNode;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  /** Exige justificativa (mínimo 5 caracteres) antes de confirmar. */
  reason?: { label: string; placeholder?: string };
  /** Exige digitar uma palavra de confirmação. */
  typeToConfirm?: string;
  action: (reason: string) => Promise<ActionResult<unknown>>;
  onSuccess?: (data: unknown) => void;
};

export function ConfirmAction({ trigger, title, description, confirmLabel = "Confirmar", destructive, reason, typeToConfirm, action, onSuccess }: Props) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const { pending, error, run } = useAction();
  const valid = (!reason || text.trim().length >= 5) && (!typeToConfirm || text === typeToConfirm);
  return (
    <AlertDialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) setText(""); }}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          {description ? <AlertDialogDescription asChild><div>{description}</div></AlertDialogDescription> : null}
        </AlertDialogHeader>
        {reason ? (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-reason">{reason.label}</Label>
            <Textarea id="confirm-reason" value={text} onChange={(e) => setText(e.target.value)} placeholder={reason.placeholder} rows={3} maxLength={1000} />
            <p className="text-xs text-muted-foreground">Mínimo de 5 caracteres. Fica registrado na auditoria.</p>
          </div>
        ) : null}
        {typeToConfirm ? (
          <div className="space-y-1.5">
            <Label htmlFor="confirm-word">Digite <strong>{typeToConfirm}</strong> para confirmar</Label>
            <Input id="confirm-word" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
          </div>
        ) : null}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancelar</AlertDialogCancel>
          <Button
            variant={destructive ? "destructive" : "default"}
            disabled={!valid || pending}
            onClick={() => run(() => action(reason || typeToConfirm ? text : ""), { onSuccess: (d) => { setOpen(false); setText(""); onSuccess?.(d); } })}
          >
            {pending ? "Processando…" : confirmLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
