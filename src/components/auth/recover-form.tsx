"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestPasswordResetAction } from "@/lib/actions/auth";
import { recoverSchema } from "@/lib/validation/auth";

export function RecoverForm() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<z.input<typeof recoverSchema>>({ resolver: zodResolver(recoverSchema), defaultValues: { email: "" } });
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        startTransition(async () => {
          const res = await requestPasswordResetAction(values);
          setMsg(res.ok ? { ok: true, text: res.message ?? "" } : { ok: false, text: res.error });
        }),
      )}
    >
      {msg ? <FormAlert tone={msg.ok ? "success" : "error"}>{msg.text}</FormAlert> : null}
      <FormField id="email" label="E-mail cadastrado" error={form.formState.errors.email?.message} required>
        <Input {...fieldA11y("email", form.formState.errors.email?.message)} type="email" autoComplete="email" {...form.register("email")} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Enviando…" : "Enviar link de recuperação"}</Button>
      <p className="text-xs text-muted-foreground">
        Se sua conta foi criada pela equipe sem e-mail, solicite novas credenciais pelo WhatsApp.
      </p>
    </form>
  );
}
