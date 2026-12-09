export const DEFAULT_WHATSAPP = "5594981084394";

/** Normaliza para somente dígitos com DDI. Retorna null se inválido. */
export function normalizeWhatsapp(value: string | null | undefined): string | null {
  const digits = (value ?? "").replace(/\D/g, "");
  if (digits.length < 12 || digits.length > 13) return null;
  return digits;
}

/**
 * Número de um aluno (digitado livremente, ex.: "(94) 98108-4394") no formato do wa.me.
 * Números brasileiros sem DDI recebem 55. Retorna null se não parecer um celular válido.
 */
export function studentWhatsapp(value: string | null | undefined): string | null {
  const raw = (value ?? "").trim();
  const digits = raw.replace(/\D/g, "");
  // Com "+" e DDI de outro país: não é possível montar o link com segurança
  if (raw.startsWith("+") && !digits.startsWith("55")) return null;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  if ((digits.length === 12 || digits.length === 13) && digits.startsWith("55")) return digits;
  return null;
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
  /** Aluno → escola: envio do comprovante do pedido de matrícula */
  enrollmentProof: (d: { code: string; name: string; email: string; phone: string | null; course: string; amount: string | null }) =>
    [
      `Olá! Fiz o pedido de matrícula *${d.code}* no site da RP Cursos e Treinamentos e estou enviando o comprovante de pagamento.`,
      "",
      `*Pedido:* ${d.code}`,
      `*Nome:* ${d.name}`,
      `*E-mail:* ${d.email}`,
      d.phone ? `*WhatsApp:* ${d.phone}` : null,
      `*Curso:* ${d.course}`,
      d.amount ? `*Valor:* ${d.amount}` : null,
    ]
      .filter((l) => l !== null)
      .join("\n"),
  /** Escola → aluno: lembrete de pagamento pendente */
  enrollmentPending: (d: { name: string; code: string; course: string; amount: string | null; pixKey: string | null }) =>
    [
      `Olá, ${d.name.split(" ")[0]}! Aqui é da RP Cursos e Treinamentos.`,
      `Recebemos o seu pedido de matrícula *${d.code}* no curso *${d.course}*.`,
      `Estamos só aguardando o pagamento${d.amount ? ` de *${d.amount}*` : ""} para liberar o seu acesso.`,
      d.pixKey ? `Chave PIX: *${d.pixKey}*` : null,
      "Assim que pagar, é só enviar o comprovante por aqui. Qualquer dúvida, estamos à disposição!",
    ]
      .filter((l) => l !== null)
      .join("\n"),
  /** Escola → aluno: acesso liberado */
  enrollmentApproved: (d: { name: string; code: string; course: string; loginUrl: string }) =>
    [
      `Olá, ${d.name.split(" ")[0]}! Pagamento confirmado ✅`,
      `Seu acesso ao curso *${d.course}* (pedido ${d.code}) já está liberado.`,
      `Entre na área do aluno com o seu e-mail e senha: ${d.loginUrl}`,
      "Bons estudos!",
    ].join("\n"),
  support: () => "Olá! Preciso de ajuda com meu acesso à área do aluno da RP Cursos e Treinamentos.",
};
