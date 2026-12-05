/** Gera um certificado de exemplo (dados fictícios) para revisar o layout: pnpm certificate:preview arquivo.pdf */
import { writeFileSync } from "node:fs";
import { renderCertificatePdf } from "../src/lib/certificates/pdf";
const out = process.argv[2];
renderCertificatePdf({
  student_name: "Maria Exemplo da Silva", course_title: "Assistente Escolar", workload_hours: 80, workload_label: null,
  duration_label: "3 meses", enrolled_at: "2026-01-09T15:00:00Z", completed_at: "2026-04-09T15:00:00Z", issued_at: "2026-04-09T15:00:00Z",
  institution_name: "RP Cursos e Treinamentos", issuer_name: "RP Cursos e Treinamentos Profissionalizantes", institution_cnpj: "63.653.491/0001-90",
  city: "Belém/PA", legal_notice: "Curso Livre conforme Lei nº 9.394/1996 (LDB) e Decreto nº 5.154/2004",
  logo_url: "https://odyjvfahvvrlxibmxcwh.supabase.co/storage/v1/object/public/branding/logo/logo-rp.png",
  responsible_name: "Rogener Tavares Peniche", responsible_role: "Diretor Presidente", certificate_text: "concluiu com aproveitamento o curso de",
  verification_code: "RP-7K2M-9QXA-4TBN-H3DZ",
  modules: ["Introdução ao Ambiente Escolar","Legislação Educacional (LDB)","Organização e Funcionamento da Escola","Secretaria Escolar e Documentação","Atendimento a Pais e Alunos","Suporte ao Professor em Sala de Aula","Inclusão Escolar","Noções de Primeiros Socorros na Escola","Tecnologias na Educação","Comunicação e Relacionamento Interpessoal","Ética e Postura Profissional","Avaliação Final"],
}, "https://rpcursosetreinamentos.com.br/validar-certificado?codigo=RP-7K2M-9QXA-4TBN-H3DZ").then((b) => writeFileSync(out, b));
