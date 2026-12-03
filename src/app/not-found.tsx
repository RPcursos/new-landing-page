import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main id="conteudo" className="container-page flex flex-1 flex-col items-center justify-center py-24 text-center">
      <p className="font-heading text-6xl font-extrabold text-brand-green-800">404</p>
      <h1 className="mt-4 text-2xl font-bold">Página não encontrada</h1>
      <p className="mt-2 text-muted-foreground">O endereço pode ter mudado ou o conteúdo não está mais disponível.</p>
      <div className="mt-6 flex gap-3">
        <Button asChild><Link href="/">Ir para o início</Link></Button>
        <Button asChild variant="outline"><Link href="/cursos">Ver cursos</Link></Button>
      </div>
    </main>
  );
}
