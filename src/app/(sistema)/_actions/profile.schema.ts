import { z } from "zod";

import { memberFormSchema } from "@/app/(sistema)/membros/schema";

export const profileFormSchema = memberFormSchema.omit({
    role: true,
    access: true,
    permission: true,
});

export const changeMyPasswordSchema = z.object({
    password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
    newPassword: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
});

export const searchProfilePlacesSchema = z.object({
    field: z.enum(["neighborhood", "city"]),
    query: z.string().trim().min(1).max(120),
});

export const searchProfileSectorsSchema = z.object({
    query: z.string().trim().min(1).max(100),
});

export type ProfileFormValues = z.infer<typeof profileFormSchema>;
export type ChangeMyPasswordValues = z.infer<typeof changeMyPasswordSchema>;
