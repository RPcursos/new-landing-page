import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import { anon, createUser, deleteUsers, runId, service, type TestUser } from "./helpers";

let admin: TestUser;
let alice: TestUser;
let bob: TestUser;
let courseA: string; // gratuito, com autoinscrição
let courseB: string; // pago, sem autoinscrição
let lessonsA: string[] = [];
let lessonB: string;
let enrollmentAlice: string;

beforeAll(async () => {
  [admin, alice, bob] = await Promise.all([createUser("admin", "admin"), createUser("alice"), createUser("bob")]);
  const a = admin.client;
  const { data: cA, error: e1 } = await a
    .from("courses")
    .insert({ title: `Curso A ${runId}`, slug: `curso-a-${runId}`, status: "published", pricing_type: "free", price_cents: 0, self_enrollment_enabled: true, certificate_available: true, certificate_price_cents: 4999 })
    .select("id")
    .single();
  if (e1) throw e1;
  courseA = cA!.id;
  const { data: cB } = await a
    .from("courses")
    .insert({ title: `Curso B ${runId}`, slug: `curso-b-${runId}`, status: "published", pricing_type: "paid", price_cents: 19990, self_enrollment_enabled: false })
    .select("id")
    .single();
  courseB = cB!.id;
  const { data: mA } = await a.from("course_modules").insert({ course_id: courseA, title: "Módulo 1" }).select("id").single();
  const { data: mB } = await a.from("course_modules").insert({ course_id: courseB, title: "Módulo 1" }).select("id").single();
  const { data: lA, error: lErr } = await a
    .from("lessons")
    .insert([
      { module_id: mA!.id, course_id: courseA, title: "Aula 1", position: 0, is_required: true },
      { module_id: mA!.id, course_id: courseA, title: "Aula 2", position: 1, is_required: true },
      { module_id: mA!.id, course_id: courseA, title: "Aula opcional", position: 2, is_required: false },
    ])
    .select("id, position")
    .order("position");
  if (lErr) throw lErr;
  lessonsA = lA!.map((l) => l.id);
  const { data: lB } = await a.from("lessons").insert({ module_id: mB!.id, course_id: courseB, title: "Aula paga" }).select("id").single();
  lessonB = lB!.id;
  await a.from("lesson_contents").insert([
    { lesson_id: lessonsA[0], body: "Conteúdo A1" },
    { lesson_id: lessonB, body: "Conteúdo privado B" },
  ]);
});

afterAll(async () => {
  const svc = service();
  await svc.from("certificates").delete().in("course_id", [courseA, courseB].filter(Boolean));
  await svc.from("enrollments").delete().in("course_id", [courseA, courseB].filter(Boolean));
  await svc.from("courses").delete().in("id", [courseA, courseB].filter(Boolean));
  await deleteUsers([admin, alice, bob].filter(Boolean));
});

