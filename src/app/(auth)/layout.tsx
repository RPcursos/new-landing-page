import type { Metadata } from "next";
import Image from "next/image";
import { Logo } from "@/components/site/logo";
import { getSiteSettings } from "@/lib/settings";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AuthLayout({ children }: LayoutProps<"/">) {
  const settings = await getSiteSettings();
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col px-4 py-8 sm:px-10">
        <Logo name={settings.company.name} logoUrl={settings.company.logo_url} />
        <main id="conteudo" className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
      <div className="relative hidden bg-brand-green-800 lg:block">
        <Image src="/images/auth-estudantes.jpg" alt="" fill sizes="50vw" className="object-cover opacity-60" priority />
        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-green-900 to-transparent p-12 text-white">
          <p className="max-w-md font-heading text-2xl font-bold leading-snug">{settings.home.hero_title}</p>
          <p className="mt-3 max-w-md text-white/85">{settings.home.hero_subtitle}</p>
        </div>
      </div>
    </div>
  );
}
