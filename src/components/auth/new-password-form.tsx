"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { PasswordInput } from "@/components/auth/password-input";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { updatePasswordAction } from "@/lib/actions/auth";
import { newPasswordSchema } from "@/lib/validation/auth";

export function NewPasswordForm({ redirectTo = "/aluno" }: { redirectTo?: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<z.input<typeof newPasswordSchema>>({ resolver: zodResolver(newPasswordSchema), defaultValues: { password: "", confirmPassword: "" } });
  const errors = form.formState.errors;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) =>
        startTransition(async () => {
          const res = await updatePasswordAction(values);
          if (res.ok) {
            toast.success(res.message ?? "Senha atualizada.");
            router.push(redirectTo);
            router.refresh();
          } else setError(res.error);
        }),
      )}
    >
      {error ? <FormAlert>{error}</FormAlert> : null}
      <FormField id="password" label="Nova senha" error={errors.password?.message} description="Mínimo de 8 caracteres, com letras e números." required>
        <PasswordInput {...fieldA11y("password", errors.password?.message, true)} autoComplete="new-password" {...form.register("password")} />
      </FormField>
      <FormField id="confirmPassword" label="Confirmar nova senha" error={errors.confirmPassword?.message} required>
        <PasswordInput {...fieldA11y("confirmPassword", errors.confirmPassword?.message)} autoComplete="new-password" {...form.register("confirmPassword")} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>{pending ? "Salvando…" : "Salvar nova senha"}</Button>
    </form>
  );
}
