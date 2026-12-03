"use client";

import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";

export type CourseOption = { id: string; title: string; status: string };

export function CourseMultiSelect({ courses, value, onChange, id = "courses" }: { courses: CourseOption[]; value: string[]; onChange: (ids: string[]) => void; id?: string }) {
  const [q, setQ] = useState("");
  const filtered = useMemo(() => {
    const n = q.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
    return courses.filter((c) => c.title.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().includes(n));
  }, [courses, q]);
  const toggle = (cid: string, on: boolean) => onChange(on ? [...value, cid] : value.filter((v) => v !== cid));
  return (
    <div className="rounded-md border">
      <div className="border-b p-2">
        <Input aria-label="Filtrar cursos" placeholder="Filtrar cursos…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <ul id={id} className="max-h-64 overflow-y-auto p-2" aria-label="Cursos">
        {filtered.map((c) => (
          <li key={c.id}>
            <label className="flex cursor-pointer items-start gap-2 rounded px-2 py-1.5 text-sm hover:bg-muted">
              <Checkbox checked={value.includes(c.id)} onCheckedChange={(v) => toggle(c.id, v === true)} className="mt-0.5" />
              <span>{c.title}{c.status !== "published" ? <span className="ml-1 text-xs text-muted-foreground">({c.status === "draft" ? "rascunho" : "arquivado"})</span> : null}</span>
            </label>
          </li>
        ))}
        {!filtered.length ? <li className="px-2 py-3 text-sm text-muted-foreground">Nenhum curso encontrado.</li> : null}
      </ul>
      <p className="border-t px-3 py-2 text-xs text-muted-foreground">{value.length} curso(s) selecionado(s)</p>
    </div>
  );
}
