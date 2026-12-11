import { Award, BookOpen, ClipboardCheck, GraduationCap, Hourglass, ShieldQuestion, ShoppingBag, UserPlus, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, Panel } from "@/components/admin/admin-page";
import { ProgressChart } from "@/components/admin/progress-chart";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Painel" };

type Stats = {
  total_students: number;
  active_students: number;
  new_students_month: number;
  published_courses: number;
  active_enrollments: number;
  completed_enrollments: number;
  issued_certificates: number;
  pending_certificates: number;
  progress_distribution: number[];
  open_privacy_requests: number;
};

const ACTIONS: Record<string, string> = {
  "student.created": "Aluno cadastrado",
  "enrollment.created": "Matrícula criada",
  "enrollment.status_changed": "Matrícula alterada",
  "enrollment.updated": "Matrícula atualizada",
  "enrollment.self_created": "Inscrição pelo aluno",
  "student.updated": "Aluno atualizado",
  "student.deleted": "Aluno excluído",
  "invitation.created": "Convite criado",
  "invitation.revoked": "Convite revogado",
  "legal.accepted": "Termos aceitos",
  "legal.published": "Documento legal publicado",
  "settings.updated": "Configurações alteradas",
  "material.uploaded": "Material enviado",
  "course.duplicated": "Curso duplicado",
  "course.deleted": "Curso excluído",
  "progress.corrected": "Progresso corrigido",
  "certificate.issued": "Certificado emitido",
  "certificate.revoked": "Certificado revogado",
  "course.published": "Curso publicado",
  "course.updated": "Curso atualizado",
  "invitation.accepted": "Convite aceito",
  "enrollment_request.created": "Novo pedido de matrícula",
  "enrollment_request.approved": "Pedido aprovado",
  "enrollment_request.rejected": "Pedido recusado",
  "enrollment_request.cancelled": "Pedido cancelado pelo aluno",
};

export default async function AdminDashboard() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: stats }, { data: recent }, { data: pendingOrders }] = await Promise.all([
    supabase.rpc("admin_dashboard_stats"),
    supabase.from("audit_logs").select("id, action, entity_type, created_at").order("created_at", { ascending: false }).limit(8),
    supabase.rpc("admin_pending_enrollment_requests"),
  ]);
  const s = (stats ?? {}) as Partial<Stats>;
  const tiles = [
    { label: "Pedidos aguardando pagamento", value: pendingOrders ?? 0, hint: "confirmar e liberar acesso", icon: ShoppingBag, href: "/admin/pedidos?status=pending" },
    { label: "Alunos", value: s.total_students, hint: `${s.active_students ?? 0} ativos`, icon: Users, href: "/admin/alunos" },
    { label: "Novos no mês", value: s.new_students_month, icon: UserPlus, href: "/admin/alunos" },
    { label: "Cursos publicados", value: s.published_courses, icon: BookOpen, href: "/admin/cursos" },
    { label: "Matrículas ativas", value: s.active_enrollments, icon: GraduationCap, href: "/admin/matriculas" },
    { label: "Cursos concluídos", value: s.completed_enrollments, icon: ClipboardCheck, href: "/admin/matriculas?status=completed" },
    { label: "Certificados emitidos", value: s.issued_certificates, icon: Award, href: "/admin/certificados" },
    { label: "Certificados pendentes", value: s.pending_certificates, hint: "concluídos sem certificado", icon: Hourglass, href: "/admin/certificados" },
    { label: "Solicitações abertas", value: s.open_privacy_requests, icon: ShieldQuestion, href: "/admin/solicitacoes" },
  ];

  return (
    <AdminPage
      title="Painel"
      description="Visão geral com dados reais da plataforma."
      actions={
        <>
          <Button asChild variant="outline"><Link href="/admin/cursos/novo">Novo curso</Link></Button>
          <Button asChild><Link href="/admin/alunos/novo">Cadastrar aluno</Link></Button>
        </>
      }
    >
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map(({ label, value, hint, icon: Icon, href }) => (
          <li key={label}>
            <Link href={href} className="flex h-full flex-col gap-2 rounded-lg border bg-white p-4 transition-colors hover:border-brand-green-700/40">
              <span className="flex items-center gap-2 text-sm text-muted-foreground"><Icon className="size-4 text-brand-green-700" aria-hidden="true" /> {label}</span>
              <span className="font-heading text-3xl font-bold tabular-nums">{value ?? 0}</span>
              {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-6 grid gap-6 lg:grid-cols-5">
        <Panel title="Progresso das matrículas" description="Matrículas ativas e concluídas por faixa de progresso." className="lg:col-span-3">
          <ProgressChart values={s.progress_distribution ?? []} />
        </Panel>
        <Panel title="Atividade recente" className="lg:col-span-2" actions={<Button asChild variant="ghost" size="sm"><Link href="/admin/auditoria">Ver tudo</Link></Button>}>
          {recent?.length ? (
            <ul className="divide-y text-sm">
              {recent.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2.5">
                  <span>{ACTIONS[r.action] ?? r.action}</span>
                  <time className="shrink-0 text-xs text-muted-foreground" dateTime={r.created_at}>{formatDateTime(r.created_at)}</time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nenhuma atividade registrada ainda.</p>
          )}
        </Panel>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">O painel não exibe faturamento: pagamentos são tratados fora da plataforma, diretamente com a equipe comercial.</p>
    </AdminPage>
  );
}
