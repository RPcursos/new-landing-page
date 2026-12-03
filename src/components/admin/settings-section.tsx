"use client";

import { Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveSettingsAction, uploadBrandingAction } from "@/lib/actions/admin/content";
import type { SettingsKey } from "@/lib/validation/admin";
import { useAction } from "./use-action";

export type FieldDef =
  | { name: string; label: string; type: "text" | "textarea"; description?: string; rows?: number }
  | { name: string; label: string; type: "image"; target: "logo" | "favicon" | "hero" | "banner" | "og"; description?: string }
  | { name: string; label: string; type: "checkbox"; description?: string }
  | { name: string; label: string; type: "list"; description?: string };

type Item = { title: string; text: string };
type Values = Record<string, string | boolean | Item[] | null>;

function ImageField({ def, value, onChange }: { def: Extract<FieldDef, { type: "image" }>; value: string; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const { pending, error, run } = useAction();
  return (
    <FormField id={def.name} label={def.label} description={def.description}>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input id={def.name} value={value} onChange={(e) => onChange(e.target.value)} placeholder="https://…" />
        <input ref={ref} type="file" className="sr-only" accept={def.target === "favicon" ? "image/png,image/x-icon" : "image/png,image/jpeg,image/webp"} onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const fd = new FormData();
          fd.set("file", f);
          fd.set("target", def.target);
          run(() => uploadBrandingAction(fd), { onSuccess: (d) => d && onChange(d.url), refresh: false });
          e.target.value = "";
        }} />
        <Button type="button" variant="outline" disabled={pending} onClick={() => ref.current?.click()}><Upload className="size-4" /> {pending ? "Enviando…" : "Enviar"}</Button>
      </div>
      {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
    </FormField>
  );
}

export function SettingsSection({ section, fields, initial }: { section: SettingsKey; fields: FieldDef[]; initial: Values }) {
  const [values, setValues] = useState<Values>(initial);
  const { pending, error, fieldErrors, run } = useAction();
  const set = (k: string, v: Values[string]) => setValues((s) => ({ ...s, [k]: v }));

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveSettingsAction(section, values)); }}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      {fields.map((f) => {
        const err = fieldErrors[f.name]?.[0];
        if (f.type === "image") return <ImageField key={f.name} def={f} value={(values[f.name] as string) ?? ""} onChange={(v) => set(f.name, v)} />;
        if (f.type === "checkbox") {
          return (
            <label key={f.name} className="flex items-start gap-2 text-sm">
              <Checkbox checked={!!values[f.name]} onCheckedChange={(c) => set(f.name, c === true)} className="mt-0.5" />
              <span>{f.label}{f.description ? <span className="block text-xs text-muted-foreground">{f.description}</span> : null}</span>
            </label>
          );
        }
        if (f.type === "list") {
          const list = (values[f.name] as Item[]) ?? [];
          return (
            <fieldset key={f.name} className="space-y-2">
              <legend className="text-sm font-medium">{f.label}</legend>
              {f.description ? <p className="text-xs text-muted-foreground">{f.description}</p> : null}
              {err ? <p role="alert" className="text-xs text-destructive">{err}</p> : null}
              {list.map((it, i) => (
                <div key={i} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row">
                  <Input aria-label={`Título ${i + 1}`} value={it.title} onChange={(e) => set(f.name, list.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)))} placeholder="Título" className="sm:w-56" />
                  <Input aria-label={`Texto ${i + 1}`} value={it.text} onChange={(e) => set(f.name, list.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))} placeholder="Texto" />
                  <Button type="button" variant="ghost" size="icon" aria-label="Remover item" onClick={() => set(f.name, list.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
                </div>
              ))}
              {list.length < 8 ? <Button type="button" variant="outline" size="sm" onClick={() => set(f.name, [...list, { title: "", text: "" }])}><Plus className="size-4" /> Adicionar</Button> : null}
            </fieldset>
          );
        }
        return (
          <FormField key={f.name} id={`${section}-${f.name}`} label={f.label} description={f.description} error={err}>
            {f.type === "textarea" ? (
              <Textarea id={`${section}-${f.name}`} rows={f.rows ?? 4} value={(values[f.name] as string) ?? ""} onChange={(e) => set(f.name, e.target.value)} />
            ) : (
              <Input id={`${section}-${f.name}`} value={(values[f.name] as string) ?? ""} onChange={(e) => set(f.name, e.target.value)} />
            )}
          </FormField>
        );
      })}
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</Button>
    </form>
  );
}
