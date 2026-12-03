import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { ValidateForm } from "@/components/site/validate-form";
import { validateCertificateCode } from "@/lib/actions/certificates-public";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Validar certificado",
  description: "Confirme a autenticidade de um certificado emitido pela RP Cursos e Treinamentos.",
  alternates: { canonical: "/validar-certificado" },
};

export default async function ValidatePage({ searchParams }: PageProps<"/validar-certificado">) {
  const sp = await searchParams;
  const code = typeof sp.codigo === "string" ? sp.codigo.slice(0, 40) : "";
  const result = code ? await validateCertificateCode(code) : null;

  return (
    <>
      <PageHeader eyebrow="Autenticidade" title="Validar certificado" description="Informe o código de autenticidade impresso no certificado ou acesse pelo QR Code." />
      <div className="container-page max-w-3xl py-10">
        <ValidateForm defaultCode={code} />
        <div className="mt-8" aria-live="polite">
          {result?.status === "rate_limited" ? (
            <ResultBox tone="warn" icon={CircleAlert} title="Muitas consultas">Aguarde alguns minutos e tente novamente.</ResultBox>
          ) : result?.status === "not_found" ? (
            <ResultBox tone="error" icon={CircleX} title="Certificado não encontrado">Confira se o código foi digitado corretamente (formato RP-XXXX-XXXX-XXXX-XXXX).</ResultBox>
          ) : result?.status === "revoked" ? (
            <ResultBox tone="error" icon={CircleX} title="Certificado revogado" testId="cert-revoked">
              Este certificado foi revogado em {formatDate(result.revoked_at)} e <strong>não é válido</strong>.
            </ResultBox>
          ) : result?.status === "issued" ? (
            <ResultBox tone="ok" icon={CircleCheck} title="Certificado válido" testId="cert-valid">
              <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
                <div><dt className="font-semibold">Titular</dt><dd>{result.holder_name}</dd></div>
                <div><dt className="font-semibold">Curso</dt><dd>{result.course_title}</dd></div>
                <div><dt className="font-semibold">Carga horária</dt><dd>{result.workload_label ?? (result.workload_hours ? `${result.workload_hours} horas` : "—")}</dd></div>
                <div><dt className="font-semibold">Data de emissão</dt><dd>{formatDate(result.issued_at)}</dd></div>
                {result.completed_at ? <div><dt className="font-semibold">Data de conclusão</dt><dd>{formatDate(result.completed_at)}</dd></div> : null}
                <div><dt className="font-semibold">Instituição emissora</dt><dd>{result.institution_name}</dd></div>
              </dl>
            </ResultBox>
          ) : null}
        </div>
      </div>
    </>
  );
}

function ResultBox({ tone, icon: Icon, title, children, testId }: { tone: "ok" | "error" | "warn"; icon: typeof CircleCheck; title: string; children: React.ReactNode; testId?: string }) {
  const styles = {
    ok: "border-brand-green-700/40 bg-brand-green-50",
    error: "border-destructive/40 bg-destructive/5",
    warn: "border-gold-500/50 bg-gold-100/60",
  }[tone];
  const iconColor = { ok: "text-brand-green-700", error: "text-destructive", warn: "text-gold-600" }[tone];
  return (
    <div className={`rounded-lg border p-6 ${styles}`} data-testid={testId}>
      <div className="flex items-center gap-3">
        <Icon className={`size-7 ${iconColor}`} aria-hidden="true" />
        <h2 className="text-xl font-bold">{title}</h2>
      </div>
      <div className="mt-2">{children}</div>
    </div>
  );
}
