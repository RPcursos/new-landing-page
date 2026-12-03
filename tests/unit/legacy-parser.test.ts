import { describe, expect, it } from "vitest";
import { parseCourseDetail } from "../../scripts/extract-legacy-content";

const SAMPLE = `Administração de Condomínios
Carga Horária
80 horas
Duração
3 meses
Modalidade
Online
Nível
Iniciante
O que você vai aprender
Gestão financeira do condomínio
Legislação condominial
Grade Curricular
12 módulos · 80 horas
01
Introdução à Gestão Condominial
02
Legislação Condominial
Importância para o Mercado de Trabalho
O mercado de condomínios cresce continuamente.
Curso
Gratuito
Certificado
R$ 49,99
Inscreva-se agora`;

describe("extração do site legado", () => {
  it("lê carga horária, duração, objetivos, grade e preços", () => {
    const r = parseCourseDetail(SAMPLE);
    expect(r.workloadHours).toBe(80);
    expect(r.duration).toBe("3 meses");
    expect(r.modality).toBe("Online");
    expect(r.level).toBe("Iniciante");
    expect(r.objectives).toEqual(["Gestão financeira do condomínio", "Legislação condominial"]);
    expect(r.modules).toEqual(["Introdução à Gestão Condominial", "Legislação Condominial"]);
    expect(r.coursePrice).toBe("Gratuito");
    expect(r.certPrice).toBe("R$ 49,99");
    expect(r.warnings).toEqual([]);
  });

  it("registra avisos em vez de inventar dados ausentes", () => {
    const r = parseCourseDetail("Curso sem detalhes");
    expect(r.modules).toEqual([]);
    expect(r.workloadHours).toBeNull();
    expect(r.warnings.length).toBeGreaterThan(0);
  });
});