describe("papéis e escalonamento de privilégio", () => {
  it("cadastro público com role no metadata continua aluno", async () => {
    const c = anon();
    const email = `hacker-${runId}@test.local`;
    const { data } = await c.auth.signUp({ email, password: "SenhaHacker123", options: { data: { role: "admin", full_name: "Hacker" } } });
    const svc = service();
    const id = data.user?.id ?? (await svc.auth.admin.listUsers()).data.users.find((u) => u.email === email)?.id;
    const { data: roles } = await svc.from("user_roles").select("role").eq("user_id", id!);
    expect(roles?.map((r) => r.role)).toEqual(["student"]);
    await svc.auth.admin.deleteUser(id!);
  });

  it("aluno não consegue se atribuir papel admin", async () => {
    const { error } = await alice.client.from("user_roles").insert({ user_id: alice.id, role: "admin" });
    expect(error).not.toBeNull();
    const { data } = await alice.client.rpc("is_admin");
    expect(data).toBe(false);
  });

  it("aluno não altera campos protegidos do próprio perfil", async () => {
    const { error } = await alice.client.from("profiles").update({ status: "inactive" }).eq("id", alice.id);
    expect(error).not.toBeNull();
    const { error: e2 } = await alice.client.from("profiles").update({ username: `x${runId}` }).eq("id", alice.id);
    expect(e2).not.toBeNull();
  });

  it("aluno aceita termos pela função, mas não grava os campos diretamente", async () => {
    const { error: direct } = await bob.client.from("profiles").update({ terms_version: "forjado" }).eq("id", bob.id);
    expect(direct).not.toBeNull();
    const { data: legal } = await bob.client.from("site_settings").select("value").eq("key", "legal").single();
    const v = legal!.value as { terms_version: string; privacy_version: string };
    const { error } = await bob.client.rpc("accept_legal_terms", { p_terms_version: v.terms_version, p_privacy_version: v.privacy_version });
    expect(error).toBeNull();
    expect((await bob.client.rpc("accept_legal_terms", { p_terms_version: "inexistente", p_privacy_version: v.privacy_version })).error).not.toBeNull();
    // A sinalização interna não pode ser ativada pela API
    expect((await bob.client.rpc("set_config" as never, { setting_name: "app.accepting_terms", new_value: "on", is_local: false } as never)).error).not.toBeNull();
  });

  it("aluno não acessa funções e dados administrativos", async () => {
    expect((await alice.client.rpc("admin_dashboard_stats")).error).not.toBeNull();
    expect((await alice.client.rpc("admin_list_students", {})).error).not.toBeNull();
    const { data: others } = await alice.client.from("profiles").select("id").neq("id", alice.id);
    expect(others).toEqual([]);
    const { data: logs } = await alice.client.from("audit_logs").select("id");
    expect(logs).toEqual([]);
    expect((await alice.client.from("courses").insert({ title: "x", slug: `x-${runId}` })).error).not.toBeNull();
  });

  it("visitante e aluno não resolvem e-mail a partir do username", async () => {
    const { error } = await anon().rpc("resolve_login_identifier", { p_username: "qualquer" });
    expect(error).not.toBeNull();
    const { error: e2 } = await alice.client.rpc("resolve_login_identifier", { p_username: "qualquer" });
    expect(e2).not.toBeNull();
  });
});

describe("acesso a cursos e aulas", () => {
  it("visitante não lê conteúdo de aulas", async () => {
    const { data, error } = await anon().from("lesson_contents").select("body");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });

  it("aluno sem matrícula não lê conteúdo do curso", async () => {
    const { data } = await bob.client.from("lesson_contents").select("body").eq("lesson_id", lessonB);
    expect(data).toEqual([]);
  });

  it("autoinscrição só em curso gratuito com autoinscrição habilitada", async () => {
    expect((await alice.client.rpc("enroll_self", { p_course_id: courseB })).error).not.toBeNull();
    const { data, error } = await alice.client.rpc("enroll_self", { p_course_id: courseA });
    expect(error).toBeNull();
    enrollmentAlice = data!;
  });

  it("aluno não cria matrícula diretamente", async () => {
    const { error } = await bob.client.from("enrollments").insert({ student_id: bob.id, course_id: courseB, status: "active" });
    expect(error).not.toBeNull();
  });

  it("matriculado lê o conteúdo; outro aluno não", async () => {
    const { data } = await alice.client.from("lesson_contents").select("body").eq("lesson_id", lessonsA[0]);
    expect(data?.[0]?.body).toBe("Conteúdo A1");
    const { data: other } = await bob.client.from("lesson_contents").select("body").eq("lesson_id", lessonsA[0]);
    expect(other).toEqual([]);
  });

  it("matrícula é única por aluno e curso", async () => {
    const { error } = await admin.client.from("enrollments").insert({ student_id: alice.id, course_id: courseA });
    expect(error?.code).toBe("23505");
  });
});

