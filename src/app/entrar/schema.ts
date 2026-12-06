import { z } from "zod";

export const loginEmailSchema = z.email("Informe um e-mail válido.");
export const loginPasswordSchema = z.string().min(8, "A senha deve ter pelo menos 8 caracteres.");

export const loginSchema = z.object({
    email: loginEmailSchema,
    password: loginPasswordSchema,
    next: z.string().max(2048).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
