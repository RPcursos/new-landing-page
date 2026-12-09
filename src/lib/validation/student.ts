import { z } from "zod";
import { passwordSchema, phoneSchema } from "./auth";

export const profileSchema = z.object({
  fullName: z.string().trim().min(3, "Informe seu nome completo.").max(120),
  phone: phoneSchema,
});

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Informe a senha atual."), password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "As senhas não conferem." });

export const linkEmailSchema = z.object({ email: z.email("Informe um e-mail válido.").trim().toLowerCase() });

export const privacyRequestSchema = z.object({
  kind: z.enum(["support", "data_correction", "account_deletion"]),
  message: z.string().trim().min(5, "Descreva sua solicitação.").max(4000),
});

/** WhatsApp obrigatório no pedido de matrícula: DDD + número (DDI 55 opcional). */
export const enrollmentRequestSchema = z.object({
  phone: z
    .string()
    .trim()
    .min(1, "Informe seu WhatsApp com DDD.")
    .regex(/^\+?[0-9 ()-]{8,20}$/, "Use apenas números, espaços, parênteses ou hífen.")
    .refine((v) => {
      const d = v.replace(/\D/g, "");
      if (v.startsWith("+") && !d.startsWith("55")) return false;
      return d.length === 10 || d.length === 11 || ((d.length === 12 || d.length === 13) && d.startsWith("55"));
    }, "Informe o número com DDD, ex.: (94) 98108-4394."),
});
