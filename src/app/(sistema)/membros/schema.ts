import { z } from "zod";

import {
    ADDRESS_COMPLEMENT_MAX_LENGTH,
    ADDRESS_NUMBER_MAX_LENGTH,
    isValidAddressNumber,
} from "@/lib/validate-address";
import { isValidContact } from "@/lib/validate-contact";
import { isValidCpf } from "@/lib/validate-cpf";
import { isBirthDateInputValid } from "@/lib/validate-date-of-birth";
import { brazilianStates } from "@/services/beneficiary/beneficiary.type";
import {
    userAccesses,
    userGenders,
    userPermissions,
    userRoles,
} from "@/services/user/user.type";

export const memberFormSchema = z.object({
    name: z.string().trim().min(2, "Informe o nome."),
    cpf: z.string().trim().refine(isValidCpf, "Informe um CPF válido."),
    email: z.email("Informe um e-mail válido."),
    contact: z.string().trim().refine(isValidContact, "Informe um contato com DDD."),
    street: z
        .string()
        .trim()
        .min(2, "Informe a rua.")
        .max(120, "A rua deve ter no máximo 120 caracteres."),
    number: z
        .string()
        .trim()
        .min(1, "Informe o número.")
        .max(ADDRESS_NUMBER_MAX_LENGTH, "O número deve ter no máximo 20 caracteres.")
        .refine(isValidAddressNumber, "Informe somente números ou número com letra (ex: 123 ou 123A)."),
    complement: z
        .string()
        .trim()
        .min(1, "Informe o complemento.")
        .max(ADDRESS_COMPLEMENT_MAX_LENGTH, "O complemento deve ter no máximo 120 caracteres."),
    neighborhood: z
        .string()
        .trim()
        .min(2, "Informe o bairro.")
        .max(100, "O bairro deve ter no máximo 100 caracteres."),
    city: z
        .string()
        .trim()
        .min(2, "Informe a cidade.")
        .max(100, "A cidade deve ter no máximo 100 caracteres."),
    state: z
        .string()
        .trim()
        .refine((value) => brazilianStates.some((uf) => uf === value), "Selecione a UF."),
    sector: z
        .string()
        .trim()
        .min(2, "Informe o setor.")
        .max(100, "O setor deve ter no máximo 100 caracteres."),
    dateOfBirth: z
        .string()
        .trim()
        .refine(isBirthDateInputValid, "Informe uma data válida no formato DD/MM/AAAA."),
    gender: z.enum(userGenders, "Selecione o gênero."),
    role: z.enum(userRoles, "Selecione o papel."),
    access: z.enum(userAccesses, "Selecione o acesso."),
    permission: z.enum(userPermissions, "Selecione a permissão."),
});

export const updateMemberSchema = memberFormSchema.extend({
    id: z.string().min(1, "Membro inválido."),
});

export const searchMembersSchema = z.object({
    query: z.string().trim().min(1).max(120),
});

export const searchMemberSectorsSchema = z.object({
    query: z.string().trim().min(1).max(100),
});

export const deleteMemberSchema = z.object({
    id: z.string().min(1, "Membro inválido."),
    password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
});

export const setMemberPasswordSchema = z.object({
    id: z.string().min(1, "Membro inválido."),
    password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
    newPassword: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
});

export type MemberFormValues = z.infer<typeof memberFormSchema>;
export type UpdateMemberValues = z.infer<typeof updateMemberSchema>;
