"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import type { z } from "zod";
import { PasswordInput } from "@/components/auth/password-input";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signUpAction } from "@/lib/actions/auth";
import { signUpSchema } from "@/lib/validation/auth";

type Values = z.input<typeof signUpSchema>;

export function SignUpForm({ next }: { next?: string }) {
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<Values>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { fullName: "", email: "", phone: "", password: "", confirmPassword: "", acceptTerms: false as unknown as true, acceptPrivacy: false as unknown as true },
  });
  const errors = form.formState.errors;

  if (result?.ok) {
    return (
      <div className="space-y-4" data-testid="signup-success">
        <FormAlert tone="success">{result.text}</FormAlert>
        <p className="text-sm text-muted-foreground">Não recebeu? Verifique a caixa de spam ou tente novamente em alguns minutos.</p>
        <Button asChild variant="outline" className="w-full"><Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"}>Ir para o login</Link></Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => {
        setResult(null);
        startTransition(async () => {
          const res = await signUpAction(values, next);
          if (res.ok) setResult({ ok: true, text: res.message ?? "Cadastro realizado." });
          else {
            setResult({ ok: false, text: res.error });
            for (const [k, v] of Object.entries(res.fieldErrors ?? {})) if (v?.[0]) form.setError(k as keyof Values, { message: v[0] });
          }
        });
      })}
    >
      {result && !result.ok ? <FormAlert>{result.text}</FormAlert> : null}
      <FormField id="fullName" label="Nome completo" error={errors.fullName?.message} required>
        <Input {...fieldA11y("fullName", errors.fullName?.message)} autoComplete="name" {...form.register("fullName")} />
      </FormField>
      <FormField id="email" label="E-mail" error={errors.email?.message} required>
        <Input {...fieldA11y("email", errors.email?.message)} type="email" autoComplete="email" {...form.register("email")} />
      </FormField>
      <FormField id="phone" label="WhatsApp (opcional)" error={errors.phone?.message} description="Usado apenas para contato sobre seus cursos.">
        <Input {...fieldA11y("phone", errors.phone?.message, true)} type="tel" autoComplete="tel" placeholder="(94) 90000-0000" {...form.register("phone")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="password" label="Senha" error={errors.password?.message} description="Mínimo de 8 caracteres, com letras e números." required>
          <PasswordInput {...fieldA11y("password", errors.password?.message, true)} autoComplete="new-password" {...form.register("password")} />
        </FormField>
        <FormField id="confirmPassword" label="Confirmar senha" error={errors.confirmPassword?.message} required>
          <PasswordInput {...fieldA11y("confirmPassword", errors.confirmPassword?.message)} autoComplete="new-password" {...form.register("confirmPassword")} />
        </FormField>
      </div>
      <div className="space-y-3 rounded-md border bg-muted/40 p-4">
        <Controller
          control={form.control}
          name="acceptTerms"
          render={({ field }) => (
            <div className="flex items-start gap-3">
              <Checkbox id="acceptTerms" checked={field.value === true} onCheckedChange={(c) => field.onChange(c === true)} aria-invalid={!!errors.acceptTerms} />
              <Label htmlFor="acceptTerms" className="text-sm leading-5 font-normal">
                Li e aceito os <Link href="/termos" target="_blank" className="font-medium text-brand-green-700 underline">termos de uso</Link>.
              </Label>
            </div>
          )}
        />
        {errors.acceptTerms ? <p role="alert" className="text-xs font-medium text-destructive">{errors.acceptTerms.message}</p> : null}
        <Controller
          control={form.control}
          name="acceptPrivacy"
          render={({ field }) => (
            <div className="flex items-start gap-3">
              <Checkbox id="acceptPrivacy" checked={field.value === true} onCheckedChange={(c) => field.onChange(c === true)} aria-invalid={!!errors.acceptPrivacy} />
              <Label htmlFor="acceptPrivacy" className="text-sm leading-5 font-normal">
                Li e aceito a <Link href="/privacidade" target="_blank" className="font-medium text-brand-green-700 underline">política de privacidade</Link>.
              </Label>
            </div>
          )}
        />
        {errors.acceptPrivacy ? <p role="alert" className="text-xs font-medium text-destructive">{errors.acceptPrivacy.message}</p> : null}
      </div>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Criando conta…" : "Criar conta"}
      </Button>
      <p className="text-xs text-muted-foreground">Criar uma conta não libera automaticamente cursos pagos. A matrícula em cursos gratuitos é feita na página de cada curso.</p>
    </form>
  );
}
