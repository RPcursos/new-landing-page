"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { requestEnrollmentAction } from "@/lib/actions/student";
import { enrollmentRequestSchema } from "@/lib/validation/student";

type Values = z.input<typeof enrollmentRequestSchema>;

/** Confirma o WhatsApp e cria o pedido de matrícula (o servidor redireciona para a página do pedido). */
export function EnrollmentRequestForm({ courseId, slug, phone }: { courseId: string; slug: string; phone: string | null }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<Values>({ resolver: zodResolver(enrollmentRequestSchema), defaultValues: { phone: phone ?? "" } });
  const fieldError = form.formState.errors.phone?.message;

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={form.handleSubmit((values) => {
        setError(null);
        startTransition(async () => {
          const res = await requestEnrollmentAction(courseId, slug, values);
          if (res && !res.ok) {
            setError(res.error);
            const msg = res.fieldErrors?.phone?.[0];
            if (msg) form.setError("phone", { message: msg });
          }
        });
      })}
    >
      {error ? <FormAlert>{error}</FormAlert> : null}
      <FormField id="phone" label="Seu WhatsApp (com DDD)" error={fieldError} description="Usamos este número para confirmar o pagamento e liberar o seu acesso.">
        <Input {...fieldA11y("phone", fieldError, true)} type="tel" inputMode="tel" autoComplete="tel" placeholder="(94) 98108-4394" {...form.register("phone")} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Enviando pedido…" : "Fazer pedido de matrícula"}
      </Button>
    </form>
  );
}
