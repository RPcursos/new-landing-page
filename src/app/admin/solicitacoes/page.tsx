import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, StatusBadge } from "@/components/admin/admin-page";
import { PrivacyRequestControl } from "@/components/admin/content-managers";
import { EmptyState } from "@/components/shared/empty-state";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Solicitações" };
const KIND = { support: "Suporte", data_correction: "Correção de dados", account_deletion: "Exclusão de conta" } as const;

export default async function RequestsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: requests } = await supabase.from("privacy_requests").select("*").order("created_at", { ascending: false }).limit(200);
  const ids = [...new Set((requests ?? []).map((r) => r.user_id))];
  const { data: users } = ids.length ? await supabase.from("profiles").select("id, full_name").in("id", ids) : { data: [] };
  const name = new Map((users ?? []).map((u) => [u.id, u.full_name]));
  return (
    <AdminPage title="Solicitações de alunos" description="Suporte e direitos do titular (LGPD). Exclusões de conta são feitas na página do aluno; contas com certificados devem ser desativadas, não excluídas.">
      {requests?.length ? (
        <ul className="space-y-3">
          {requests.map((r) => (
            <li key={r.id} className="space-y-2 rounded-lg border bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium"><Link href={`/admin/alunos/${r.user_id}`} className="text-brand-green-800 hover:underline">{name.get(r.user_id) ?? "—"}</Link> · {KIND[r.kind]}</p>
                <span className="flex items-center gap-2 text-xs text-muted-foreground">{formatDateTime(r.created_at)}<StatusBadge tone={r.kind === "account_deletion" ? "red" : "blue"}>{KIND[r.kind]}</StatusBadge></span>
              </div>
              <p className="whitespace-pre-wrap text-sm">{r.message}</p>
              <PrivacyRequestControl id={r.id} status={r.status} note={r.resolution_note} />
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nenhuma solicitação" />}
    </AdminPage>
  );
}
