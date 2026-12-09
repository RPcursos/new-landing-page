import type { Metadata } from "next";
import Link from "next/link";
import { AdminPage, StatusBadge } from "@/components/admin/admin-page";
import { EnrollmentRequestActions } from "@/components/admin/enrollment-request-actions";
import { EmptyState } from "@/components/shared/empty-state";
import { WhatsAppIcon } from "@/components/shared/whatsapp-icon";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth/dal";
import { siteUrl } from "@/lib/env";
import { formatCents, formatDateTime } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { createClient } from "@/lib/supabase/server";
import { studentWhatsapp, whatsappLink, whatsappMessages } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Pedidos de matrícula" };

const STATUS = {
  pending: { label: "Aguardando pagamento", tone: "gold" },
  approved: { label: "Acesso liberado", tone: "green" },
  rejected: { label: "Recusado", tone: "red" },
  cancelled: { label: "Cancelado pelo aluno", tone: "gray" },
} as const;
type Status = keyof typeof STATUS;

export default async function EnrollmentRequestsPage({ searchParams }: PageProps<"/admin/pedidos">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (Object.keys(STATUS) as Status[]).find((s) => s === sp.status);
  const supabase = await createClient();
  const released = typeof sp.liberado === "string" && /^PED-[A-Z0-9]{6}$/.test(sp.liberado) ? sp.liberado : null;
  const [{ data: rows }, settings, { data: approved }] = await Promise.all([
    supabase.rpc("admin_list_enrollment_requests", status ? { p_status: status } : {}),
    getSiteSettings(),
    released ? supabase.rpc("admin_list_enrollment_requests", { p_status: "approved" }) : Promise.resolve({ data: null }),
  ]);
  const justReleased = released ? (approved ?? []).find((r) => r.code === released) : undefined;
  const justReleasedWa = justReleased ? studentWhatsapp(justReleased.phone) : null;
  const filters: { label: string; value?: Status }[] = [{ label: "Todos" }, ...(Object.keys(STATUS) as Status[]).map((s) => ({ label: STATUS[s].label, value: s }))];

  return (
    <AdminPage
      title="Pedidos de matrícula"
      description="Alunos que pediram matrícula pelo site. Confira o comprovante recebido no WhatsApp e libere o acesso. Também dá para chamar o aluno com uma mensagem pronta."
    >
      {justReleased ? (
        <div role="status" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-green-700/30 bg-brand-green-50 p-4 text-sm" data-testid="released-banner">
          <p><strong>Acesso liberado</strong> para {justReleased.student_name} no curso {justReleased.course_title} ({justReleased.code}).</p>
          {justReleasedWa ? (
            <Button asChild size="sm" variant="whatsapp">
              <a href={whatsappLink(justReleasedWa, whatsappMessages.enrollmentApproved({ name: justReleased.student_name, code: justReleased.code, course: justReleased.course_title, loginUrl: `${siteUrl}/login` }))} target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon className="size-4" /> Avisar no WhatsApp<span className="sr-only"> (abre em nova aba)</span>
              </a>
            </Button>
          ) : null}
        </div>
      ) : null}
      <nav aria-label="Filtrar por status" className="mb-4 flex flex-wrap gap-2 text-sm">
        {filters.map((f) => (
          <Link
            key={f.label}
            href={f.value ? `/admin/pedidos?status=${f.value}` : "/admin/pedidos"}
            aria-current={status === f.value ? "page" : undefined}
            className={`rounded-full border px-3 py-1 ${status === f.value ? "border-brand-green-700 bg-brand-green-700 text-white" : "bg-white hover:bg-muted"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>
      {rows?.length ? (
        <ul className="space-y-3" data-testid="admin-orders">
          {rows.map((r) => {
            const amount = r.amount_cents != null ? formatCents(r.amount_cents) : null;
            const wa = studentWhatsapp(r.phone);
            const pendingLink = wa ? whatsappLink(wa, whatsappMessages.enrollmentPending({ name: r.student_name, code: r.code, course: r.course_title, amount, pixKey: settings.payment.pix_key })) : null;
            const approvedLink = wa ? whatsappLink(wa, whatsappMessages.enrollmentApproved({ name: r.student_name, code: r.code, course: r.course_title, loginUrl: `${siteUrl}/login` })) : null;
            const st = STATUS[r.status as Status];
            return (
              <li key={r.id} className="space-y-3 rounded-lg border bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold tracking-wider">{r.code}</p>
                    <p className="font-medium">
                      <Link href={`/admin/alunos/${r.student_id}`} className="text-brand-green-800 hover:underline">{r.student_name}</Link> · {r.course_title}
                    </p>
                  </div>
                  <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
                </div>
                <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-4">
                  <div><dt className="text-xs text-muted-foreground">WhatsApp</dt><dd>{r.phone ?? "—"}{r.phone && !wa ? " (verificar número)" : ""}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">E-mail</dt><dd className="break-all">{r.student_email ?? "—"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Valor</dt><dd>{amount ?? "A combinar"}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Pedido em</dt><dd>{formatDateTime(r.created_at)}</dd></div>
                </dl>
                {r.decided_at ? (
                  <p className="text-xs text-muted-foreground">
                    {st.label} em {formatDateTime(r.decided_at)}{r.decided_by_name && r.status !== "cancelled" ? ` por ${r.decided_by_name}` : ""}{r.decision_note ? ` — ${r.decision_note}` : ""}
                  </p>
                ) : null}
                <EnrollmentRequestActions
                  id={r.id}
                  code={r.code}
                  studentName={r.student_name}
                  courseTitle={r.course_title}
                  status={r.status as Status}
                  pendingLink={pendingLink}
                  approvedLink={approvedLink}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyState title="Nenhum pedido" description="Quando um aluno clicar em “Quero me matricular” em um curso, o pedido aparece aqui." />
      )}
    </AdminPage>
  );
}
