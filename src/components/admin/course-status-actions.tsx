"use client";

import { Copy, ImageUp } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { deleteCourseAction, duplicateCourseAction, setCourseStatusAction, uploadCourseCoverAction } from "@/lib/actions/admin/courses";
import { ConfirmAction } from "./confirm-action";
import { useAction } from "./use-action";

export function CourseStatusActions({ id, status, lessonCount }: { id: string; status: "draft" | "published" | "archived"; lessonCount: number }) {
  const router = useRouter();
  return (
    <div className="flex flex-wrap gap-2">
      {status !== "published" ? (
        <ConfirmAction
          trigger={<Button size="sm">Publicar</Button>}
          title="Publicar o curso?"
          description={lessonCount === 0 ? "Atenção: o curso ainda não tem aulas. Ele aparecerá no catálogo, mas os alunos não terão conteúdo para estudar." : "O curso ficará visível no catálogo público."}
          action={() => setCourseStatusAction(id, "published")}
        />
      ) : (
        <ConfirmAction trigger={<Button size="sm" variant="outline">Voltar para rascunho</Button>} title="Despublicar?" description="O curso sai do catálogo. Alunos matriculados mantêm o acesso." action={() => setCourseStatusAction(id, "draft")} />
      )}
      {status !== "archived" ? (
        <ConfirmAction trigger={<Button size="sm" variant="outline">Arquivar</Button>} title="Arquivar o curso?" description="O curso sai do catálogo e não aceita novas matrículas. Alunos matriculados mantêm o acesso e os certificados continuam válidos." action={() => setCourseStatusAction(id, "archived")} />
      ) : null}
      <ConfirmAction
        trigger={<Button size="sm" variant="outline"><Copy className="size-4" /> Duplicar</Button>}
        title="Duplicar o curso?"
        description="Cria um rascunho com os mesmos dados, módulos e aulas."
        action={() => duplicateCourseAction(id)}
        onSuccess={(d) => router.push(`/admin/cursos/${(d as { id: string }).id}`)}
      />
      <ConfirmAction
        trigger={<Button size="sm" variant="ghost" className="text-destructive">Excluir</Button>}
        title="Excluir definitivamente?"
        description="Só é possível excluir cursos sem matrículas. Prefira arquivar."
        destructive
        typeToConfirm="EXCLUIR"
        action={() => deleteCourseAction(id)}
        onSuccess={() => router.push("/admin/cursos")}
      />
    </div>
  );
}

export function CoverUpload({ id }: { id: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const { pending, error, run } = useAction();
  return (
    <div className="space-y-2">
      <input
        ref={ref}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        id="cover-file"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const fd = new FormData();
          fd.set("file", file);
          run(() => uploadCourseCoverAction(id, fd));
          e.target.value = "";
        }}
      />
      <Button type="button" variant="outline" size="sm" disabled={pending} onClick={() => ref.current?.click()}>
        <ImageUp className="size-4" /> {pending ? "Enviando…" : "Enviar capa"}
      </Button>
      <p className="text-xs text-muted-foreground">JPG, PNG ou WebP até 2 MB. Proporção recomendada 16:9 (1280×720).</p>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
    </div>
  );
}
