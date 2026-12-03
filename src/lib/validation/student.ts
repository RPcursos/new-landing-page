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
