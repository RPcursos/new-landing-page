"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import type { z } from "zod";
import { FormAlert, FormField, fieldA11y } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { saveCourseAction } from "@/lib/actions/admin/courses";
import { courseSchema, type CourseInput } from "@/lib/validation/admin";
import { useAction } from "./use-action";

const sel = "h-10 w-full rounded-md border bg-white px-3 text-sm";

export function CourseForm({ id, defaults, categories }: { id: string | null; defaults: CourseInput; categories: { id: string; name: string }[] }) {
  const router = useRouter();
  const { pending, error, fieldErrors, run } = useAction();
  const form = useForm<CourseInput, unknown, z.output<typeof courseSchema>>({ resolver: zodResolver(courseSchema), defaultValues: defaults });
  const e = form.formState.errors as Record<string, { message?: string } | undefined>;
  const err = (k: string) => e[k]?.message ?? fieldErrors[k]?.[0];
  const pricing = useWatch({ control: form.control, name: "pricing_type" });
  const certAvailable = useWatch({ control: form.control, name: "certificate_available" });

  const text = (name: keyof CourseInput, label: string, opts: { required?: boolean; description?: string; area?: number; type?: string; className?: string } = {}) => (
    <FormField id={name} label={label} required={opts.required} error={err(name)} description={opts.description} className={opts.className}>
      {opts.area ? (
        <Textarea {...fieldA11y(name, err(name), !!opts.description)} rows={opts.area} {...form.register(name)} />
      ) : (
        <Input {...fieldA11y(name, err(name), !!opts.description)} type={opts.type ?? "text"} {...form.register(name)} />
      )}
    </FormField>
  );
  const toggle = (name: "self_enrollment_enabled" | "certificate_available" | "is_featured", label: string, description?: string) => (
    <div className="flex items-start justify-between gap-4 rounded-md border p-3">
      <label htmlFor={name} className="text-sm"><span className="font-medium">{label}</span>{description ? <span className="block text-xs text-muted-foreground">{description}</span> : null}{err(name) ? <span role="alert" className="block text-xs text-destructive">{err(name)}</span> : null}</label>
      <Controller control={form.control} name={name} render={({ field }) => <Switch id={name} checked={!!field.value} onCheckedChange={field.onChange} />} />
    </div>
  );

  return (
    <form
      noValidate
      className="space-y-8"
      onSubmit={form.handleSubmit((v) => run(() => saveCourseAction(id, v), { onSuccess: (d) => { if (!id && d) router.push(`/admin/cursos/${d.id}`); } }))}
    >
      {error ? <FormAlert>{error}</FormAlert> : null}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-base font-bold">Informações principais</legend>
        {text("title", "Título", { required: true, className: "sm:col-span-2" })}
        {text("slug", "Endereço (slug)", { description: "Vazio = gerado a partir do título. Alterar o slug muda a URL pública." })}
        <FormField id="category_id" label="Categoria">
          <select id="category_id" className={sel} {...form.register("category_id")}>
            <option value="">Sem categoria</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </FormField>
        {text("short_description", "Descrição curta", { area: 2, className: "sm:col-span-2", description: "Exibida nos cards do catálogo (até 400 caracteres)." })}
        {text("description", "Descrição completa", { area: 6, className: "sm:col-span-2", description: "Aceita parágrafos, listas (- item) e **negrito**." })}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-3 text-base font-bold">Detalhes</legend>
        {text("workload_hours", "Carga horária (horas)", { type: "number" })}
        {text("workload_label", "Texto da carga horária", { description: "Opcional. Ex.: 80h a 120h" })}
        {text("duration_label", "Duração", { description: "Ex.: 3 meses" })}
        {text("level", "Nível")}
        <FormField id="modality" label="Modalidade">
          <select id="modality" className={sel} {...form.register("modality")}>
            <option value="online">Online</option><option value="presencial">Presencial</option><option value="hibrido">Híbrido</option>
          </select>
        </FormField>
        {text("instructor_name", "Instrutor(a)")}
        {text("target_audience", "Público-alvo", { area: 3, className: "sm:col-span-3" })}
        {text("prerequisites", "Pré-requisitos", { area: 2, className: "sm:col-span-3" })}
        {text("objectives", "Objetivos", { area: 4, className: "sm:col-span-3", description: "Um objetivo por linha." })}
        {text("market_relevance", "Relevância no mercado", { area: 3, className: "sm:col-span-3" })}
        {text("instructor_bio", "Sobre o(a) instrutor(a)", { area: 2, className: "sm:col-span-3" })}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-base font-bold">Acesso e preço</legend>
        <FormField id="pricing_type" label="Tipo de acesso">
          <select id="pricing_type" className={sel} {...form.register("pricing_type", { onChange: (ev) => { if (ev.target.value !== "free") form.setValue("self_enrollment_enabled", false); } })}>
            <option value="free">Gratuito</option><option value="paid">Pago</option><option value="on_request">Sob consulta</option>
          </select>
        </FormField>
        {pricing !== "free" ? text("price", pricing === "paid" ? "Preço (R$)" : "Preço de referência (R$, opcional)", { description: "Ex.: 199,90" }) : <div />}
        {toggle("self_enrollment_enabled", "Permitir autoinscrição", "Somente cursos gratuitos. Cursos pagos são liberados pelo administrador após a confirmação comercial.")}
        {toggle("is_featured", "Destacar na página inicial")}
        {text("commercial_conditions", "Condições comerciais", { area: 2, className: "sm:col-span-2", description: "Texto informativo exibido na página do curso." })}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-base font-bold">Certificado</legend>
        {toggle("certificate_available", "Oferece certificado")}
        {certAvailable ? text("certificate_price", "Preço do certificado (R$)", { description: "Vazio = sem valor informado." }) : <div />}
        {certAvailable ? (
          <FormField id="certificate_release_mode" label="Liberação do certificado" className="sm:col-span-2">
            <select id="certificate_release_mode" className={sel} {...form.register("certificate_release_mode")}>
              <option value="manual">Manual — o administrador emite após confirmar o pagamento</option>
              <option value="automatic">Automática — emitido ao concluir o curso</option>
            </select>
          </FormField>
        ) : null}
      </fieldset>

      <div className="sticky bottom-0 -mx-5 flex gap-2 border-t bg-white/95 px-5 py-3 backdrop-blur">
        <Button type="submit" disabled={pending}>{pending ? "Salvando…" : id ? "Salvar alterações" : "Criar curso"}</Button>
      </div>
    </form>
  );
}
