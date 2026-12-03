"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { deleteFaqAction, deleteTestimonialAction, publishLegalDocumentAction, saveFaqAction, saveTestimonialAction, updatePrivacyRequestAction } from "@/lib/actions/admin/content";
import { StatusBadge } from "./admin-page";
import { ConfirmAction } from "./confirm-action";
import { useAction } from "./use-action";

type Faq = { id: string; question: string; answer: string; position: number; is_published: boolean; course_id: string | null; course_title?: string | null };

function FaqDialog({ faq, onClose }: { faq: Faq | null; onClose: () => void }) {
  const [v, setV] = useState({ question: faq?.question ?? "", answer: faq?.answer ?? "", position: String(faq?.position ?? 0), is_published: faq?.is_published ?? true, course_id: faq?.course_id ?? "" });
  const { pending, error, fieldErrors, run } = useAction();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader><DialogTitle>{faq ? "Editar pergunta" : "Nova pergunta"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveFaqAction(faq?.id ?? null, v), { onSuccess: onClose }); }}>
          {error ? <FormAlert>{error}</FormAlert> : null}
          <FormField id="f-q" label="Pergunta" required error={fieldErrors.question?.[0]}><Input id="f-q" value={v.question} onChange={(e) => setV({ ...v, question: e.target.value })} /></FormField>
          <FormField id="f-a" label="Resposta" required error={fieldErrors.answer?.[0]}><Textarea id="f-a" rows={5} value={v.answer} onChange={(e) => setV({ ...v, answer: e.target.value })} /></FormField>
          <div className="flex items-end gap-4">
            <FormField id="f-p" label="Ordem" className="w-28"><Input id="f-p" type="number" min={0} value={v.position} onChange={(e) => setV({ ...v, position: e.target.value })} /></FormField>
            <label className="flex items-center gap-2 pb-2 text-sm"><Checkbox checked={v.is_published} onCheckedChange={(c) => setV({ ...v, is_published: c === true })} /> Publicada</label>
          </div>
          <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FaqManager({ faqs }: { faqs: Faq[] }) {
  const [editing, setEditing] = useState<{ f: Faq | null } | null>(null);
  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing({ f: null })}><Plus className="size-4" /> Nova pergunta</Button>
      <ul className="divide-y rounded-lg border bg-white">
        {faqs.map((f) => (
          <li key={f.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0">
              <p className="font-medium">{f.question}</p>
              <p className="line-clamp-2 text-sm text-muted-foreground">{f.answer}</p>
              {f.course_title ? <p className="text-xs text-muted-foreground">Curso: {f.course_title}</p> : null}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <StatusBadge tone={f.is_published ? "green" : "gold"}>{f.is_published ? "Publicada" : "Em revisão"}</StatusBadge>
              <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => setEditing({ f })}><Pencil className="size-4" /></Button>
              <ConfirmAction trigger={<Button variant="ghost" size="icon" aria-label="Excluir"><Trash2 className="size-4" /></Button>} title="Excluir pergunta?" destructive action={() => deleteFaqAction(f.id)} />
            </div>
          </li>
        ))}
        {!faqs.length ? <li className="p-6 text-center text-sm text-muted-foreground">Nenhuma pergunta cadastrada.</li> : null}
      </ul>
      {editing ? <FaqDialog faq={editing.f} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

type Testimonial = { id: string; author_name: string; author_role: string | null; content: string; course_id: string | null; is_published: boolean; position: number };

function TestimonialDialog({ t, courses, onClose }: { t: Testimonial | null; courses: { id: string; title: string }[]; onClose: () => void }) {
  const [v, setV] = useState({ author_name: t?.author_name ?? "", author_role: t?.author_role ?? "", content: t?.content ?? "", course_id: t?.course_id ?? "", is_published: t?.is_published ?? false, position: String(t?.position ?? 0), consent_confirmed: !!t });
  const { pending, error, fieldErrors, run } = useAction();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t ? "Editar depoimento" : "Novo depoimento"}</DialogTitle>
          <DialogDescription>Cadastre somente depoimentos reais, com autorização do autor para publicação.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveTestimonialAction(t?.id ?? null, v), { onSuccess: onClose }); }}>
          {error ? <FormAlert>{error}</FormAlert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="t-name" label="Nome do autor" required error={fieldErrors.author_name?.[0]}><Input id="t-name" value={v.author_name} onChange={(e) => setV({ ...v, author_name: e.target.value })} /></FormField>
            <FormField id="t-role" label="Ocupação / cidade"><Input id="t-role" value={v.author_role} onChange={(e) => setV({ ...v, author_role: e.target.value })} /></FormField>
          </div>
          <FormField id="t-content" label="Depoimento" required error={fieldErrors.content?.[0]}><Textarea id="t-content" rows={4} value={v.content} onChange={(e) => setV({ ...v, content: e.target.value })} /></FormField>
          <FormField id="t-course" label="Curso (opcional)">
            <select id="t-course" value={v.course_id} onChange={(e) => setV({ ...v, course_id: e.target.value })} className="h-10 w-full rounded-md border bg-white px-3 text-sm">
              <option value="">—</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </FormField>
          <label className="flex items-start gap-2 text-sm"><Checkbox checked={v.consent_confirmed} onCheckedChange={(c) => setV({ ...v, consent_confirmed: c === true })} className="mt-0.5" /> Confirmo que o depoimento é real e que o autor autorizou a publicação.</label>
          {fieldErrors.consent_confirmed ? <p role="alert" className="text-xs text-destructive">{fieldErrors.consent_confirmed[0]}</p> : null}
          <label className="flex items-center gap-2 text-sm"><Checkbox checked={v.is_published} onCheckedChange={(c) => setV({ ...v, is_published: c === true })} /> Publicar no site</label>
          <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function TestimonialManager({ items, courses }: { items: Testimonial[]; courses: { id: string; title: string }[] }) {
  const [editing, setEditing] = useState<{ t: Testimonial | null } | null>(null);
  return (
    <div className="space-y-4">
      <Button onClick={() => setEditing({ t: null })}><Plus className="size-4" /> Novo depoimento</Button>
      <ul className="divide-y rounded-lg border bg-white">
        {items.map((t) => (
          <li key={t.id} className="flex items-start justify-between gap-3 px-4 py-3">
            <div className="min-w-0"><p className="font-medium">{t.author_name}</p><p className="line-clamp-2 text-sm text-muted-foreground">{t.content}</p></div>
            <div className="flex shrink-0 items-center gap-1">
              <StatusBadge tone={t.is_published ? "green" : "gray"}>{t.is_published ? "Publicado" : "Oculto"}</StatusBadge>
              <Button variant="ghost" size="icon" aria-label="Editar" onClick={() => setEditing({ t })}><Pencil className="size-4" /></Button>
              <ConfirmAction trigger={<Button variant="ghost" size="icon" aria-label="Excluir"><Trash2 className="size-4" /></Button>} title="Excluir depoimento?" destructive action={() => deleteTestimonialAction(t.id)} />
            </div>
          </li>
        ))}
        {!items.length ? <li className="p-6 text-center text-sm text-muted-foreground">Nenhum depoimento. A seção de depoimentos só aparece no site quando houver depoimentos publicados.</li> : null}
      </ul>
      {editing ? <TestimonialDialog t={editing.t} courses={courses} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}

export function LegalDocumentForm({ kind, current }: { kind: "terms" | "privacy"; current: { version: string; title: string; content: string } | null }) {
  const [v, setV] = useState({ kind, version: "", title: current?.title ?? (kind === "terms" ? "Termos de Uso" : "Política de Privacidade"), content: current?.content ?? "" });
  const { pending, error, fieldErrors, run } = useAction();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => publishLegalDocumentAction(v), { onSuccess: () => setV((s) => ({ ...s, version: "" })) }); }}>
      {error ? <FormAlert>{error}</FormAlert> : null}
      <p className="text-sm text-muted-foreground">Versão vigente: <strong>{current?.version ?? "nenhuma"}</strong>. Publicar cria uma nova versão; as anteriores são mantidas no histórico e o aceite de cada aluno registra a versão aceita.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id={`${kind}-version`} label="Identificador da nova versão" required error={fieldErrors.version?.[0]} description="Ex.: 2027-01-v2"><Input id={`${kind}-version`} value={v.version} onChange={(e) => setV({ ...v, version: e.target.value })} /></FormField>
        <FormField id={`${kind}-title`} label="Título" required><Input id={`${kind}-title`} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></FormField>
      </div>
      <FormField id={`${kind}-content`} label="Conteúdo" required error={fieldErrors.content?.[0]} description="Aceita títulos (## Título), listas e **negrito**."><Textarea id={`${kind}-content`} rows={16} value={v.content} onChange={(e) => setV({ ...v, content: e.target.value })} className="font-mono text-sm" /></FormField>
      <Button type="submit" disabled={pending || !v.version}>{pending ? "Publicando…" : "Publicar nova versão"}</Button>
    </form>
  );
}

export function PrivacyRequestControl({ id, status, note }: { id: string; status: string; note: string | null }) {
  const [s, setS] = useState(status);
  const [n, setN] = useState(note ?? "");
  const { pending, run } = useAction();
  return (
    <form className="flex flex-col gap-2 sm:flex-row sm:items-center" onSubmit={(e) => { e.preventDefault(); run(() => updatePrivacyRequestAction(id, s, n)); }}>
      <select aria-label="Status" value={s} onChange={(e) => setS(e.target.value)} className="h-9 rounded-md border bg-white px-2 text-sm">
        <option value="open">Aberta</option><option value="in_progress">Em andamento</option><option value="resolved">Resolvida</option><option value="rejected">Não atendida</option>
      </select>
      <Input aria-label="Resposta ao aluno" value={n} onChange={(e) => setN(e.target.value)} placeholder="Resposta visível ao aluno" className="h-9" />
      <Button type="submit" size="sm" disabled={pending}>Salvar</Button>
    </form>
  );
}
