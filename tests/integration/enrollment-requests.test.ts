import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { anon, createUser, deleteUsers, runId, service, type TestUser } from "./helpers";

let admin: TestUser;
let carla: TestUser;
let davi: TestUser;
let courseW: string; // gratuito, matrícula pelo WhatsApp (taxa do certificado)
let courseSelf: string; // gratuito com autoinscrição
let courseDraft: string; // rascunho
let codeCarla: string;

beforeAll(async () => {
  [admin, carla, davi] = await Promise.all([createUser("admreq", "admin"), createUser("carla"), createUser("davi")]);
  const a = admin.client;
  const mk = async (slug: string, extra: Record<string, unknown>) => {
    const { data, error } = await a
      .from("courses")
      .insert({ title: `Curso ${slug}`, slug: `${slug}-${runId}`, pricing_type: "free", price_cents: 0, certificate_available: true, certificate_price_cents: 5999, ...extra })
      .select("id")
      .single();
    if (error) throw error;
    return data!.id;
  };
  courseW = await mk("req-w", { status: "published", self_enrollment_enabled: false });
  courseSelf = await mk("req-self", { status: "published", self_enrollment_enabled: true });
  courseDraft = await mk("req-draft", { status: "draft", self_enrollment_enabled: false });
});

afterAll(async () => {
  const svc = service();
  const ids = [courseW, courseSelf, courseDraft].filter(Boolean);
  await svc.from("enrollment_requests").delete().in("course_id", ids);
  await svc.from("enrollments").delete().in("course_id", ids);
  await svc.from("courses").delete().in("id", ids);
  await deleteUsers([admin, carla, davi].filter(Boolean));
});

describe("pedidos de matrícula", () => {
  it("visitante não cria pedido nem lê pedidos", async () => {
    const v = anon();
    const { error } = await v.rpc("request_enrollment", { p_course_id: courseW, p_phone: "(94) 98100-0000" });
    expect(error).not.toBeNull();
    const { data } = await v.from("enrollment_requests").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("exige WhatsApp válido e curso publicado sem autoinscrição", async () => {
    const c = carla.client;
    expect((await c.rpc("request_enrollment", { p_course_id: courseW, p_phone: "abc" })).error?.code).toBe("22023");
    expect((await c.rpc("request_enrollment", { p_course_id: courseSelf, p_phone: "(94) 98100-0000" })).error).not.toBeNull();
    expect((await c.rpc("request_enrollment", { p_course_id: courseDraft, p_phone: "(94) 98100-0000" })).error).not.toBeNull();
  });

  it("cria pedido com código, valor e WhatsApp; repetir devolve o mesmo pedido", async () => {
    const c = carla.client;
    const { data: code, error } = await c.rpc("request_enrollment", { p_course_id: courseW, p_phone: "(94) 98100-0000" });
    expect(error).toBeNull();
    expect(code).toMatch(/^PED-[A-Z0-9]{6}$/);
    codeCarla = code as string;
    const again = await c.rpc("request_enrollment", { p_course_id: courseW, p_phone: "(94) 98100-1111" });
    expect(again.data).toBe(codeCarla);
    const { data: row } = await c.from("enrollment_requests").select("status, amount_cents, phone").eq("code", codeCarla).single();
    expect(row).toMatchObject({ status: "pending", amount_cents: 5999, phone: "(94) 98100-1111" });
    const { data: profile } = await c.from("profiles").select("phone").eq("id", carla.id).single();
    expect(profile?.phone).toBe("(94) 98100-1111");
  });

  it("aluno não grava pedidos direto, não vê pedidos de outros nem libera o próprio", async () => {
    const c = carla.client;
    const ins = await c.from("enrollment_requests").insert({ code: "PED-AAAAAA", student_id: carla.id, course_id: courseW });
    expect(ins.error).not.toBeNull();
    const upd = await c.from("enrollment_requests").update({ status: "approved" }).eq("code", codeCarla).select("id");
    expect(upd.data ?? []).toHaveLength(0);
    const { data: req } = await c.from("enrollment_requests").select("id").eq("code", codeCarla).single();
    expect((await c.rpc("admin_approve_enrollment_request", { p_request_id: req!.id })).error).not.toBeNull();
    expect((await c.rpc("admin_list_enrollment_requests", {})).error).not.toBeNull();
    const { data: seen } = await davi.client.from("enrollment_requests").select("id").eq("code", codeCarla);
    expect(seen ?? []).toHaveLength(0);
    expect((await davi.client.rpc("cancel_enrollment_request", { p_code: codeCarla })).error).not.toBeNull();
  });

  it("pedido não dá acesso; admin libera, cria a matrícula e registra auditoria", async () => {
    expect((await carla.client.rpc("has_course_access", { p_course_id: courseW })).data).toBe(false);
    const { data: list } = await admin.client.rpc("admin_list_enrollment_requests", { p_status: "pending" });
    const item = (list ?? []).find((r) => r.code === codeCarla);
    expect(item?.student_email).toBe(carla.email);
    const { data: enrollmentId, error } = await admin.client.rpc("admin_approve_enrollment_request", { p_request_id: item!.id, p_note: "PIX ok" });
    expect(error).toBeNull();
    expect((await carla.client.rpc("has_course_access", { p_course_id: courseW })).data).toBe(true);
    const { data: req } = await carla.client.from("enrollment_requests").select("status, enrollment_id").eq("code", codeCarla).single();
    expect(req).toMatchObject({ status: "approved", enrollment_id: enrollmentId });
    const again = await admin.client.rpc("admin_approve_enrollment_request", { p_request_id: item!.id });
    expect(again.error).not.toBeNull();
    const { data: logs } = await admin.client.from("audit_logs").select("action").eq("entity_id", codeCarla);
    expect((logs ?? []).map((l) => l.action)).toEqual(expect.arrayContaining(["enrollment_request.created", "enrollment_request.approved"]));
    // Já matriculado: novo pedido é recusado
    expect((await carla.client.rpc("request_enrollment", { p_course_id: courseW, p_phone: "(94) 98100-0000" })).error?.code).toBe("23505");
  });

  it("recusa exige motivo; aluno pode cancelar o próprio pedido e pedir de novo", async () => {
    const d = davi.client;
    const { data: code1 } = await d.rpc("request_enrollment", { p_course_id: courseW, p_phone: "94981000000" });
    const { data: r1 } = await d.from("enrollment_requests").select("id").eq("code", code1 as string).single();
    expect((await admin.client.rpc("admin_reject_enrollment_request", { p_request_id: r1!.id, p_reason: "" })).error).not.toBeNull();
    expect((await admin.client.rpc("admin_reject_enrollment_request", { p_request_id: r1!.id, p_reason: "Pagamento não identificado" })).error).toBeNull();
    const { data: code2 } = await d.rpc("request_enrollment", { p_course_id: courseW, p_phone: "94981000000" });
    expect(code2).not.toBe(code1);
    expect((await d.rpc("cancel_enrollment_request", { p_code: code2 as string })).error).toBeNull();
    const { data: rows } = await d.from("enrollment_requests").select("status").eq("student_id", davi.id).order("created_at");
    expect((rows ?? []).map((r) => r.status)).toEqual(["rejected", "cancelled"]);
    expect((await d.rpc("has_course_access", { p_course_id: courseW })).data).toBe(false);
  });
});
