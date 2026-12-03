import "server-only";
import { createPublicClient } from "@/lib/supabase/public";
import { clientIp, rateLimit } from "@/lib/security/rate-limit";

export type ValidationResult =
  | { status: "rate_limited" }
  | { status: "not_found" }
  | {
      status: "issued" | "revoked";
      holder_name: string | null;
      course_title: string | null;
      workload_hours: number | null;
      workload_label: string | null;
      issued_at: string | null;
      completed_at: string | null;
      institution_name: string | null;
      revoked_at: string | null;
    };

/** Consulta pública com rate limit por IP. Retorna somente dados não sensíveis. */
export async function validateCertificateCode(code: string): Promise<ValidationResult> {
  if (!(await rateLimit("cert-validate", await clientIp(), 20, 600))) return { status: "rate_limited" };
  const { data, error } = await createPublicClient().rpc("validate_certificate", { p_code: code });
  const row = data?.[0];
  if (error || !row || row.status === "not_found") return { status: "not_found" };
  return { ...row, status: row.status as "issued" | "revoked" };
}
