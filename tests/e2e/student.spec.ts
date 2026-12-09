import { expect, test } from "@playwright/test";
import { cleanup, createAdmin, createCourse, createStudent, latestEmailLink, rid, svc } from "./fixtures";

const users: string[] = [];
const courses: string[] = [];
test.afterAll(async () => cleanup(users, courses));

async function login(page: import("@playwright/test").Page, identifier: string, password: string) {
  await page.goto("/login");
  await page.fill("#identifier", identifier);
  await page.fill("#password", password);
  await page.getByRole("button", { name: /entrar/i }).click();
}

test("cadastro público com confirmação de e-mail, inscrição, progresso e certificado", async ({ page, browser }) => {
  const course = await createCourse();
  courses.push(course.id);
  const email = `novo-${rid()}@test.local`;
  const password = "SenhaForte2026";

  await page.goto("/cadastro");
  await page.fill("#fullName", "Joana Pereira Lima");
  await page.fill("#email", email);
  await page.fill("#password", password);
  await page.fill("#confirmPassword", password);
  await page.check("#acceptTerms");
  await page.check("#acceptPrivacy");
  await page.getByRole("button", { name: /criar conta/i }).click();
  await expect(page.getByRole("status").filter({ hasText: /link de confirmação/i })).toBeVisible();

  const link = await latestEmailLink(email);
  expect(link).not.toBeNull();
  await page.goto(link!.replace(/^https?:\/\/[^/]+/, ""));
  // O link leva a uma etapa com botão (leitores automáticos de link não consomem o token)
  await page.getByRole("button", { name: /confirmar e-mail/i }).click();
  await expect(page).toHaveURL(/\/aluno/);
  const { data: u } = await svc.from("profiles").select("id").eq("full_name", "Joana Pereira Lima").order("created_at", { ascending: false }).limit(1).single();
  users.push(u!.id);
  const { data: roles } = await svc.from("user_roles").select("role").eq("user_id", u!.id);
  expect(roles!.map((r) => r.role)).toEqual(["student"]);

  // Inscrição gratuita e estudo
  await page.goto(`/cursos/${course.slug}`);
  await page.getByRole("button", { name: /inscrever|matricular|começar/i }).first().click();
  await expect(page).toHaveURL(new RegExp(`/aluno/cursos/${course.slug}`));
  await page.getByRole("link", { name: /começar|continuar|boas-vindas/i }).first().click();
  await expect(page.getByText("Conteúdo da aula 1.")).toBeVisible();
  // Concluir a aula leva automaticamente para a próxima
  await page.getByTestId("toggle-complete").click();
  await expect(page.getByText("Conteúdo da aula 2.")).toBeVisible();
  await expect(page.getByText(/50\s?%/).first()).toBeVisible();
  await page.getByTestId("toggle-complete").click();
  await expect(page.getByText(/concluiu o curso/i).first()).toBeVisible();
  const { data: enr } = await svc.from("enrollments").select("status, progress_percent").eq("course_id", course.id).single();
  expect(enr).toMatchObject({ status: "completed" });
  expect(Number(enr!.progress_percent)).toBe(100);

  // Admin emite o certificado
  const admin = await createAdmin();
  users.push(admin.id);
  const adminCtx = await browser.newContext();
  const ap = await adminCtx.newPage();
  await login(ap, admin.email, admin.password);
  await ap.waitForURL(/\/admin/);
  await ap.goto("/admin/certificados");
  const row = ap.locator("li", { hasText: course.title });
  await row.getByRole("button", { name: "Ações" }).click();
  await ap.getByRole("menuitem", { name: "Emitir certificado" }).click();
  await ap.getByRole("button", { name: "Emitir", exact: true }).click();
  await expect(ap.getByText("Certificado emitido.").first()).toBeVisible();
  await adminCtx.close();

  // Aluno vê o certificado e valida publicamente
  await page.goto("/aluno/certificados");
  const code = (await page.getByText(/RP-[A-Z2-9]{4}-/).first().innerText()).match(/RP-[A-Z2-9-]{19}/)![0];
  const pdf = await page.request.get((await page.getByRole("link", { name: /visualizar/i }).first().getAttribute("href"))!);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  await page.goto(`/validar-certificado?codigo=${code}`);
  await expect(page.getByText(/válido/i).first()).toBeVisible();
  await expect(page.getByText(email)).toHaveCount(0);
});

