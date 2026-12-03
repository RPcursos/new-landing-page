"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/types";

/** Executa uma Server Action, mostra toast e atualiza os dados da página. */
export function useAction() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[] | undefined>>({});

  function run<T>(fn: () => Promise<ActionResult<T>>, opts: { onSuccess?: (data: T | undefined) => void; refresh?: boolean } = {}) {
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      try {
        const res = await fn();
        if (res.ok) {
          if (res.message) toast.success(res.message);
          opts.onSuccess?.(res.data);
          if (opts.refresh !== false) router.refresh();
        } else {
          setError(res.error);
          setFieldErrors(res.fieldErrors ?? {});
          toast.error(res.error);
        }
      } catch (err) {
        if (err && typeof err === "object" && "digest" in err) throw err;
        setError("Não foi possível concluir a operação.");
        toast.error("Não foi possível concluir a operação.");
      }
    });
  }
  return { pending, error, fieldErrors, run, setError };
}
