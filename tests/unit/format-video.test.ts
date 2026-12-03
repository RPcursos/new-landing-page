import { describe, expect, it } from "vitest";
import { formatCents, parseMoneyToCents, slugify } from "@/lib/format";
import { toEmbedUrl } from "@/lib/video";

describe("formatação", () => {
  it("converte valores monetários para centavos", () => {
    expect(parseMoneyToCents("49,99")).toBe(4999);
    expect(parseMoneyToCents("R$ 1.234,50")).toBe(123450);
    expect(parseMoneyToCents("100")).toBe(10000);
    expect(parseMoneyToCents("-5")).toBeNull();
    expect(parseMoneyToCents("abc")).toBeNull();
  });
  it("formata centavos em reais", () => {
    expect(formatCents(4999).replace(/\s/g, " ")).toBe("R$ 49,99");
  });
  it("gera slugs sem acentos", () => {
    expect(slugify("Administração de Condomínios")).toBe("administracao-de-condominios");
  });
});

describe("incorporação de vídeos", () => {
  it("aceita somente provedores autorizados via https", () => {
    expect(toEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0");
    expect(toEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(toEmbedUrl("https://vimeo.com/123456789")).toBe("https://player.vimeo.com/video/123456789");
    expect(toEmbedUrl("http://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(toEmbedUrl("https://evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(toEmbedUrl("javascript:alert(1)")).toBeNull();
  });
});