describe("progresso", () => {
  it("não registra progresso em aula de curso sem matrícula", async () => {
    const { error } = await alice.client.rpc("set_lesson_completion", { p_lesson_id: lessonB, p_completed: true });
    expect(error).not.toBeNull();
  });

  it("aluno não grava lesson_progress diretamente", async () => {
    const { error } = await alice.client.from("lesson_progress").insert({ enrollment_id: enrollmentAlice, lesson_id: lessonsA[0], completed: true, completed_at: new Date().toISOString() });
    expect(error).not.toBeNull();
  });

  it("banco rejeita progresso de aula de outro curso na matrícula", async () => {
    const { error } = await service().from("lesson_progress").insert({ enrollment_id: enrollmentAlice, lesson_id: lessonB, completed: false });
    expect(error).not.toBeNull();
  });

  it("calcula progresso só com aulas obrigatórias e conclui o curso", async () => {
    const r1 = await alice.client.rpc("set_lesson_completion", { p_lesson_id: lessonsA[0], p_completed: true });
    expect(r1.error).toBeNull();
    expect(Number((r1.data as { progress_percent: number }).progress_percent)).toBe(50);
    await alice.client.rpc("set_lesson_completion", { p_lesson_id: lessonsA[2], p_completed: true }); // opcional
    const r2 = await alice.client.rpc("set_lesson_completion", { p_lesson_id: lessonsA[1], p_completed: true });
    expect(Number((r2.data as { progress_percent: number }).progress_percent)).toBe(100);
    const { data: e } = await alice.client.from("enrollments").select("status, completed_at, completed_lessons").eq("id", enrollmentAlice).single();
    expect(e?.status).toBe("completed");
    expect(e?.completed_at).not.toBeNull();
    expect(e?.completed_lessons).toBe(2);
  });

  it("aluno não lê o progresso de outro aluno", async () => {
    const { data } = await bob.client.from("lesson_progress").select("id").eq("enrollment_id", enrollmentAlice);
    expect(data).toEqual([]);
  });

  it("correção administrativa exige justificativa e fica auditada", async () => {
    expect((await admin.client.rpc("admin_set_lesson_progress", { p_enrollment_id: enrollmentAlice, p_lesson_id: lessonsA[1], p_completed: false, p_reason: "" })).error).not.toBeNull();
    expect((await alice.client.rpc("admin_set_lesson_progress", { p_enrollment_id: enrollmentAlice, p_lesson_id: lessonsA[1], p_completed: false, p_reason: "fraude teste" })).error).not.toBeNull();
    const ok = await admin.client.rpc("admin_set_lesson_progress", { p_enrollment_id: enrollmentAlice, p_lesson_id: lessonsA[1], p_completed: true, p_reason: "Correção de teste" });
    expect(ok.error).toBeNull();
    const { data: logs } = await admin.client.from("audit_logs").select("action").eq("entity_id", enrollmentAlice).eq("action", "progress.corrected");
    expect(logs?.length).toBeGreaterThan(0);
  });
});

