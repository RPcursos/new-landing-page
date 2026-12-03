import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/** Campo com rótulo, descrição e mensagem de erro associadas via aria-describedby. */
export function FormField({
  id,
  label,
  error,
  description,
  required,
  children,
  className,
}: {
  id: string;
  label: ReactNode;
  error?: string;
  description?: ReactNode;
  required?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id}>
        {label}
        {required ? <span className="text-destructive" aria-hidden="true"> *</span> : null}
      </Label>
      {children}
      {description && !error ? <p id={`${id}-desc`} className="text-xs text-muted-foreground">{description}</p> : null}
      {error ? <p id={`${id}-error`} role="alert" className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  );
}

export function fieldA11y(id: string, error?: string, hasDescription = false) {
  return {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hasDescription ? `${id}-desc` : undefined,
  } as const;
}

export function FormAlert({ tone = "error", children }: { tone?: "error" | "success" | "info"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "rounded-md border px-4 py-3 text-sm",
        tone === "error" && "border-destructive/30 bg-destructive/5 text-destructive",
        tone === "success" && "border-brand-green-700/30 bg-brand-green-50 text-brand-green-800",
        tone === "info" && "border-gold-500/40 bg-gold-100/60 text-[#5c4415]",
      )}
    >
      {children}
    </div>
  );
}
