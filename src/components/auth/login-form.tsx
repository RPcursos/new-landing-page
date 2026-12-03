"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { PasswordInput } from "@/components/auth/password-input";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { signInAction } from "@/lib/actions/auth";
import { loginSchema } from "@/lib/validation/auth";

type Values = z.input<typeof loginSchema>;

export function LoginForm({ next }: { next?: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(loginSchema), defaultValues: { identifier: "", password: "", next } });
  const errors = form.formState.errors;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => {
        setError(null);
        startTransition(async () => {
          const res = await signInAction(values);
          if (res && !res.ok) setError(res.error);
        });
      })}
    >
      {error ? <FormAlert>{error}</FormAlert> : null}
      <FormField id="identifier" label="E-mail ou nome de usuário" error={errors.identifier?.message} required>
        <Input {...fieldA11y("identifier", errors.identifier?.message)} autoComplete="username" autoCapitalize="none" spellCheck={false} {...form.register("identifier")} />
      </FormField>
      <FormField id="password" label="Senha" error={errors.password?.message} required>
        <PasswordInput {...fieldA11y("password", errors.password?.message)} autoComplete="current-password" {...form.register("password")} />
      </FormField>
      <div className="flex justify-end">
        <Link href="/recuperar-senha" className="text-sm font-medium text-brand-green-700 hover:underline">Esqueci minha senha</Link>
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}
