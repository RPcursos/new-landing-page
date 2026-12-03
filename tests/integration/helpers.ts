import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import type { Database } from "@/types/database";

config({ path: ".env.local", quiet: true });

export const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
export const ANON = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SECRET = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";

if (!URL.includes("127.0.0.1") && !URL.includes("localhost")) {
  throw new Error("Os testes de integração só rodam contra o Supabase local.");
}

const opts = { auth: { persistSession: false, autoRefreshToken: false } };
export const service = () => createClient<Database>(URL, SECRET, opts);
export const anon = () => createClient<Database>(URL, ANON, opts);

export const runId = randomBytes(3).toString("hex");

export type TestUser = { id: string; email: string; password: string; client: SupabaseClient<Database> };

export async function createUser(label: string, role: "student" | "admin" = "student"): Promise<TestUser> {
  const email = `${label}-${runId}@test.local`;
  const password = `Senha${randomBytes(6).toString("hex")}9`;
  const svc = service();
  const { data, error } = await svc.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: `Teste ${label}`, terms_version: "t", privacy_version: "p" },
  });
  if (error || !data.user) throw error ?? new Error("createUser");
  if (role === "admin") await svc.from("user_roles").insert({ user_id: data.user.id, role: "admin" });
  const client = anon();
  const { error: signInError } = await client.auth.signInWithPassword({ email, password });
  if (signInError) throw signInError;
  return { id: data.user.id, email, password, client };
}

export async function deleteUsers(users: TestUser[]) {
  const svc = service();
  for (const u of users) {
    // Certificados (FK restrict) precisam ser removidos antes do usuário de teste
    await svc.from("certificates").delete().eq("student_id", u.id);
    await svc.auth.admin.deleteUser(u.id);
  }
}
