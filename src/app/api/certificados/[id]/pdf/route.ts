import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { renderCertificatePdf, type CertificateSnapshot } from "@/lib/certificates/pdf";
import { siteUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

/**
 * PDF gerado sob demanda a partir do snapshot imutável da emissão.
 * Acesso: titular ou administrador (garantido pela RLS de certificates).
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/certificados/[id]/pdf">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return new NextResponse("Não encontrado", { status: 404 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new NextResponse("Não autorizado", { status: 401 });

  const { data: cert } = await supabase.from("certificates").select("id, status, verification_code, certificate_snapshot").eq("id", id).maybeSingle();
  if (!cert) return new NextResponse("Não encontrado", { status: 404 });
  if (cert.status !== "issued") return new NextResponse("Certificado revogado", { status: 410 });

  const validationUrl = `${siteUrl}/validar-certificado?codigo=${encodeURIComponent(cert.verification_code)}`;
  const pdf = await renderCertificatePdf(cert.certificate_snapshot as unknown as CertificateSnapshot, validationUrl);
  const download = request.nextUrl.searchParams.get("download") === "1";
  return new NextResponse(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="certificado-${cert.verification_code}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
