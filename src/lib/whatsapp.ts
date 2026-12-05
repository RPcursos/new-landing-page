export const DEFAULT_WHATSAPP = "5594981084394";

/** Normaliza para somente dígitos com DDI. Retorna null se inválido. */
export function normalizeWhatsapp(value: string | null | undefined): string | null {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length < 12 || digits.length > 13) return null;
  return digits;
}

export function whatsappLink(phone: string | null | undefined, message?: string): string {
  const number = normalizeWhatsapp(phone) ?? DEFAULT_WHATSAPP;
  const base = `https://wa.me/${number}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export const whatsappMessages = {
  general: () => "Olá! Gostaria de saber mais sobre os cursos da RP Cursos e Treinamentos.",
  course: (courseTitle: string) =>
    `Olá! Tenho interesse no curso ${courseTitle}, que encontrei no site da RP Cursos e Treinamentos. Gostaria de saber mais sobre a matrícula.`,
  enroll: (courseTitle: string) =>
    `Olá! Quero me matricular no curso ${courseTitle}, que encontrei no site da RP Cursos e Treinamentos.`,
  certificate: (courseTitle: string) => `Olá! Gostaria de informações sobre o certificado do curso ${courseTitle}.`,
  certificateCombo: () => "Olá! Gostaria de informações sobre o combo de certificados da RP Cursos e Treinamentos.",
  support: () => "Olá! Preciso de ajuda com meu acesso à área do aluno da RP Cursos e Treinamentos.",
};
