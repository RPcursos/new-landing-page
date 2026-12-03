import type { Metadata } from "next";
import { AdminPage, Panel } from "@/components/admin/admin-page";
import { LegalDocumentForm } from "@/components/admin/content-managers";
import { requireAdmin } from "@/lib/auth/dal";
import { formatDateTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Termos e privacidade" };

export default async function LegalDocsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: docs } = await supabase.from("legal_documents").select("id, kind, version, title, content, is_current, published_at").order("published_at", { ascending: false });
  const current = (k: "terms" | "privacy") => docs?.find((d) => d.kind === k && d.is_current) ?? null;
  return (
    <AdminPage title="Termos de uso e política de privacidade" description="Os textos iniciais são minutas e devem ser revisados pelo cliente e por assessoria jurídica." breadcrumbs={[{ href: "/admin/configuracoes", label: "Configurações" }, { href: "/admin/configuracoes/documentos", label: "Documentos" }]}>
      <div className="space-y-6">
        <Panel title="Termos de uso"><LegalDocumentForm kind="terms" current={current("terms")} /></Panel>
        <Panel title="Política de privacidade"><LegalDocumentForm kind="privacy" current={current("privacy")} /></Panel>
        <Panel title="Histórico de versões">
          <ul className="divide-y text-sm">
            {(docs ?? []).map((d) => (
              <li key={d.id} className="flex justify-between gap-2 py-2"><span>{d.kind === "terms" ? "Termos" : "Privacidade"} · {d.version}{d.is_current ? " (vigente)" : ""}</span><span className="text-muted-foreground">{formatDateTime(d.published_at)}</span></li>
            ))}
          </ul>
        </Panel>
      </div>
    </AdminPage>
  );
}
