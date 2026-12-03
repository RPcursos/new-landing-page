import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, StatusBadge } from "@/components/admin/admin-page";
import { ConfirmAction } from "@/components/admin/confirm-action";
import { EmptyState } from "@/components/shared/empty-state";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { revokeInvitationAction } from "@/lib/actions/admin/students";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Convites" };

export default async function InvitationsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: invitations } = await supabase
    .from("invitations")
    .select("id, created_at, expires_at, used_at, revoked_at, student:profiles(id, full_name), invitation_courses(count)")
    .order("created_at", { ascending: false })
    .limit(100);
  const now = new Date();
  return (
    <AdminPage
      title="Convites"
      description="Links de uso único para o aluno criar a senha. Por segurança, o link só é exibido no momento da geração; para reenviar, gere um novo convite na página do aluno."
      actions={<Button asChild><Link href="/admin/alunos/novo">Convidar aluno</Link></Button>}
    >
      {invitations?.length ? (
        <div className="overflow-x-auto rounded-lg border bg-white">
          <Table>
            <TableHeader><TableRow><TableHead>Aluno</TableHead><TableHead>Criado em</TableHead><TableHead>Expira em</TableHead><TableHead>Cursos</TableHead><TableHead>Status</TableHead><TableHead><span className="sr-only">Ações</span></TableHead></TableRow></TableHeader>
            <TableBody>
              {invitations.map((i) => {
                const state = i.used_at ? { l: "Utilizado", t: "green" as const } : i.revoked_at ? { l: "Revogado", t: "red" as const } : new Date(i.expires_at) <= now ? { l: "Expirado", t: "gray" as const } : { l: "Pendente", t: "gold" as const };
                return (
                  <TableRow key={i.id}>
                    <TableCell>{i.student ? <Link href={`/admin/alunos/${i.student.id}`} className="font-medium text-brand-green-800 hover:underline">{i.student.full_name}</Link> : "—"}</TableCell>
                    <TableCell>{formatDateTime(i.created_at)}</TableCell>
                    <TableCell>{formatDateTime(i.expires_at)}</TableCell>
                    <TableCell className="tabular-nums">{i.invitation_courses?.[0]?.count ?? 0}</TableCell>
                    <TableCell><StatusBadge tone={state.t}>{state.l}</StatusBadge></TableCell>
                    <TableCell>{state.l === "Pendente" ? <ConfirmAction trigger={<Button variant="ghost" size="sm">Revogar</Button>} title="Revogar convite?" description="O link deixará de funcionar imediatamente." destructive action={revokeInvitationAction.bind(null, i.id)} /> : null}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      ) : <EmptyState title="Nenhum convite gerado" />}
    </AdminPage>
  );
}
