import "server-only";
import { z } from "zod";

/** Variáveis exclusivas do servidor. Nunca importe este arquivo em Client Components. */
const serverSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),
  RATE_LIMIT_SALT: z.string().min(16).optional(),
});

let cached: z.infer<typeof serverSchema> | null = null;

export function serverEnv() {
  if (!cached) {
    cached = serverSchema.parse({
      SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY,
      RATE_LIMIT_SALT: process.env.RATE_LIMIT_SALT,
    });
  }
  return cached;
}