describe("certificados", () => {
  let certId: string;
  let code: string;

  it("certificado não é liberado automaticamente em modo manual", async () => {
    const { data } = await alice.client.from("certificates").select("id").eq("enrollment_id", enrollmentAlice);
    expect(data).toEqual([]);
  });

  it("aluno não emite certificado", async () => {
    const { error } = await alice.client.rpc("admin_issue_certificate", { p_enrollment_id: enrollmentAlice });
    expect(error).not.toBeNull();
    expect((await alice.client.from("certificates").insert({ enrollment_id: enrollmentAlice, student_id: alice.id, course_id: courseA, verification_code: "RP-AAAA-BBBB-CCCC-DDDD", certificate_snapshot: {} })).error).not.toBeNull();
  });

  it("admin emite certificado com snapshot e código de alta entropia", async () => {
    const { data, error } = await admin.client.rpc("admin_issue_certificate", { p_enrollment_id: enrollmentAlice });
    expect(error).toBeNull();
    certId = data!;
    const { data: cert } = await alice.client.from("certificates").select("verification_code, certificate_snapshot, status").eq("id", certId).single();
    code = cert!.verification_code;
    expect(code).toMatch(/^RP-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect((cert!.certificate_snapshot as { student_name: string }).student_name).toBe("Teste alice");
    expect((await admin.client.rpc("admin_issue_certificate", { p_enrollment_id: enrollmentAlice })).error).not.toBeNull();
  });

  it("outro aluno não vê o certificado", async () => {
    const { data } = await bob.client.from("certificates").select("id").eq("id", certId);
    expect(data).toEqual([]);
  });

  it("nome do titular fica bloqueado para o aluno após a emissão", async () => {
    const { error } = await alice.client.from("profiles").update({ full_name: "Outro Nome" }).eq("id", alice.id);
    expect(error).not.toBeNull();
  });

  it("validação pública não expõe dados pessoais", async () => {
    const { data } = await anon().rpc("validate_certificate", { p_code: code });
    const row = (data as Record<string, unknown>[])[0];
    expect(row.status).toBe("issued");
    expect(JSON.stringify(row)).not.toContain(alice.email);
    const { data: none } = await anon().rpc("validate_certificate", { p_code: "RP-ZZZZ-ZZZZ-ZZZZ-ZZZZ" });
    expect((none as unknown[]).length === 0 || (none as { status: string }[])[0].status === "not_found").toBe(true);
  });

  it("revogação exige motivo e reflete na validação", async () => {
    expect((await admin.client.rpc("admin_revoke_certificate", { p_certificate_id: certId, p_reason: "" })).error).not.toBeNull();
    expect((await admin.client.rpc("admin_revoke_certificate", { p_certificate_id: certId, p_reason: "Emitido por engano" })).error).toBeNull();
    const { data } = await anon().rpc("validate_certificate", { p_code: code });
    expect((data as { status: string }[])[0].status).toBe("revoked");
  });
});

describe("convites", () => {
  const hash = (t: string) => createHash("sha256").update(t).digest("hex");

  it("convite é de uso único, expira e não é acessível a visitantes", async () => {
    const svc = service();
    const token = randomBytes(32).toString("base64url");
    const { error } = await admin.client.from("invitations").insert({ student_id: bob.id, token_hash: hash(token), expires_at: new Date(Date.now() + 86_400_000).toISOString(), created_by: admin.id });
    expect(error).toBeNull();
    expect((await anon().rpc("consume_invitation", { p_token_hash: hash(token) })).error).not.toBeNull();
    expect((await bob.client.from("invitations").select("id")).data).toEqual([]);
    expect((await svc.rpc("consume_invitation", { p_token_hash: hash(token) })).error).toBeNull();
    expect((await svc.rpc("consume_invitation", { p_token_hash: hash(token) })).error).not.toBeNull();

    const expired = randomBytes(32).toString("base64url");
    await svc.from("invitations").insert({ student_id: bob.id, token_hash: hash(expired), created_at: new Date(Date.now() - 2 * 86_400_000).toISOString(), expires_at: new Date(Date.now() - 86_400_000).toISOString() });
    expect((await svc.rpc("consume_invitation", { p_token_hash: hash(expired) })).error).not.toBeNull();

    const revoked = randomBytes(32).toString("base64url");
    await svc.from("invitations").insert({ student_id: bob.id, token_hash: hash(revoked), expires_at: new Date(Date.now() + 86_400_000).toISOString(), revoked_at: new Date().toISOString() });
    expect((await svc.rpc("consume_invitation", { p_token_hash: hash(revoked) })).error).not.toBeNull();
  });
});

describe("armazenamento", () => {
  it("visitante não envia arquivos nem lê materiais privados", async () => {
    const { error } = await anon().storage.from("course-covers").upload(`${courseA}/x.png`, new Uint8Array([1, 2, 3]), { contentType: "image/png" });
    expect(error).not.toBeNull();
    const { data } = await anon().storage.from("lesson-materials").list(courseA);
    expect(data ?? []).toEqual([]);
  });

  it("aluno não envia capa de curso", async () => {
    const { error } = await alice.client.storage.from("course-covers").upload(`${courseA}/x.png`, new Uint8Array([1, 2, 3]), { contentType: "image/png" });
    expect(error).not.toBeNull();
  });
});
