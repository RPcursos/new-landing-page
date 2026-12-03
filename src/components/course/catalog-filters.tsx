"use client";

import { SlidersHorizontal, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Option = { value: string; label: string };

export function CatalogFilters({
  categories,
  modalities,
  priceRanges,
  sortOptions,
}: {
  categories: Option[];
  modalities: readonly Option[];
  priceRanges: readonly Option[];
  sortOptions: readonly Option[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const [showFilters, setShowFilters] = useState(false);

  function update(next: Record<string, string | null>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v === null || v === "" || v === "todos") sp.delete(k);
      else sp.set(k, v);
    }
    sp.delete("pagina");
    startTransition(() => router.push(`${pathname}${sp.size ? `?${sp}` : ""}`, { scroll: false }));
  }

  const hasFilters = ["q", "categoria", "modalidade", "preco", "promocao", "ordem"].some((k) => params.get(k));

  return (
    <div className="rounded-lg border bg-white p-4 shadow-xs" aria-busy={pending}>
      <form
        role="search"
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: q.trim() || null });
        }}
      >
        <Label htmlFor="busca" className="sr-only">Pesquisar cursos</Label>
        <Input id="busca" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Pesquisar por nome do curso" maxLength={80} />
        <Button type="submit" aria-label="Pesquisar"><Search className="size-4" /><span className="hidden sm:inline">Pesquisar</span></Button>
      </form>
      <Button type="button" variant="outline" className="mt-3 w-full sm:hidden" aria-expanded={showFilters} aria-controls="filtros-catalogo" onClick={() => setShowFilters((v) => !v)}>
        <SlidersHorizontal className="size-4" /> {showFilters ? "Ocultar filtros" : "Filtros e ordenação"}
      </Button>
      <div id="filtros-catalogo" className={`${showFilters ? "block" : "hidden"} sm:block`}>
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <FilterSelect id="f-categoria" label="Categoria" value={params.get("categoria") ?? "todos"} options={[{ value: "todos", label: "Todas as categorias" }, ...categories]} onChange={(v) => update({ categoria: v })} />
        <FilterSelect id="f-modalidade" label="Modalidade" value={params.get("modalidade") ?? "todos"} options={[{ value: "todos", label: "Todas" }, ...modalities]} onChange={(v) => update({ modalidade: v })} />
        <FilterSelect id="f-preco" label="Preço do curso" value={params.get("preco") ?? "todos"} options={[{ value: "todos", label: "Qualquer preço" }, ...priceRanges]} onChange={(v) => update({ preco: v })} />
        <FilterSelect id="f-ordem" label="Ordenar por" value={params.get("ordem") ?? "relevancia"} options={sortOptions} onChange={(v) => update({ ordem: v === "relevancia" ? null : v })} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Checkbox id="f-promocao" checked={params.get("promocao") === "1"} onCheckedChange={(c) => update({ promocao: c === true ? "1" : null })} />
          <Label htmlFor="f-promocao">Somente cursos em promoção</Label>
        </div>
        {hasFilters ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setQ("");
              startTransition(() => router.push(pathname, { scroll: false }));
            }}
          >
            <X className="size-4" /> Limpar filtros
          </Button>
        ) : null}
      </div>
      </div>
    </div>
  );
}

function FilterSelect({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: readonly Option[]; onChange: (v: string) => void }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}
