import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { randomBytes } from "node:crypto";
import type { Database } from "../../src/types/database";

config({ path: ".env.local", quiet: true });

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SECRET = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
if (!URL.includes("127.0.0.1") && !URL.includes("localhost")) throw new Error("E2E somente contra Supabase local.");

export const svc = createClient<Database>(URL, SECRET, { auth: { persistSession: false, autoRefreshToken: false } });
export const rid = () => randomBytes(3).toString("hex");

export async function createStudent(label: string) {
  const email = `${label}-${rid()}@test.local`;
  const password = `Senha${randomBytes(5).toString("hex")}7`;
  const { data, error } = await svc.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name: `Aluno ${label}`, terms_version: "2026-12-v1-minuta", privacy_version: "2026-12-v1-minuta" } });
  if (error) throw error;
  return { id: data.user!.id, email, password };
}

export async function createAdmin() {
  const u = await createStudent("admin");
  await svc.from("user_roles").insert({ user_id: u.id, role: "admin" });
  return u;
}

/** Curso gratuito com duas aulas obrigatórias, para os fluxos de estudo. */
export async function createCourse(opts: { selfEnrollment?: boolean } = {}) {
  const id = rid();
  const { data: course, error } = await svc
    .from("courses")
    .insert({ title: `Curso E2E ${id}`, slug: `curso-e2e-${id}`, status: "published", pricing_type: "free", price_cents: 0, self_enrollment_enabled: opts.selfEnrollment ?? true, certificate_available: true, certificate_price_cents: 4999, workload_hours: 10, short_description: "Curso de teste automatizado." })
    .select("id, slug, title")
    .single();
  if (error) throw error;
  const { data: mod } = await svc.from("course_modules").insert({ course_id: course.id, title: "Módulo inicial" }).select("id").single();
  const { data: lessons } = await svc
    .from("lessons")
    .insert([
      { module_id: mod!.id, course_id: course.id, title: "Boas-vindas", position: 0, is_required: true, content_type: "text" },
      { module_id: mod!.id, course_id: course.id, title: "Encerramento", position: 1, is_required: true, content_type: "text" },
    ])
    .select("id");
  await svc.from("lesson_contents").insert(lessons!.map((l, i) => ({ lesson_id: l.id, body: `Conteúdo da aula ${i + 1}.` })));
  return course;
}

export async function cleanup(userIds: string[], courseIds: string[]) {
  await svc.from("enrollment_requests").delete().in("course_id", courseIds);
  await svc.from("certificates").delete().in("student_id", userIds);
  await svc.from("enrollments").delete().in("course_id", courseIds);
  await svc.from("courses").delete().in("id", courseIds);
  for (const id of userIds) await svc.auth.admin.deleteUser(id);
}

export async function latestEmailLink(to: string): Promise<string | null> {
  for (let i = 0; i < 20; i++) {
    const res = await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const json = (await res.json()) as { messages: { ID: string }[] };
    if (json.messages?.length) {
      const msg = (await (await fetch(`http://127.0.0.1:54324/api/v1/message/${json.messages[0].ID}`)).json()) as { HTML: string };
      const m = msg.HTML.match(/href="([^"]*\/auth\/confirm[^"]*)"/);
      if (m) return m[1].replace(/&amp;/g, "&");
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return null;
}
