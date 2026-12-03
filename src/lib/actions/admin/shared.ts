import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { assertAdmin, type SessionUser } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/types/database";
import { GENERIC_ERROR, type ActionResult } from "../types";

/** Executa uma ação administrativa: exige admin e converte exceções em resposta genérica. */
export async function withAdmin<T>(fn: (ctx: { admin: SessionUser; supabase: Awaited<ReturnType<typeof createClient>> }) => Promise<ActionResult<T>>): Promise<ActionResult<T>> {
  let admin: SessionUser;
  try {
    admin = await assertAdmin();
  } catch {
    return { ok: false, error: "Você não tem permissão para esta ação." };
  }
  try {
    const supabase = await createClient();
    return await fn({ admin, supabase });
  } catch (err) {
    // Redirecionamentos do Next são exceções que devem ser propagadas
    if (err && typeof err === "object" && "digest" in err && String((err as { digest: unknown }).digest).startsWith("NEXT_")) throw err;
    console.error("[admin-action]", err instanceof Error ? err.message : "erro desconhecido");
    return { ok: false, error: GENERIC_ERROR };
  }
}

/** Mensagem amigável a partir de erros do Postgres (sem expor detalhes internos). */
export function dbError(error: PostgrestError | null, fallback = GENERIC_ERROR): string {
  if (!error) return fallback;
  switch (error.code) {
    case "23505":
      if (!error.message.includes("duplicate key")) return error.message;
      if (error.message.includes("slug")) return "Já existe um registro com este endereço (slug).";
      if (error.message.includes("username")) return "Este nome de usuário já está em uso.";
      if (error.message.includes("enrollments_unique")) return "O aluno já está matriculado neste curso.";
      return "Registro duplicado.";
    case "23503":
      return "Este registro está vinculado a outros dados e não pode ser removido. Arquive-o em vez de excluir.";
    case "23514":
      return "Algum valor não atende às regras de validação.";
    case "42501":
      return "Você não tem permissão para esta ação.";
    case "22023":
    case "P0001":
    case "P0002":
      return error.message;
    default:
      return fallback;
  }
}

export async function audit(
  supabase: Awaited<ReturnType<typeof createClient>>,
  action: string,
  entityType: string,
  entityId: string | null,
  metadata: Record<string, unknown> = {},
) {
  const { error } = await supabase.rpc("admin_log", {
    p_action: action,
    p_entity_type: entityType,
    p_entity_id: entityId ?? "",
    p_metadata: metadata as Json,
  });
  if (error) console.error("[audit] falha ao registrar", action);
}
