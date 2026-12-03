import { expect, test } from "@playwright/test";

for (const path of ["/", "/cursos", "/promocoes", "/sobre", "/certificados", "/validar-certificado", "/contato", "/login", "/cadastro"]) {
  test(`sem rolagem horizontal no celular: ${path}`, async ({ page }) => {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
}

test("menu móvel abre e navega", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /abrir menu/i }).click();
  await page.getByRole("link", { name: "Cursos" }).last().click();
  await expect(page).toHaveURL(/\/cursos/);
});
