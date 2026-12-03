"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deleteCategoryAction, saveCategoryAction } from "@/lib/actions/admin/courses";
import { ConfirmAction } from "./confirm-action";
import { StatusBadge } from "./admin-page";
import { useAction } from "./use-action";

type Category = { id: string; name: string; slug: string; description: string | null; image_url: string | null; position: number; is_active: boolean; courses: number };

function CategoryDialog({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const [v, setV] = useState({
    name: category?.name ?? "",
    slug: category?.slug ?? "",
    description: category?.description ?? "",
    image_url: category?.image_url ?? "",
    position: String(category?.position ?? 0),
    is_active: category?.is_active ?? true,
  });
  const { pending, error, fieldErrors, run } = useAction();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{category ? "Editar categoria" : "Nova categoria"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveCategoryAction(category?.id ?? null, v), { onSuccess: onClose }); }}>
          {error ? <FormAlert>{error}</FormAlert> : null}
          <FormField id="c-name" label="Nome" required error={fieldErrors.name?.[0]}><Input id="c-name" value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} /></FormField>
          <FormField id="c-slug" label="Endereço (slug)" error={fieldErrors.slug?.[0]} description="Vazio = gerado a partir do nome."><Input id="c-slug" value={v.slug} onChange={(e) => setV({ ...v, slug: e.target.value })} /></FormField>
          <FormField id="c-desc" label="Descrição"><Textarea id="c-desc" rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></FormField>
          <FormField id="c-img" label="Imagem (URL)" error={fieldErrors.image_url?.[0]}><Input id="c-img" value={v.image_url} onChange={(e) => setV({ ...v, image_url: e.target.value })} /></FormField>
          <div className="flex items-end gap-4">
            <FormField id="c-pos" label="Ordem" className="w-28"><Input id="c-pos" type="number" min={0} value={v.position} onChange={(e) => setV({ ...v, position: e.target.value })} /></FormField>
            <label className="flex items-center gap-2 pb-2 text-sm"><Checkbox checked={v.is_active} onCheckedChange={(c) => setV({ ...v, is_active: c === true })} /> Ativa</label>
          </div>
          <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CategoryManager({ categories }: { categories: Category[] }) {
  const [editing, setEditing] = useState<{ c: Category | null } | null>(null);
  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing({ c: null })}><Plus className="size-4" /> Nova categoria</Button>
      <ul className="divide-y rounded-lg border bg-white">
        {categories.map((c) => (
          <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
            <div>
              <p className="font-medium">{c.name} <span className="text-xs text-muted-foreground">/{c.slug}</span></p>
              <p className="text-xs text-muted-foreground">{c.courses} curso(s) · ordem {c.position}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={c.is_active ? "green" : "gray"}>{c.is_active ? "Ativa" : "Inativa"}</StatusBadge>
              <Button variant="ghost" size="icon" aria-label={`Editar ${c.name}`} onClick={() => setEditing({ c })}><Pencil className="size-4" /></Button>
              <ConfirmAction trigger={<Button variant="ghost" size="icon" aria-label={`Excluir ${c.name}`}><Trash2 className="size-4" /></Button>} title="Excluir categoria?" description="Somente categorias sem cursos podem ser excluídas." destructive action={() => deleteCategoryAction(c.id)} />
            </div>
          </li>
        ))}
        {!categories.length ? <li className="p-6 text-center text-sm text-muted-foreground">Nenhuma categoria.</li> : null}
      </ul>
      {editing ? <CategoryDialog category={editing.c} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
