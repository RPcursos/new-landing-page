import { describe, expect, it } from "vitest";
import { generateInviteToken, generateTemporaryPassword, isInternalEmail, makeInternalEmail, sha256Hex } from "@/lib/security/tokens";
import { sniff } from "@/lib/security/uploads";
import { safeNext } from "@/lib/auth/redirect";

describe("tokens e senhas", () => {
  it("gera tokens de convite de alta entropia e hash SHA-256", () => {
    const a = generateInviteToken();
    const b = generateInviteToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(sha256Hex(a)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gera senhas temporárias fortes", () => {
    for (let i = 0; i < 50; i++) {
      const pw = generateTemporaryPassword();
      expect(pw).toHaveLength(16);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[0-9]/);
      expect(pw).not.toMatch(/[O0Il1]/);
    }
  });

  it("e-mails internos usam domínio reservado .invalid", () => {
    const e = makeInternalEmail();
    expect(isInternalEmail(e)).toBe(true);
    expect(e.endsWith("@accounts.invalid")).toBe(true);
    expect(isInternalEmail("aluno@gmail.com")).toBe(false);
  });
});

describe("redirecionamento seguro", () => {
  it("aceita somente caminhos internos", () => {
    expect(safeNext("/aluno/cursos")).toBe("/aluno/cursos");
    expect(safeNext("//evil.com")).toBe("/aluno");
    expect(safeNext("https://evil.com")).toBe("/aluno");
    expect(safeNext("/\\evil.com")).toBe("/aluno");
    expect(safeNext(null, "/admin")).toBe("/admin");
  });
});

describe("validação de uploads por assinatura", () => {
  it("identifica tipos reais e rejeita conteúdo disfarçado", () => {
    expect(sniff(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), "a.pdf")?.mime).toBe("application/pdf");
    expect(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), "a.png")?.mime).toBe("image/png");
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]), "a.jpg")?.mime).toBe("image/jpeg");
    const html = new TextEncoder().encode("<html><script>alert(1)</script>");
    expect(sniff(html, "foto.png")).toBeNull();
    const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'>");
    expect(sniff(svg, "logo.svg")).toBeNull();
  });
});
