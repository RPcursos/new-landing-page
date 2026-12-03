import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, StatusBadge } from "@/components/admin/admin-page";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { deletePromotionAction, setPromotionActiveAction } from "@/lib/actions/admin/content";
import { requireAdmin } from "@/lib/auth/dal";
import { formatCents, formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Promoções" };
const KIND = { course_price: "Preço de curso", certificate_price: "Preço de certificado", certificate_combo: "Combo de certificados" } as const;

export default async function PromotionsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: promos } = await supabase.from("promotions").select("*, promotion_courses(count)").order("starts_at", { ascending: false });
  const now = new Date();
  return (
    <AdminPage title="Promoções" description="Promoções só aparecem no site dentro do período e quando ativas. Não há contadores regressivos." actions={<Button asChild><Link href="/admin/promocoes/novo"><Plus className="size-4" /> Nova promoção</Link></Button>}>
      {promos?.length ? (
        <ul className="space-y-3">
          {promos.map((p) => {
            const started = new Date(p.starts_at) <= now;
            const ended = p.ends_at ? new Date(p.ends_at) <= now : false;
            const state = !p.is_active ? { l: "Inativa", t: "gray" as const } : ended ? { l: "Encerrada", t: "gray" as const } : !started ? { l: "Agendada", t: "blue" as const } : { l: "No ar", t: "green" as const };
            return (
              <li key={p.id} className="flex flex-col gap-3 rounded-lg border bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold"><Link href={`/admin/promocoes/${p.id}`} className="hover:underline">{p.title}</Link></p>
                  <p className="text-sm text-muted-foreground">
                    {KIND[p.kind]} · {p.kind === "certificate_combo" ? `${p.combo_quantity} por ${formatCents(p.combo_price_cents)}` : `${p.promotion_courses?.[0]?.count ?? 0} curso(s)`} · de {formatDateTime(p.starts_at)} {p.ends_at ? `até ${formatDateTime(p.ends_at)}` : "(sem término)"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone={state.t}>{state.l}</StatusBadge>
                  <ConfirmAction trigger={<Button variant="outline" size="sm">{p.is_active ? "Encerrar" : "Ativar"}</Button>} title={p.is_active ? "Encerrar promoção?" : "Ativar promoção?"} action={setPromotionActiveAction.bind(null, p.id, !p.is_active)} />
                  <ConfirmAction trigger={<Button variant="ghost" size="sm" className="text-destructive">Excluir</Button>} title="Excluir promoção?" destructive action={deletePromotionAction.bind(null, p.id)} />
                </div>
              </li>
            );
          })}
        </ul>
      ) : <EmptyState title="Nenhuma promoção" />}
    </AdminPage>
  );
}
