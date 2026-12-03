"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { PasswordInput } from "@/components/auth/password-input";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { changePasswordAction, createPrivacyRequestAction, linkEmailAction, updateProfileAction } from "@/lib/actions/student";
import type { ActionResult } from "@/lib/actions/types";
import { changePasswordSchema, linkEmailSchema, privacyRequestSchema, profileSchema } from "@/lib/validation/student";

function useActionForm() {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<ActionResult>, onOk?: (r: ActionResult) => void) => {
    setError(null);
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(res.message ?? "Salvo.");
        onOk?.(res);
      } else setError(res.error);
    });
  };
  return { pending, error, run };
}

export function ProfileForm({ fullName, phone, nameLocked }: { fullName: string; phone: string | null; nameLocked: boolean }) {
  const { pending, error, run } = useActionForm();
  const form = useForm<z.input<typeof profileSchema>>({ resolver: zodResolver(profileSchema), defaultValues: { fullName, phone: phone ?? "" } });
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => run(() => updateProfileAction(v)))}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <FormField id="fullName" label="Nome completo" error={e.fullName?.message} description={nameLocked ? "Seu nome consta em certificado emitido. Para corrigi-lo, use a solicitação de correção de dados abaixo." : undefined}>
        <Input {...fieldA11y("fullName", e.fullName?.message, nameLocked)} readOnly={nameLocked} aria-readonly={nameLocked} {...form.register("fullName")} />
      </FormField>
      <FormField id="phone" label="Telefone" error={e.phone?.message}>
        <Input {...fieldA11y("phone", e.phone?.message)} type="tel" autoComplete="tel" {...form.register("phone")} />
      </FormField>
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar dados"}</Button>
    </form>
  );
}

export function ChangePasswordForm() {
  const { pending, error, run } = useActionForm();
  const form = useForm<z.input<typeof changePasswordSchema>>({ resolver: zodResolver(changePasswordSchema), defaultValues: { currentPassword: "", password: "", confirmPassword: "" } });
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => run(() => changePasswordAction(v), () => form.reset()))}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <FormField id="currentPassword" label="Senha atual" error={e.currentPassword?.message}>
        <PasswordInput {...fieldA11y("currentPassword", e.currentPassword?.message)} autoComplete="current-password" {...form.register("currentPassword")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="newPassword" label="Nova senha" error={e.password?.message}>
          <PasswordInput {...fieldA11y("newPassword", e.password?.message)} autoComplete="new-password" {...form.register("password")} />
        </FormField>
        <FormField id="confirmNewPassword" label="Confirmar nova senha" error={e.confirmPassword?.message}>
          <PasswordInput {...fieldA11y("confirmNewPassword", e.confirmPassword?.message)} autoComplete="new-password" {...form.register("confirmPassword")} />
        </FormField>
      </div>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Alterando…" : "Alterar senha"}</Button>
    </form>
  );
}

export function LinkEmailForm({ hasRealEmail }: { hasRealEmail: boolean }) {
  const { pending, error, run } = useActionForm();
  const [sent, setSent] = useState<string | null>(null);
  const form = useForm<z.input<typeof linkEmailSchema>>({ resolver: zodResolver(linkEmailSchema), defaultValues: { email: "" } });
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => run(() => linkEmailAction(v), (r) => r.ok && setSent(r.message ?? null)))}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      {sent ? <FormAlert tone="success">{sent}</FormAlert> : null}
      <FormField id="newEmail" label={hasRealEmail ? "Novo e-mail" : "E-mail para vincular"} error={e.email?.message} description="Enviaremos um link de confirmação para este endereço.">
        <Input {...fieldA11y("newEmail", e.email?.message, true)} type="email" autoComplete="email" {...form.register("email")} />
      </FormField>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Enviando…" : hasRealEmail ? "Alterar e-mail" : "Vincular e-mail"}</Button>
    </form>
  );
}

const KIND_LABELS = { support: "Suporte", data_correction: "Correção de dados pessoais", account_deletion: "Exclusão da conta e dos dados" } as const;

export function PrivacyRequestForm() {
  const { pending, error, run } = useActionForm();
  const form = useForm<z.input<typeof privacyRequestSchema>>({ resolver: zodResolver(privacyRequestSchema), defaultValues: { kind: "support", message: "" } });
  const e = form.formState.errors;
  return (
    <form noValidate className="space-y-4" onSubmit={form.handleSubmit((v) => run(() => createPrivacyRequestAction(v), () => form.reset()))}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <FormField id="kind" label="Tipo de solicitação">
        <Controller
          control={form.control}
          name="kind"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id="kind" className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.entries(KIND_LABELS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        />
      </FormField>
      <FormField id="message" label="Mensagem" error={e.message?.message}>
        <Textarea {...fieldA11y("message", e.message?.message)} rows={4} maxLength={4000} {...form.register("message")} />
      </FormField>
      <Button type="submit" variant="outline" disabled={pending}>{pending ? "Enviando…" : "Enviar solicitação"}</Button>
    </form>
  );
}

export { KIND_LABELS };
