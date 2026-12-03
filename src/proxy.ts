import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

/**
 * Interruptor de emergência: com SITE_OFFLINE=true (variável do servidor),
 * todo o site — páginas, área do aluno, painel, Server Actions e API — responde
 * 503 com uma página de manutenção. Não apaga dados nem altera o banco.
 */
const OFFLINE_HTML = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Site temporariamente indisponível</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f7f8f5;color:#18231e;font-family:system-ui,sans-serif;text-align:center;padding:24px}h1{color:#103d2d;font-size:1.6rem;margin:0 0 .5rem}p{margin:0;color:#4b5a52}</style></head><body><main><h1>Site temporariamente indisponível</h1><p>Estamos em manutenção. Tente novamente mais tarde.</p></main></body></html>`;

export async function proxy(request: NextRequest) {
  if (process.env.SITE_OFFLINE === "true") {
    return new NextResponse(OFFLINE_HTML, {
      status: 503,
      headers: { "content-type": "text/html; charset=utf-8", "retry-after": "3600", "cache-control": "no-store" },
    });
  }
  return updateSession(request);
}

export const config = {
  matcher: [
    // Ignora assets estáticos e imagens otimizadas
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
