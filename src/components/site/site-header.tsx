import Link from "next/link";
import { Logo } from "@/components/site/logo";
import { MainNav } from "@/components/site/main-nav";
import { MobileNav } from "@/components/site/mobile-nav";
import { Button } from "@/components/ui/button";
import type { SiteSettings } from "@/lib/settings";

export function SiteHeader({ settings, promoBanner }: { settings: SiteSettings; promoBanner?: string | null }) {
  return (
    <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/85">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:shadow">
        Pular para o conteúdo
      </a>
      {promoBanner ? (
        <div className="bg-brand-green-800 px-4 py-2 text-center text-sm text-white">
          <Link href="/promocoes" className="underline-offset-4 hover:underline">
            {promoBanner}
          </Link>
        </div>
      ) : null}
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <Logo name={settings.company.name} logoUrl={settings.company.logo_url} />
        <MainNav />
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link href="/login">Entrar</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link href="/cursos">Conhecer os cursos</Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
