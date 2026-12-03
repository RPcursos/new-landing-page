import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";
import { serverEnv } from "@/lib/server-env";
import { sha256Hex } from "@/lib/security/tokens";

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    h.get("cf-connecting-ip") ||
    "unknown"
  );
}

/**
 * Rate limit de janela fixa persistido no Postgres (funciona em serverless).
 * A chave é armazenada como hash para não guardar IP/identificador em claro.
 * Retorna true se permitido.
 */
export async function rateLimit(scope: string, identifier: string, max: number, windowSeconds: number) {
  const salt = serverEnv().RATE_LIMIT_SALT ?? "rp-rate-limit";
  const key = `${scope}:${sha256Hex(`${salt}:${identifier.toLowerCase()}`)}`;
  const { data, error } = await createAdminClient().rpc("hit_rate_limit", {
    p_key: key,
    p_max: max,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error("rate-limit error", error.code);
    return true; // falha aberta para não bloquear o serviço; erros são monitorados
  }
  return data === true;
}
