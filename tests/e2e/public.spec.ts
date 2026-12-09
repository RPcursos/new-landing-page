import { expect, test } from "@playwright/test";

test.describe("site público", () => {
  test("home exibe hero, cursos e botão de WhatsApp", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Conhecimento que transforma");
    const wa = page.locator('a[href^="https://wa.me/"]').first();
    await expect(wa).toBeVisible();
  });

  test("catálogo filtra pela busca", async ({ page }) => {
    await page.goto("/cursos?q=condom");
    await expect(page.getByText(/Administração de Condomínios/i).first()).toBeVisible();
  });

  test("página do curso tem mensagem de WhatsApp codificada com o nome do curso", async ({ page }) => {
    await page.goto("/cursos?q=condom");
    await page.getByRole("link", { name: /Administração de Condomínios/i }).first().click();
    await page.waitForURL(/\/cursos\/[a-z0-9-]+$/);
    // Curso gratuito com matrícula pelo WhatsApp (taxa do certificado paga antes)
    await expect(page.getByRole("link", { name: /Quero me matricular/i })).toHaveAttribute("href", /^\/matricula\/[a-z0-9-]+$/);
    await expect(page.getByText("Taxa do certificado", { exact: false }).first()).toBeVisible();
    const hrefs = await page.locator('a[href^="https://wa.me/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
    const msgs = hrefs.map((h) => decodeURIComponent(h.split("text=")[1] ?? ""));
    expect(msgs.some((m) => m.includes("Tenho interesse no curso Administração de Condomínios"))).toBe(true);
  });

  test("validação de certificado inexistente", async ({ page }) => {
    await page.goto("/validar-certificado");
    await page.getByLabel(/código/i).fill("RP-ZZZZ-ZZZZ-ZZZZ-ZZZZ");
    await page.getByRole("button", { name: /validar/i }).click();
    await expect(page.getByText(/não encontrado/i)).toBeVisible();
  });

  test("áreas privadas exigem login", async ({ page }) => {
    await page.goto("/aluno");
    await expect(page).toHaveURL(/\/login/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login/);
  });

  test("páginas privadas não são indexadas", async ({ page }) => {
    await page.goto("/login");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});
