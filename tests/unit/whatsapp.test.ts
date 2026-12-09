import { describe, expect, it } from "vitest";
import { normalizeWhatsapp, studentWhatsapp, whatsappLink, whatsappMessages } from "@/lib/whatsapp";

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

  it("converte o WhatsApp digitado pelo aluno para o wa.me", () => {
    expect(studentWhatsapp("(94) 98108-4394")).toBe("5594981084394");
    expect(studentWhatsapp("+55 94 98108-4394")).toBe("5594981084394");
    expect(studentWhatsapp("9410843")).toBeNull();
    expect(studentWhatsapp("+1 415 555 0100")).toBeNull();
  });

  it("mensagens do pedido de matrícula levam código e dados do aluno", () => {
    const proof = whatsappMessages.enrollmentProof({ code: "PED-ABC234", name: "Maria Silva", email: "maria@ex.com", phone: "(94) 90000-0000", course: "Curso X", amount: "R$ 59,99" });
    for (const t of ["PED-ABC234", "Maria Silva", "maria@ex.com", "(94) 90000-0000", "Curso X", "R$ 59,99"]) expect(proof).toContain(t);
    const pending = whatsappMessages.enrollmentPending({ name: "Maria Silva", code: "PED-ABC234", course: "Curso X", amount: "R$ 59,99", pixKey: null });
    expect(pending).toContain("Olá, Maria!");
    expect(pending).toContain("aguardando o pagamento");
    expect(pending).not.toContain("Chave PIX");
    expect(whatsappMessages.enrollmentApproved({ name: "Maria Silva", code: "PED-ABC234", course: "Curso X", loginUrl: "https://x/login" })).toContain("https://x/login");
  });
});
