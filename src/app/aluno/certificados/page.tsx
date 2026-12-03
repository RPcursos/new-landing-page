import { Award, Download, Eye, Hourglass } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { EmptyState } from "@/components/shared/empty-state";
import { WhatsAppButton } from "@/components/shared/whatsapp-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { requireStudent } from "@/lib/auth/dal";
import { getMyCertificates, getMyEnrollments } from "@/lib/data/student";
import { formatDate } from "@/lib/format";
import { getSiteSettings } from "@/lib/settings";
import { whatsappMessages } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Certificados" };

export default async function MyCertificatesPage() {
  const user = await requireStudent();
  const [certificates, enrollments, settings] = await Promise.all([getMyCertificates(user.id), getMyEnrollments(user.id), getSiteSettings()]);
  const issuedCourseIds = new Set(certificates.filter((c) => c.status === "issued").map((c) => c.course?.slug));
  const awaiting = enrollments.filter((e) => e.status === "completed" && e.course?.certificate_available && !issuedCourseIds.has(e.course.slug));
  const inProgress = enrollments.filter((e) => e.status === "active" && e.course?.certificate_available);

  return (
    <div className="container-page space-y-10 py-8 sm:py-10">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Meus certificados</h1>
        <p className="mt-1 text-muted-foreground">Certificados emitidos e cursos aguardando liberação.</p>
      </div>

      <section aria-labelledby="emitidos">
        <h2 id="emitidos" className="text-lg font-bold">Certificados emitidos</h2>
        {certificates.length ? (
          <ul className="mt-4 grid gap-4 md:grid-cols-2">
            {certificates.map((c) => (
              <li key={c.id} className="rounded-lg border bg-white p-5" data-testid="certificate-item">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex gap-3">
                    <Award className="mt-0.5 size-6 shrink-0 text-gold-600" aria-hidden="true" />
                    <div>
                      <h3 className="font-semibold">{c.course?.title}</h3>
                      <p className="text-sm text-muted-foreground">Emitido em {formatDate(c.issued_at)}</p>
                      <p className="mt-1 font-mono text-xs">{c.verification_code}</p>
                    </div>
                  </div>
                  <Badge variant={c.status === "issued" ? "default" : "destructive"}>{c.status === "issued" ? "Válido" : "Revogado"}</Badge>
                </div>
                {c.status === "issued" ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline"><a href={`/api/certificados/${c.id}/pdf`} target="_blank" rel="noopener"><Eye className="size-4" /> Visualizar</a></Button>
                    <Button asChild size="sm"><a href={`/api/certificados/${c.id}/pdf?download=1`}><Download className="size-4" /> Baixar PDF</a></Button>
                    <Button asChild size="sm" variant="ghost"><Link href={`/validar-certificado?codigo=${c.verification_code}`}>Página de validação</Link></Button>
                  </div>
                ) : (
                  <p className="mt-3 text-sm text-muted-foreground">Revogado em {formatDate(c.revoked_at)}. {c.revocation_reason ? `Motivo: ${c.revocation_reason}` : ""}</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState className="mt-4" icon={Award} title="Nenhum certificado emitido ainda" description="Conclua um curso e solicite a liberação do certificado." />
        )}
      </section>

      <section aria-labelledby="aguardando">
        <h2 id="aguardando" className="text-lg font-bold">Aguardando liberação</h2>
        {awaiting.length ? (
          <ul className="mt-4 space-y-3">
            {awaiting.map((e) => (
              <li key={e.id} className="flex flex-col justify-between gap-3 rounded-lg border bg-white p-5 sm:flex-row sm:items-center">
                <div className="flex gap-3">
                  <Hourglass className="mt-0.5 size-5 text-gold-600" aria-hidden="true" />
                  <div>
                    <p className="font-semibold">{e.course?.title}</p>
                    <p className="text-sm text-muted-foreground">Curso concluído em {formatDate(e.completed_at)} · emissão pendente</p>
                  </div>
                </div>
                <WhatsAppButton phone={settings.contact.whatsapp} message={whatsappMessages.certificate(e.course?.title ?? "")} label="Solicitar informações" size="sm" />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">Nenhum curso concluído aguardando emissão.</p>
        )}
      </section>

      {inProgress.length ? (
        <section aria-labelledby="andamento">
          <h2 id="andamento" className="text-lg font-bold">Cursos em andamento</h2>
          <p className="mt-1 text-sm text-muted-foreground">O certificado fica disponível para solicitação após a conclusão.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {inProgress.map((e) => (
              <li key={e.id}><Link href={`/aluno/cursos/${e.course?.slug}`} className="inline-block rounded-full border bg-white px-3 py-1.5 text-sm hover:bg-muted">{e.course?.title} · {Math.round(Number(e.progress_percent))}%</Link></li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