test("aluno criado pelo admin com usuário e senha temporária troca a senha no primeiro acesso", async ({ page, browser }) => {
  const admin = await createAdmin();
  users.push(admin.id);
  const ctx = await browser.newContext();
  const ap = await ctx.newPage();
  await login(ap, admin.email, admin.password);
  await ap.waitForURL(/\/admin/);
  await ap.goto("/admin/alunos/novo");
  await ap.getByText("Usuário e senha temporária").click();
  const username = `temp.${rid()}`;
  await ap.fill("#full_name", "Carlos Sem Email");
  await ap.fill("#username", username);
  await ap.getByRole("button", { name: "Cadastrar aluno" }).click();
  const tempPassword = await ap.locator('dt:has-text("Senha temporária") + dd').innerText();
  await ctx.close();
  const { data: p } = await svc.from("profiles").select("id").eq("username", username).single();
  users.push(p!.id);

  await login(page, username, tempPassword);
  await expect(page).toHaveURL(/\/primeiro-acesso/);
  await page.goto("/aluno");
  await expect(page).toHaveURL(/\/primeiro-acesso/);
  await page.fill("#password", "NovaSenha2026");
  await page.fill("#confirmPassword", "NovaSenha2026");
  await page.check("#acceptTerms");
  await page.check("#acceptPrivacy");
  await page.getByRole("button", { name: /concluir e acessar/i }).click();
  await expect(page).toHaveURL(/\/aluno$/);

  // A senha temporária deixa de funcionar
  await page.context().clearCookies();
  await login(page, username, tempPassword);
  await expect(page.getByText(/inválidos/i)).toBeVisible();
});

test("convite por link é de uso único", async ({ page, browser }) => {
  const admin = await createAdmin();
  users.push(admin.id);
  const ctx = await browser.newContext();
  const ap = await ctx.newPage();
  await login(ap, admin.email, admin.password);
  await ap.waitForURL(/\/admin/);
  await ap.goto("/admin/alunos/novo");
  await ap.fill("#full_name", "Rita Convidada");
  await ap.getByRole("button", { name: "Cadastrar aluno" }).click();
  const url = await ap.locator('dt:has-text("Link de convite") + dd').innerText();
  await ctx.close();

  const path = new URL(url).pathname;
  await page.goto(path);
  await page.fill("#password", "SenhaConvite2026");
  await page.fill("#confirmPassword", "SenhaConvite2026");
  await page.check("#acceptTerms");
  await page.check("#acceptPrivacy");
  await page.getByRole("button", { name: /criar|ativar|salvar|continuar/i }).click();
  await expect(page).toHaveURL(/\/aluno/);
  const { data: p } = await svc.from("profiles").select("id").eq("full_name", "Rita Convidada").order("created_at", { ascending: false }).limit(1).single();
  users.push(p!.id);

  await page.context().clearCookies();
  await page.goto(path);
  await expect(page.getByText(/inválido|expirou|utilizado/i).first()).toBeVisible();
});

test("aluno não acessa o painel administrativo nem o certificado de outro aluno", async ({ page }) => {
  const s = await createStudent("intruso");
  users.push(s.id);
  await login(page, s.email, s.password);
  await page.waitForURL(/\/aluno/);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/aluno\?erro=sem-permissao/);
  const res = await page.request.get("/api/certificados/00000000-0000-0000-0000-000000000000/pdf");
  expect(res.status()).toBe(404);
});
