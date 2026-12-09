import type { Metadata } from "next";
import { AdminMobileNav, AdminSidebar } from "@/components/admin/admin-nav";
import { requireAdmin } from "@/lib/auth/dal";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { default: "Administração", template: "%s | Administração" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const [user, settings] = await Promise.all([requireAdmin(), getSiteSettings()]);
  const { data: pendingOrders } = await (await createClient()).rpc("admin_pending_enrollment_requests");
  const brand = settings.company.name;
  return (
    <div className="flex min-h-screen bg-background">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-4 focus:py-2">Pular para o conteúdo</a>
      <AdminSidebar name={user.fullName} brand={brand} pendingOrders={pendingOrders ?? 0} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-white px-4 lg:hidden">
          <AdminMobileNav name={user.fullName} brand={brand} pendingOrders={pendingOrders ?? 0} />
          <span className="font-heading font-bold">Administração</span>
        </header>
        <main id="conteudo" className="flex-1">{children}</main>
      </div>
    </div>
  );
}
