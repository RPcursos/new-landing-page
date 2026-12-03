"use client";

import { CheckCircle2, ChevronLeft, ChevronRight, Circle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { setLessonCompletionAction, touchLessonAction } from "@/lib/actions/student";

export function LessonTouch({ lessonId }: { lessonId: string }) {
  useEffect(() => {
    void touchLessonAction(lessonId);
  }, [lessonId]);
  return null;
}

export function LessonActions({
  lessonId,
  initiallyCompleted,
  prevHref,
  nextHref,
}: {
  lessonId: string;
  initiallyCompleted: boolean;
  prevHref: string | null;
  nextHref: string | null;
}) {
  const router = useRouter();
  const [completed, setCompleted] = useState(initiallyCompleted);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const target = !completed;
    startTransition(async () => {
      const res = await setLessonCompletionAction(lessonId, target);
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      setCompleted(target);
      if (target) {
        toast.success(res.data?.status === "completed" ? "Parabéns! Você concluiu o curso." : "Aula marcada como concluída.");
        if (nextHref && res.data?.status !== "completed") router.push(nextHref);
        else router.refresh();
      } else {
        toast("Conclusão da aula removida.");
        router.refresh();
      }
    });
  }

  return (
    <div className="flex flex-col gap-3 border-t pt-6 sm:flex-row sm:items-center sm:justify-between">
      <Button onClick={toggle} disabled={pending} variant={completed ? "outline" : "default"} size="lg" data-testid="toggle-complete" aria-pressed={completed}>
        {completed ? <CheckCircle2 className="size-5 text-brand-green-700" /> : <Circle className="size-5" />}
        {pending ? "Salvando…" : completed ? "Aula concluída" : "Marcar como concluída"}
      </Button>
      <div className="flex gap-2">
        {prevHref ? (
          <Button asChild variant="outline"><Link href={prevHref}><ChevronLeft className="size-4" /> Anterior</Link></Button>
        ) : null}
        {nextHref ? (
          <Button asChild variant="outline"><Link href={nextHref}>Próxima <ChevronRight className="size-4" /></Link></Button>
        ) : null}
      </div>
    </div>
  );
}
