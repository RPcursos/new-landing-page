import { expect, test } from "@playwright/test";
import { cleanup, createAdmin, createCourse, latestEmailLink, rid, svc } from "./fixtures";

const users: string[] = [];
const courses: string[] = [];
let previousPayment: unknown = null;

test.beforeAll(async () => {
  const { data } = await svc.from("site_settings").select("value").eq("key", "payment").maybeSingle();
  previousPayment = data?.value ?? null;
  await svc.from("site_settings").upsert({ key: "payment", value: { pix_key: "12.345.678/0001-90", pix_holder: "RP Cursos Teste", instructions: "Envie o comprovante." } });
});

test.afterAll(async () => {
  if (previousPayment) await svc.from("site_settings").upsert({ key: "payment", value: previousPayment as never });
  await cleanup(users, courses);
});

test("pedido de matrícula: cadastro, PIX, comprovante e liberação pelo admin", async ({ page, browser }) => {
  const course = await createCourse({ selfEnrollment: false });
  courses.push(course.id);
  const email = `pedido-${rid()}@test.local`;
  const password = "SenhaForte2026";

  // Visitante clica em "Quero me matricular" e cria a conta
  await page.goto(`/cursos/${course.slug}`);
  await page.getByRole("link", { name: /quero me matricular/i }).click();
  await expect(page).toHaveURL(new RegExp(`/matricula/${course.slug}$`));
  await page.getByRole("link", { name: /criar conta/i }).click();
  await page.fill("#fullName", "Rafaela Souza Lima");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.fill("#confirmPassword", password);
  await page.check("#acceptTerms");
  await page.check("#acceptPrivacy");
  await page.getByRole("button", { name: /criar conta/i }).click();
  await expect(page.getByRole("status").filter({ hasText: /link de confirmação/i })).toBeVisible();

  // Confirmar o e-mail devolve o aluno ao pedido do curso
  const link = await latestEmailLink(email);
  await page.goto(link!.replace(/^https?:\/\/[^/]+/, ""));
  await page.getByRole("button", { name: /confirmar e-mail/i }).click();
  await expect(page).toHaveURL(new RegExp(`/matricula/${course.slug}$`));
  const { data: u } = await svc.from("profiles").select("id").eq("full_name", "Rafaela Souza Lima").order("created_at", { ascending: false }).limit(1).single();
  users.push(u!.id);

  await page.fill("#phone", "123");
  await page.getByRole("button", { name: /fazer pedido/i }).click();
  await expect(page.getByText(/com DDD/i).first()).toBeVisible();
  await page.fill("#phone", "(94) 98222-3344");
  await page.getByRole("button", { name: /fazer pedido/i }).click();
  await expect(page).toHaveURL(/\/aluno\/pedidos\/PED-[A-Z0-9]{6}$/);
  const code = (await page.getByTestId("order-code").textContent())!.trim();
  await expect(page.getByTestId("pix-key")).toHaveText("12.345.678/0001-90");
  await expect(page.getByText("R$ 49,99").first()).toBeVisible();
  const proof = decodeURIComponent((await page.getByRole("link", { name: /enviar comprovante/i }).getAttribute("href"))!.split("text=")[1]).replace(/\u00a0/g, " ");
  for (const t of [code, "Rafaela Souza Lima", email, "(94) 98222-3344", course.title, "R$ 49,99"]) expect(proof).toContain(t);

  // Ainda sem acesso; o painel mostra o pedido pendente
  await page.goto(`/aluno/cursos/${course.slug}`);
  await expect(page).not.toHaveURL(new RegExp(`/aluno/cursos/${course.slug}/aulas`));
  await page.goto("/aluno");
  await expect(page.getByTestId("pending-orders")).toContainText(code);

  // Admin chama no WhatsApp e libera o acesso
  const admin = await createAdmin();
  users.push(admin.id);
  const ctx = await browser.newContext();
  const ap = await ctx.newPage();
  await ap.goto("/login");
  await ap.fill("#identifier", admin.email);
  await ap.fill("#password", admin.password);
  await ap.getByRole("button", { name: /entrar/i }).click();
  await ap.waitForURL(/\/admin/);
  await ap.goto("/admin/pedidos?status=pending");
  const card = ap.locator("li", { hasText: code });
  const call = await card.getByRole("link", { name: /chamar no whatsapp/i }).getAttribute("href");
  expect(call).toContain("https://wa.me/5594982223344?text=");
  expect(decodeURIComponent(call!.split("text=")[1])).toContain("aguardando o pagamento");
  await card.getByRole("button", { name: /liberar acesso/i }).click();
  await ap.getByRole("button", { name: /pagamento confirmado/i }).click();
  const banner = ap.getByTestId("released-banner");
  await expect(banner).toContainText(code);
  expect(await banner.getByRole("link", { name: /avisar no whatsapp/i }).getAttribute("href")).toContain("https://wa.me/5594982223344?text=");
  await ctx.close();

  // Aluno agora estuda
  await page.goto(`/aluno/pedidos/${code}`);
  await page.getByRole("link", { name: /ir para o curso/i }).click();
  await page.getByRole("link", { name: /começar|continuar|boas-vindas/i }).first().click();
  await expect(page.getByText("Conteúdo da aula 1.")).toBeVisible();
});
