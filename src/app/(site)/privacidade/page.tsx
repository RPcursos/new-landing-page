import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/shared/markdown";
import { PageHeader } from "@/components/shared/page-header";
import { getCurrentLegalDocument } from "@/lib/data/courses";
import { formatDate } from "@/lib/format";

export const revalidate = 300;
export const metadata: Metadata = { title: "Política de privacidade", alternates: { canonical: "/privacidade" } };

export default async function LegalPage() {
  const doc = await getCurrentLegalDocument("privacy");
  if (!doc) notFound();
  return (
    <>
      <PageHeader title={doc.title} description={`Versão ${doc.version} · publicada em ${formatDate(doc.published_at)}`} />
      <article className="container-page max-w-3xl py-10">
        <Markdown content={doc.content} />
      </article>
    </>
  );
}
