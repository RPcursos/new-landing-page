"use client";

import {
  Award, BadgePercent, ShoppingBag, BookOpen, ClipboardList, FolderTree, GraduationCap, LayoutDashboard, LogOut, Mail, Menu, ScrollText, Settings, ShieldQuestion, Users,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

const GROUPS = [
  { title: "Geral", links: [{ href: "/admin", label: "Painel", icon: LayoutDashboard }] },
  {
    title: "Acadêmico",
    links: [
      { href: "/admin/pedidos", label: "Pedidos", icon: ShoppingBag },
      { href: "/admin/alunos", label: "Alunos", icon: Users },
      { href: "/admin/matriculas", label: "Matrículas", icon: ClipboardList },
      { href: "/admin/certificados", label: "Certificados", icon: Award },
      { href: "/admin/convites", label: "Convites", icon: Mail },
    ],
  },
  {
    title: "Catálogo",
    links: [
      { href: "/admin/cursos", label: "Cursos", icon: BookOpen },
      { href: "/admin/categorias", label: "Categorias", icon: FolderTree },
      { href: "/admin/promocoes", label: "Promoções", icon: BadgePercent },
    ],
  },
  {
    title: "Sistema",
    links: [
      { href: "/admin/configuracoes", label: "Configurações", icon: Settings },
      { href: "/admin/solicitacoes", label: "Solicitações", icon: ShieldQuestion },
      { href: "/admin/auditoria", label: "Auditoria", icon: ScrollText },
    ],
  },
];

function NavList({ onNavigate, pendingOrders = 0 }: { onNavigate?: () => void; pendingOrders?: number }) {
  const pathname = usePathname();
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  return (
    <nav aria-label="Administração" className="flex flex-col gap-5">
      {GROUPS.map((g) => (
        <div key={g.title}>
          <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/50">{g.title}</p>
          <ul className="flex flex-col gap-0.5">
            {g.links.map(({ href, label, icon: Icon }) => (
              <li key={href}>
                <Link
                  href={href}
                  onClick={onNavigate}
                  aria-current={active(href) ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white",
                    active(href) && "bg-white/15 text-white",
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" /> {label}
                  {href === "/admin/pedidos" && pendingOrders > 0 ? (
                    <span className="ml-auto rounded-full bg-gold-500 px-2 py-0.5 text-xs font-bold text-[#18231e]" aria-label={`${pendingOrders} aguardando pagamento`}>{pendingOrders}</span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function Footer({ name }: { name: string }) {
  return (
    <div className="mt-auto space-y-2 border-t border-white/10 pt-4">
      <p className="truncate px-3 text-xs text-white/60">{name}</p>
      <Link href="/aluno" className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-white/80 hover:bg-white/10"><GraduationCap className="size-4" /> Área do aluno</Link>
      <form action={signOutAction}>
        <button type="submit" className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-white/80 hover:bg-white/10"><LogOut className="size-4" /> Sair</button>
      </form>
    </div>
  );
}

export function AdminSidebar({ name, brand, pendingOrders }: { name: string; brand: string; pendingOrders: number }) {
  return (
    <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col gap-6 overflow-y-auto bg-brand-green-900 p-4 lg:flex">
      <Link href="/admin" className="px-3 font-heading text-lg font-bold text-white">{brand}<span className="block text-xs font-normal text-gold-500">Administração</span></Link>
      <NavList pendingOrders={pendingOrders} />
      <Footer name={name} />
    </aside>
  );
}

export function AdminMobileNav({ name, brand, pendingOrders }: { name: string; brand: string; pendingOrders: number }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Abrir menu"><Menu className="size-6" /></Button>
      </SheetTrigger>
      <SheetContent side="left" className="flex w-72 flex-col gap-6 border-0 bg-brand-green-900 p-4 text-white">
        <SheetHeader className="p-0"><SheetTitle className="text-white">{brand}</SheetTitle></SheetHeader>
        <NavList onNavigate={() => setOpen(false)} pendingOrders={pendingOrders} />
        <Footer name={name} />
      </SheetContent>
    </Sheet>
  );
}
