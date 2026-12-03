import type { Metadata } from "next";
import { Logo } from "@/components/site/logo";
import { StudentNav } from "@/components/student/student-nav";
import { requireStudent } from "@/lib/auth/dal";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { title: { default: "Área do aluno", template: "%s | Área do aluno" }, robots: { index: false, follow: false } };

export default async function StudentLayout({ children }: LayoutProps<"/aluno">) {
  const [user, settings] = await Promise.all([requireStudent(), getSiteSettings()]);
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-white">
        <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2">Pular para o conteúdo</a>
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo name={settings.company.name} logoUrl={settings.company.logo_url} />
          <div className="flex items-center gap-2">
            <StudentNav isAdmin={user.isAdmin} />
          </div>
        </div>
      </header>
      <main id="conteudo" className="flex-1">{children}</main>
    </div>
  );
}
