"use client";

import { GraduationCap } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { enrollSelfAction } from "@/lib/actions/student";

/** Matrícula gratuita. Visitantes são levados ao cadastro e retornam ao curso. */
export function EnrollButton({ courseId, courseSlug }: { courseId: string; courseSlug: string }) {
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="lg"
      className="w-full"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const res = await enrollSelfAction(courseId, courseSlug);
          if (res && !res.ok) toast.error(res.error);
        })
      }
    >
      <GraduationCap className="size-5" /> {pending ? "Processando…" : "Inscrever-se gratuitamente"}
    </Button>
  );
}
