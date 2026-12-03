import { z } from "zod";

export const passwordSchema = z
  .string()
  .min(8, "A senha deve ter pelo menos 8 caracteres.")
  .max(72, "A senha deve ter no máximo 72 caracteres.")
  .regex(/[A-Za-z]/, "Inclua pelo menos uma letra.")
  .regex(/[0-9]/, "Inclua pelo menos um número.");

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{8,20}$/, "Telefone inválido.")
  .optional()
  .or(z.literal("").transform(() => undefined));

export const signUpSchema = z
  .object({
    fullName: z.string().trim().min(3, "Informe seu nome completo.").max(120),
    email: z.email("Informe um e-mail válido.").trim().toLowerCase(),
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { error: "É necessário aceitar os termos de uso." }),
    acceptPrivacy: z.literal(true, { error: "É necessário aceitar a política de privacidade." }),
  })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "As senhas não conferem." });

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, "Informe seu e-mail ou nome de usuário.").max(254),
  password: z.string().min(1, "Informe sua senha.").max(72),
  next: z.string().optional(),
});

export const recoverSchema = z.object({ email: z.email("Informe um e-mail válido.").trim().toLowerCase() });

export const newPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, { path: ["confirmPassword"], message: "As senhas não conferem." });

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9._-]{2,29}$/, "Use de 3 a 30 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado.");
