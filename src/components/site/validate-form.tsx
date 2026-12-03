"use client";

import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function ValidateForm({ defaultCode }: { defaultCode: string }) {
  const router = useRouter();
  const [code, setCode] = useState(defaultCode);
  const [pending, startTransition] = useTransition();
  return (
    <form
      className="flex flex-col gap-3 rounded-lg border bg-white p-5 sm:flex-row sm:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        const value = code.trim().toUpperCase();
        if (value) startTransition(() => router.push(`/validar-certificado?codigo=${encodeURIComponent(value)}`));
      }}
    >
      <div className="flex flex-1 flex-col gap-1.5">
        <Label htmlFor="codigo">Código de autenticidade</Label>
        <Input id="codigo" value={code} onChange={(e) => setCode(e.target.value)} placeholder="RP-XXXX-XXXX-XXXX-XXXX" autoCapitalize="characters" spellCheck={false} maxLength={40} className="font-mono uppercase" />
      </div>
      <Button type="submit" size="lg" disabled={pending}><Search className="size-4" /> {pending ? "Validando…" : "Validar"}</Button>
    </form>
  );
}
