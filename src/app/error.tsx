"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main id="conteudo" className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
      <h1 className="text-2xl font-bold">Algo deu errado</h1>
      <p className="mt-2 max-w-md text-muted-foreground">Não foi possível carregar esta página. Tente novamente; se o problema continuar, fale com a equipe.</p>
      <Button className="mt-6" onClick={reset}>Tentar novamente</Button>
    </main>
  );
}
