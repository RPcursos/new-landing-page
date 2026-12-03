"use client";

import { Award, BookOpen, LayoutDashboard, LogOut, Menu, UserRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/aluno", label: "Painel", icon: LayoutDashboard },
  { href: "/aluno/cursos", label: "Meus cursos", icon: BookOpen },
  { href: "/aluno/certificados", label: "Certificados", icon: Award },
  { href: "/aluno/perfil", label: "Meu perfil", icon: UserRound },
];

function isActive(pathname: string, href: string) {
  return href === "/aluno" ? pathname === "/aluno" : pathname.startsWith(href);
}

export function StudentNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = (onClick?: () => void, mobile = false) => (
    <ul className={cn("flex", mobile ? "flex-col gap-1" : "items-center gap-1")}>
      {LINKS.map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            onClick={onClick}
            aria-current={isActive(pathname, href) ? "page" : undefined}
            className={cn(
              "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-foreground/80 hover:bg-brand-green-50 hover:text-brand-green-800",
              mobile && "py-3 text-base",
              isActive(pathname, href) && "bg-brand-green-50 text-brand-green-800",
            )}
          >
            <Icon className="size-4" aria-hidden="true" /> {label}
          </Link>
        </li>
      ))}
      {isAdmin ? (
        <li>
          <Link href="/admin" onClick={onClick} className={cn("flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-gold-600 hover:bg-gold-100", mobile && "py-3 text-base")}>
            <ShieldCheck className="size-4" aria-hidden="true" /> Administração
          </Link>
        </li>
      ) : null}
    </ul>
  );
  return (
    <>
      <nav aria-label="Área do aluno" className="hidden md:block">{links()}</nav>
      <form action={signOutAction} className="hidden md:block">
        <Button type="submit" variant="ghost" size="sm"><LogOut className="size-4" /> Sair</Button>
      </form>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="md:hidden" aria-label="Abrir menu"><Menu className="size-6" /></Button>
        </SheetTrigger>
        <SheetContent side="right" className="w-[85vw] max-w-sm">
          <SheetHeader><SheetTitle>Área do aluno</SheetTitle></SheetHeader>
          <nav aria-label="Área do aluno (celular)" className="px-4">
            {links(() => setOpen(false), true)}
            <form action={signOutAction} className="mt-6 border-t pt-4">
              <Button type="submit" variant="outline" className="w-full"><LogOut className="size-4" /> Sair</Button>
            </form>
          </nav>
        </SheetContent>
      </Sheet>
    </>
  );
}
