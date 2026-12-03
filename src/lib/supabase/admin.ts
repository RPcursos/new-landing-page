import "server-only";
import { createClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/server-env";
import type { Database } from "@/types/database";

/**
 * Cliente com a chave secreta (service role). IGNORA RLS.
 * Use somente em Server Actions/Route Handlers, após validar a autorização,
 * e apenas para o que o cliente com sessão não pode fazer (Auth Admin API,
 * resolução de username, rate limit, convites).
 */
export function createAdminClient() {
  return createClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL, serverEnv().SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
