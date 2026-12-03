"use client";

import { Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { savePromotionAction } from "@/lib/actions/admin/content";
import { formatCents } from "@/lib/format";
import { useAction } from "./use-action";

export type PromoCourse = { id: string; title: string; price_cents: number | null; pricing_type: string; certificate_price_cents: number | null; certificate_available: boolean };
export type PromoDefaults = {
  title: string;
  description: string;
  kind: "course_price" | "certificate_price" | "certificate_combo";
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  is_featured: boolean;
  banner_image_url: string;
  combo_quantity: string;
  combo_price: string;
  items: { course_id: string; price: string }[];
};

export function PromotionForm({ id, defaults, courses }: { id: string | null; defaults: PromoDefaults; courses: PromoCourse[] }) {
  const router = useRouter();
  const [v, setV] = useState(defaults);
  const { pending, error, fieldErrors, run } = useAction();
  const set = <K extends keyof PromoDefaults>(k: K, val: PromoDefaults[K]) => setV((s) => ({ ...s, [k]: val }));
  const eligible = courses.filter((c) => (v.kind === "course_price" ? c.pricing_type === "paid" && c.price_cents : c.certificate_available && c.certificate_price_cents));
  const fe = (k: string) => fieldErrors[k]?.[0];
  const original = (cid: string) => {
    const c = courses.find((x) => x.id === cid);
    return v.kind === "course_price" ? c?.price_cents : c?.certificate_price_cents;
  };

  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        run(
          () =>
            savePromotionAction(id, {
              ...v,
              starts_at: v.starts_at ? new Date(v.starts_at).toISOString() : "",
              ends_at: v.ends_at ? new Date(v.ends_at).toISOString() : null,
              items: v.kind === "certificate_combo" ? [] : v.items.filter((i) => i.course_id),
            }),
          { onSuccess: (d) => { if (!id && d) router.push(`/admin/promocoes/${d.id}`); } },
        );
      }}
    >
      {error ? <FormAlert>{error}</FormAlert> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="p-title" label="Título" required error={fe("title")} className="sm:col-span-2"><Input id="p-title" value={v.title} onChange={(e) => set("title", e.target.value)} /></FormField>
        <FormField id="p-desc" label="Descrição" className="sm:col-span-2"><Textarea id="p-desc" rows={2} value={v.description} onChange={(e) => set("description", e.target.value)} /></FormField>
        <FormField id="p-kind" label="Tipo">
          <select id="p-kind" value={v.kind} onChange={(e) => setV({ ...v, kind: e.target.value as PromoDefaults["kind"], items: [] })} className="h-10 w-full rounded-md border bg-white px-3 text-sm" disabled={!!id}>
            <option value="course_price">Preço promocional de curso</option>
            <option value="certificate_price">Preço promocional de certificado</option>
            <option value="certificate_combo">Combo de certificados</option>
          </select>
        </FormField>
        <FormField id="p-banner" label="Banner (URL, opcional)" error={fe("banner_image_url")}><Input id="p-banner" value={v.banner_image_url} onChange={(e) => set("banner_image_url", e.target.value)} /></FormField>
        <FormField id="p-start" label="Início" required error={fe("starts_at")}><Input id="p-start" type="datetime-local" value={v.starts_at} onChange={(e) => set("starts_at", e.target.value)} /></FormField>
        <FormField id="p-end" label="Término" error={fe("ends_at")} description="Vazio = sem data de término. Promoções vencidas deixam de aparecer automaticamente."><Input id="p-end" type="datetime-local" value={v.ends_at} onChange={(e) => set("ends_at", e.target.value)} /></FormField>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.is_active} onCheckedChange={(c) => set("is_active", c === true)} /> Ativa</label>
        <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.is_featured} onCheckedChange={(c) => set("is_featured", c === true)} /> Destacar no topo do site</label>
      </div>

      {v.kind === "certificate_combo" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="p-qty" label="Quantidade de certificados" required error={fe("combo_quantity")}><Input id="p-qty" type="number" min={2} max={50} value={v.combo_quantity} onChange={(e) => set("combo_quantity", e.target.value)} /></FormField>
          <FormField id="p-cprice" label="Preço do combo (R$)" required error={fe("combo_price")}><Input id="p-cprice" value={v.combo_price} onChange={(e) => set("combo_price", e.target.value)} placeholder="100,00" /></FormField>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="font-semibold">Cursos e preços promocionais</p>
          {fe("items") ? <p role="alert" className="text-sm text-destructive">{fe("items")}</p> : null}
          {!eligible.length ? <p className="text-sm text-muted-foreground">Nenhum curso elegível: {v.kind === "course_price" ? "é preciso haver cursos pagos com preço definido." : "é preciso haver cursos com preço de certificado definido."}</p> : null}
          {v.items.map((it, i) => (
            <div key={i} className="flex flex-col gap-2 rounded-md border p-3 sm:flex-row sm:items-end">
              <FormField id={`item-${i}`} label="Curso" className="flex-1">
                <select id={`item-${i}`} value={it.course_id} onChange={(e) => set("items", v.items.map((x, j) => (j === i ? { ...x, course_id: e.target.value } : x)))} className="h-10 w-full rounded-md border bg-white px-3 text-sm">
                  <option value="">Selecione…</option>
                  {eligible.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </FormField>
              <FormField id={`price-${i}`} label={`Preço promocional${it.course_id ? ` (de ${formatCents(original(it.course_id))})` : ""}`} className="sm:w-56">
                <Input id={`price-${i}`} value={it.price} onChange={(e) => set("items", v.items.map((x, j) => (j === i ? { ...x, price: e.target.value } : x)))} placeholder="0,00" />
              </FormField>
              <Button type="button" variant="ghost" size="icon" aria-label="Remover curso" onClick={() => set("items", v.items.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
            </div>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => set("items", [...v.items, { course_id: "", price: "" }])} disabled={!eligible.length}><Plus className="size-4" /> Adicionar curso</Button>
        </div>
      )}
      <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar promoção"}</Button>
    </form>
  );
}
