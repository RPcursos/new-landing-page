"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { createStudentAction, type CreatedStudent } from "@/lib/actions/admin/students";
import { formatDateTime } from "@/lib/format";
import { createStudentSchema } from "@/lib/validation/admin";
import { CourseMultiSelect, type CourseOption } from "./course-multi-select";
import { SecretReveal } from "./secret-reveal";
import { useAction } from "./use-action";

type Values = z.input<typeof createStudentSchema>;

export function StudentCreateForm({ courses, siteName, loginUrl }: { courses: CourseOption[]; siteName: string; loginUrl: string }) {
  const [created, setCreated] = useState<CreatedStudent | null>(null);
  const { pending, error, fieldErrors, run } = useAction();
  const form = useForm<Values>({
    resolver: zodResolver(createStudentSchema),
    defaultValues: { mode: "invite", full_name: "", email: "", phone: "", username: "", send_email: false, course_ids: [], commercial_confirmation: "", expires_in_days: 7 },
  });
  const mode = useWatch({ control: form.control, name: "mode" });
  const sendEmail = useWatch({ control: form.control, name: "send_email" });
  const e = form.formState.errors;
  const err = (k: keyof Values) => (e[k]?.message as string | undefined) ?? fieldErrors[k]?.[0];

  if (created) {
    const first = form.getValues("full_name").split(" ")[0];
    return (
      <div className="space-y-6">
        <FormAlert tone="success">Aluno cadastrado com sucesso.</FormAlert>
        {created.mode === "invite-link" && created.inviteUrl ? (
          <SecretReveal
            items={[
              { label: "Link de convite (uso único)", value: created.inviteUrl, mono: true },
              { label: "Válido até", value: formatDateTime(created.expiresAt) },
            ]}
            shareText={`Olá, ${first}! Seu acesso à plataforma da ${siteName} está pronto. Acesse o link para criar sua senha: ${created.inviteUrl} (válido até ${formatDateTime(created.expiresAt)}).`}
          />
        ) : null}
        {created.mode === "credentials" && created.temporaryPassword ? (
          <SecretReveal
            items={[
              { label: "Usuário", value: created.username, mono: true },
              { label: "Senha temporária", value: created.temporaryPassword, mono: true },
              { label: "Expira em", value: formatDateTime(created.expiresAt) },
            ]}
            shareText={`Olá, ${first}! Seu acesso à plataforma da ${siteName}: entre em ${loginUrl} com o usuário ${created.username} e a senha temporária ${created.temporaryPassword}. No primeiro acesso você vai definir uma nova senha.`}
          />
        ) : null}
        {created.mode === "invite-email" ? <FormAlert tone="info">O convite foi enviado por e-mail. O aluno define a senha ao clicar no link.</FormAlert> : null}
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link href={`/admin/alunos/${created.studentId}`}>Ver aluno</Link></Button>
          <Button variant="outline" onClick={() => { setCreated(null); form.reset(); }}>Cadastrar outro</Button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate className="space-y-6" onSubmit={form.handleSubmit((v) => run(() => createStudentAction(v), { onSuccess: (d) => d && setCreated(d), refresh: false }))}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <fieldset className="space-y-3">
        <legend className="mb-2 font-semibold">Forma de acesso</legend>
        <Controller
          control={form.control}
          name="mode"
          render={({ field }) => (
            <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3 sm:grid-cols-2">
              <label className="flex cursor-pointer gap-3 rounded-lg border bg-white p-4 has-[[data-state=checked]]:border-brand-green-700 has-[[data-state=checked]]:bg-brand-green-50">
                <RadioGroupItem value="invite" className="mt-1" />
                <span><span className="block font-semibold">Convite</span><span className="text-sm text-muted-foreground">O aluno recebe um link de uso único (WhatsApp ou e-mail) e cria a própria senha.</span></span>
              </label>
              <label className="flex cursor-pointer gap-3 rounded-lg border bg-white p-4 has-[[data-state=checked]]:border-brand-green-700 has-[[data-state=checked]]:bg-brand-green-50">
                <RadioGroupItem value="credentials" className="mt-1" />
                <span><span className="block font-semibold">Usuário e senha temporária</span><span className="text-sm text-muted-foreground">Para quem não tem e-mail. A senha é trocada obrigatoriamente no primeiro acesso.</span></span>
              </label>
            </RadioGroup>
          )}
        />
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="full_name" label="Nome completo" required error={err("full_name")} className="sm:col-span-2">
          <Input {...fieldA11y("full_name", err("full_name"))} {...form.register("full_name")} />
        </FormField>
        <FormField id="username" label="Nome de usuário (opcional)" error={err("username")} description="Se vazio, é gerado a partir do nome.">
          <Input {...fieldA11y("username", err("username"), true)} autoComplete="off" {...form.register("username")} />
        </FormField>
        <FormField id="phone" label="Telefone (opcional)" error={err("phone")}>
          <Input {...fieldA11y("phone", err("phone"))} type="tel" {...form.register("phone")} />
        </FormField>
        {mode === "invite" ? (
          <>
            <div className="flex items-start gap-2 sm:col-span-2">
              <Controller control={form.control} name="send_email" render={({ field }) => <Checkbox id="send_email" checked={!!field.value} onCheckedChange={(v) => field.onChange(v === true)} className="mt-0.5" />} />
              <label htmlFor="send_email" className="text-sm">Enviar o convite por e-mail <span className="text-muted-foreground">(requer SMTP configurado; o e-mail é confirmado quando o aluno clica no link)</span></label>
            </div>
            {sendEmail ? (
              <FormField id="email" label="E-mail do aluno" required error={err("email")} className="sm:col-span-2">
                <Input {...fieldA11y("email", err("email"))} type="email" {...form.register("email")} />
              </FormField>
            ) : (
              <p className="text-sm text-muted-foreground sm:col-span-2">Será gerado um link para você enviar pelo WhatsApp. O aluno poderá vincular e confirmar um e-mail depois, no perfil.</p>
            )}
          </>
        ) : null}
        {!(mode === "invite" && sendEmail) ? (
          <FormField id="expires_in_days" label={mode === "invite" ? "Validade do link (dias)" : "Validade da senha temporária (dias)"} error={err("expires_in_days")}>
            <Input {...fieldA11y("expires_in_days", err("expires_in_days"))} type="number" min={1} max={30} {...form.register("expires_in_days")} />
          </FormField>
        ) : null}
      </div>

      <div className="space-y-2">
        <p className="font-semibold">Matricular nos cursos (opcional)</p>
        <Controller control={form.control} name="course_ids" render={({ field }) => <CourseMultiSelect courses={courses} value={field.value ?? []} onChange={field.onChange} />} />
        <FormField id="commercial_confirmation" label="Confirmação comercial (opcional)" description="Ex.: pagamento confirmado via PIX em 03/12. Fica registrado na matrícula.">
          <Input {...fieldA11y("commercial_confirmation", undefined, true)} {...form.register("commercial_confirmation")} />
        </FormField>
      </div>

      <Button type="submit" size="lg" disabled={pending}>{pending ? "Cadastrando…" : "Cadastrar aluno"}</Button>
    </form>
  );
}
