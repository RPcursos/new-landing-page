"use client";

import { ArrowDown, ArrowUp, FileText, Link2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { FormAlert, FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addMaterialLinkAction,
  deleteLessonAction,
  deleteMaterialAction,
  deleteModuleAction,
  reorderAction,
  saveLessonAction,
  saveModuleAction,
  uploadLessonMaterialAction,
} from "@/lib/actions/admin/courses";
import { ConfirmAction } from "./confirm-action";
import { useAction } from "./use-action";

export type EditorLesson = {
  id: string;
  title: string;
  description: string | null;
  content_type: "video" | "text" | "pdf" | "material" | "external_link";
  duration_minutes: number | null;
  is_required: boolean;
  is_preview: boolean;
  body: string | null;
  video_url: string | null;
  external_url: string | null;
  materials: { id: string; title: string; storage_path: string | null; external_url: string | null }[];
};
export type EditorModule = { id: string; title: string; description: string | null; lessons: EditorLesson[] };

const TYPE_LABEL = { video: "Vídeo", text: "Texto", pdf: "PDF", material: "Material", external_link: "Link externo" } as const;

function move<T>(list: T[], i: number, dir: -1 | 1) {
  const next = [...list];
  const j = i + dir;
  if (j < 0 || j >= next.length) return next;
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}

function ModuleDialog({ courseId, module, open, onOpenChange }: { courseId: string; module: EditorModule | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [title, setTitle] = useState(module?.title ?? "");
  const [description, setDescription] = useState(module?.description ?? "");
  const { pending, error, run } = useAction();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{module ? "Editar módulo" : "Novo módulo"}</DialogTitle></DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveModuleAction(courseId, module?.id ?? null, { title, description }), { onSuccess: () => onOpenChange(false) }); }}>
          {error ? <FormAlert>{error}</FormAlert> : null}
          <FormField id="module-title" label="Título" required><Input id="module-title" value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} /></FormField>
          <FormField id="module-desc" label="Descrição"><Textarea id="module-desc" value={description} onChange={(e) => setDescription(e.target.value)} rows={3} /></FormField>
          <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function LessonDialog({ courseId, modules, moduleId, lesson, open, onOpenChange }: { courseId: string; modules: EditorModule[]; moduleId: string; lesson: EditorLesson | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [v, setV] = useState({
    module_id: moduleId,
    title: lesson?.title ?? "",
    description: lesson?.description ?? "",
    content_type: lesson?.content_type ?? ("text" as EditorLesson["content_type"]),
    duration_minutes: lesson?.duration_minutes?.toString() ?? "",
    is_required: lesson?.is_required ?? true,
    is_preview: lesson?.is_preview ?? false,
    body: lesson?.body ?? "",
    video_url: lesson?.video_url ?? "",
    external_url: lesson?.external_url ?? "",
  });
  const { pending, error, fieldErrors, run } = useAction();
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((s) => ({ ...s, [k]: val }));
  const fe = (k: string) => fieldErrors[k]?.[0];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{lesson ? "Editar aula" : "Nova aula"}</DialogTitle>
          <DialogDescription>Vídeos devem estar hospedados no YouTube, Vimeo ou Google Drive. Não envie vídeos para o armazenamento da plataforma.</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); run(() => saveLessonAction(courseId, lesson?.id ?? null, v), { onSuccess: () => onOpenChange(false) }); }}>
          {error ? <FormAlert>{error}</FormAlert> : null}
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="l-title" label="Título" required error={fe("title")} className="sm:col-span-2"><Input id="l-title" value={v.title} onChange={(e) => set("title", e.target.value)} maxLength={200} /></FormField>
            <FormField id="l-module" label="Módulo">
              <select id="l-module" value={v.module_id} onChange={(e) => set("module_id", e.target.value)} className="h-10 w-full rounded-md border bg-white px-3 text-sm">
                {modules.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}
              </select>
            </FormField>
            <FormField id="l-type" label="Tipo de conteúdo">
              <select id="l-type" value={v.content_type} onChange={(e) => set("content_type", e.target.value as EditorLesson["content_type"])} className="h-10 w-full rounded-md border bg-white px-3 text-sm">
                {Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
              </select>
            </FormField>
            <FormField id="l-duration" label="Duração (minutos)" error={fe("duration_minutes")}><Input id="l-duration" type="number" min={0} value={v.duration_minutes} onChange={(e) => set("duration_minutes", e.target.value)} /></FormField>
            <div className="flex flex-col justify-end gap-2 text-sm">
              <label className="flex items-center gap-2"><Checkbox checked={v.is_required} onCheckedChange={(c) => set("is_required", c === true)} /> Obrigatória para conclusão</label>
              <label className="flex items-center gap-2"><Checkbox checked={v.is_preview} onCheckedChange={(c) => set("is_preview", c === true)} /> Aula de prévia (visível a usuários logados sem matrícula)</label>
            </div>
            {v.content_type === "video" ? (
              <FormField id="l-video" label="Link do vídeo" required error={fe("video_url")} className="sm:col-span-2" description="https://www.youtube.com/watch?v=… · https://vimeo.com/… · link de compartilhamento do Google Drive">
                <Input id="l-video" type="url" value={v.video_url} onChange={(e) => set("video_url", e.target.value)} />
              </FormField>
            ) : null}
            {v.content_type === "external_link" ? (
              <FormField id="l-ext" label="Link externo" required error={fe("external_url")} className="sm:col-span-2"><Input id="l-ext" type="url" value={v.external_url} onChange={(e) => set("external_url", e.target.value)} /></FormField>
            ) : null}
            <FormField id="l-desc" label="Resumo" className="sm:col-span-2"><Textarea id="l-desc" value={v.description} onChange={(e) => set("description", e.target.value)} rows={2} /></FormField>
            <FormField id="l-body" label="Conteúdo em texto" className="sm:col-span-2" description="Aceita parágrafos, títulos (## Título), listas (- item) e **negrito**. Para PDFs e materiais, salve a aula e envie os arquivos na lista de materiais.">
              <Textarea id="l-body" value={v.body} onChange={(e) => set("body", e.target.value)} rows={8} />
            </FormField>
          </div>
          <Button type="submit" disabled={pending}>{pending ? "Salvando…" : "Salvar aula"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Materials({ courseId, lesson }: { courseId: string; lesson: EditorLesson }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const upload = useAction();
  const link = useAction();
  return (
    <div className="mt-2 space-y-2 rounded-md bg-muted/40 p-3 text-sm">
      <p className="font-medium">Materiais</p>
      {lesson.materials.length ? (
        <ul className="space-y-1">
          {lesson.materials.map((m) => (
            <li key={m.id} className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5">{m.storage_path ? <FileText className="size-4" /> : <Link2 className="size-4" />} {m.title}</span>
              <ConfirmAction trigger={<Button variant="ghost" size="sm" aria-label={`Remover ${m.title}`}><Trash2 className="size-4" /></Button>} title="Remover material?" destructive action={() => deleteMaterialAction(courseId, m.id)} />
            </li>
          ))}
        </ul>
      ) : <p className="text-xs text-muted-foreground">Nenhum material.</p>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input aria-label="Título do material" placeholder="Título do material" value={title} onChange={(e) => setTitle(e.target.value)} className="sm:max-w-xs" />
        <input ref={fileRef} type="file" className="sr-only" accept=".pdf,.png,.jpg,.jpeg,.docx,.pptx,.xlsx,.zip" onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const fd = new FormData();
          fd.set("file", f);
          fd.set("title", title || f.name);
          upload.run(() => uploadLessonMaterialAction(courseId, lesson.id, fd), { onSuccess: () => setTitle("") });
          e.target.value = "";
        }} />
        <Button type="button" variant="outline" size="sm" disabled={upload.pending} onClick={() => fileRef.current?.click()}><Upload className="size-4" /> {upload.pending ? "Enviando…" : "Enviar arquivo"}</Button>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input aria-label="Link do material" placeholder="https://… (link externo)" value={url} onChange={(e) => setUrl(e.target.value)} />
        <Button type="button" variant="outline" size="sm" disabled={link.pending || !url} onClick={() => link.run(() => addMaterialLinkAction(courseId, lesson.id, { title: title || url, external_url: url }), { onSuccess: () => { setUrl(""); setTitle(""); } })}><Link2 className="size-4" /> Adicionar link</Button>
      </div>
      <p className="text-xs text-muted-foreground">PDF, imagens, DOCX, PPTX, XLSX ou ZIP até 10 MB. Arquivos ficam privados e só são acessados por alunos matriculados.</p>
      {upload.error || link.error ? <p role="alert" className="text-xs text-destructive">{upload.error ?? link.error}</p> : null}
    </div>
  );
}

export function CurriculumEditor({ courseId, modules }: { courseId: string; modules: EditorModule[] }) {
  const [moduleDialog, setModuleDialog] = useState<{ module: EditorModule | null; key: number } | null>(null);
  const [lessonDialog, setLessonDialog] = useState<{ moduleId: string; lesson: EditorLesson | null; key: number } | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const reorder = useAction();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">{modules.length} módulo(s) · {modules.reduce((s, m) => s + m.lessons.length, 0)} aula(s)</p>
        <Button size="sm" onClick={() => setModuleDialog({ module: null, key: Date.now() })}><Plus className="size-4" /> Novo módulo</Button>
      </div>
      {modules.length === 0 ? <p className="rounded-md border border-dashed p-6 text-center text-sm text-muted-foreground">Nenhum módulo. Crie o primeiro para adicionar aulas.</p> : null}
      <ol className="space-y-3">
        {modules.map((m, mi) => (
          <li key={m.id} className="rounded-lg border">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-muted/40 px-4 py-3">
              <p className="font-semibold"><span className="mr-2 text-muted-foreground">{mi + 1}.</span>{m.title}</p>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="icon" aria-label="Mover módulo para cima" disabled={mi === 0 || reorder.pending} onClick={() => reorder.run(() => reorderAction("modules", courseId, move(modules, mi, -1).map((x) => x.id)))}><ArrowUp className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Mover módulo para baixo" disabled={mi === modules.length - 1 || reorder.pending} onClick={() => reorder.run(() => reorderAction("modules", courseId, move(modules, mi, 1).map((x) => x.id)))}><ArrowDown className="size-4" /></Button>
                <Button variant="ghost" size="icon" aria-label="Editar módulo" onClick={() => setModuleDialog({ module: m, key: Date.now() })}><Pencil className="size-4" /></Button>
                <ConfirmAction trigger={<Button variant="ghost" size="icon" aria-label="Excluir módulo"><Trash2 className="size-4" /></Button>} title="Excluir módulo?" description="Somente módulos sem aulas podem ser excluídos." destructive action={() => deleteModuleAction(courseId, m.id)} />
              </div>
            </div>
            <ol className="divide-y">
              {m.lessons.map((l, li) => (
                <li key={l.id} className="px-4 py-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button type="button" className="text-left text-sm" onClick={() => setExpanded(expanded === l.id ? null : l.id)} aria-expanded={expanded === l.id}>
                      <span className="font-medium">{l.title}</span>
                      <span className="ml-2 text-xs text-muted-foreground">{TYPE_LABEL[l.content_type]}{l.is_required ? "" : " · opcional"}{l.is_preview ? " · prévia" : ""}{l.materials.length ? ` · ${l.materials.length} material(is)` : ""}{!l.body && !l.video_url && !l.external_url && !l.materials.length ? " · sem conteúdo" : ""}</span>
                    </button>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" aria-label="Mover aula para cima" disabled={li === 0 || reorder.pending} onClick={() => reorder.run(() => reorderAction("lessons", courseId, move(m.lessons, li, -1).map((x) => x.id)))}><ArrowUp className="size-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label="Mover aula para baixo" disabled={li === m.lessons.length - 1 || reorder.pending} onClick={() => reorder.run(() => reorderAction("lessons", courseId, move(m.lessons, li, 1).map((x) => x.id)))}><ArrowDown className="size-4" /></Button>
                      <Button variant="ghost" size="icon" aria-label="Editar aula" onClick={() => setLessonDialog({ moduleId: m.id, lesson: l, key: Date.now() })}><Pencil className="size-4" /></Button>
                      <ConfirmAction trigger={<Button variant="ghost" size="icon" aria-label="Excluir aula"><Trash2 className="size-4" /></Button>} title="Excluir aula?" description="Aulas já concluídas por alunos não podem ser excluídas; marque-as como opcionais." destructive action={() => deleteLessonAction(courseId, l.id)} />
                    </div>
                  </div>
                  {expanded === l.id ? <Materials courseId={courseId} lesson={l} /> : null}
                </li>
              ))}
            </ol>
            <div className="border-t px-4 py-2">
              <Button variant="ghost" size="sm" onClick={() => setLessonDialog({ moduleId: m.id, lesson: null, key: Date.now() })}><Plus className="size-4" /> Adicionar aula</Button>
            </div>
          </li>
        ))}
      </ol>
      {moduleDialog ? <ModuleDialog key={moduleDialog.key} courseId={courseId} module={moduleDialog.module} open onOpenChange={(o) => !o && setModuleDialog(null)} /> : null}
      {lessonDialog ? <LessonDialog key={lessonDialog.key} courseId={courseId} modules={modules} moduleId={lessonDialog.moduleId} lesson={lessonDialog.lesson} open onOpenChange={(o) => !o && setLessonDialog(null)} /> : null}
    </div>
  );
}
