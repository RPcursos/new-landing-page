import { describe, expect, it } from "vitest";
import { normalizeWhatsapp, whatsappLink, whatsappMessages } from "@/lib/whatsapp";

describe("WhatsApp", () => {
  it("normaliza números", () => {
    expect(normalizeWhatsapp("+55 (94) 98108-4394")).toBe("5594981084394");
    expect(normalizeWhatsapp("123")).toBeNull();
  });

  it("gera link wa.me com mensagem codificada", () => {
    const msg = whatsappMessages.course("Auxiliar Administrativo & Gestão");
    const link = whatsappLink("5594981084394", msg);
    expect(link.startsWith("https://wa.me/5594981084394?text=")).toBe(true);
    expect(decodeURIComponent(link.split("text=")[1])).toBe(msg);
    expect(link).not.toContain(" ");
    expect(link).toContain("%26");
  });

  it("usa os textos definidos para curso e certificado", () => {
    expect(whatsappMessages.course("X")).toBe(
      "Olá! Tenho interesse no curso X, que encontrei no site da RP Cursos e Treinamentos. Gostaria de saber mais sobre a matrícula.",
    );
    expect(whatsappMessages.certificate("X")).toBe("Olá! Gostaria de informações sobre o certificado do curso X.");
  });
});
