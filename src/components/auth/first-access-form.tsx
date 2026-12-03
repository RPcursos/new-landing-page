"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { PasswordInput } from "@/components/auth/password-input";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/actions/types";

type Submit = (input: { password?: string; confirmPassword?: string; acceptTerms?: boolean; acceptPrivacy?: boolean }) => Promise<ActionResult>;

/** Usado no primeiro acesso (senha temporária) e no aceite de convite. */
export function FirstAccessForm({
  needsPassword,
  needsTerms,
  submit,
  submitLabel = "Concluir e acessar",
}: {
  needsPassword: boolean;
  needsTerms: boolean;
  submit: Submit;
  submitLabel?: string;
}) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirm] = useState("");
  const [acceptTerms, setTerms] = useState(false);
  const [acceptPrivacy, setPrivacy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});
  const [pending, startTransition] = useTransition();

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        setFieldErrors({});
        startTransition(async () => {
          const res = await submit({ password, confirmPassword, acceptTerms, acceptPrivacy });
          if (res && !res.ok) {
            setError(res.error);
            setFieldErrors(res.fieldErrors ?? {});
          }
        });
      }}
    >
      {error ? <FormAlert>{error}</FormAlert> : null}
      {needsPassword ? (
        <>
          <FormField id="password" label="Nova senha" error={fieldErrors.password?.[0]} description="Mínimo de 8 caracteres, com letras e números." required>
            <PasswordInput {...fieldA11y("password", fieldErrors.password?.[0], true)} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </FormField>
          <FormField id="confirmPassword" label="Confirmar nova senha" error={fieldErrors.confirmPassword?.[0]} required>
            <PasswordInput {...fieldA11y("confirmPassword", fieldErrors.confirmPassword?.[0])} autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirm(e.target.value)} />
          </FormField>
        </>
      ) : null}
      {needsTerms ? (
        <div className="space-y-3 rounded-md border bg-muted/40 p-4">
          <div className="flex items-start gap-3">
            <Checkbox id="acceptTerms" checked={acceptTerms} onCheckedChange={(c) => setTerms(c === true)} />
            <Label htmlFor="acceptTerms" className="text-sm font-normal leading-5">
              Li e aceito os <Link href="/termos" target="_blank" className="font-medium text-brand-green-700 underline">termos de uso</Link>.
            </Label>
          </div>
          <div className="flex items-start gap-3">
            <Checkbox id="acceptPrivacy" checked={acceptPrivacy} onCheckedChange={(c) => setPrivacy(c === true)} />
            <Label htmlFor="acceptPrivacy" className="text-sm font-normal leading-5">
              Li e aceito a <Link href="/privacidade" target="_blank" className="font-medium text-brand-green-700 underline">política de privacidade</Link>.
            </Label>
          </div>
        </div>
      ) : null}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Salvando…" : submitLabel}</Button>
    </form>
  );
}
