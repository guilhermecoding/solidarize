import { z } from "zod";

import {
    ADDRESS_COMPLEMENT_MAX_LENGTH,
    ADDRESS_NUMBER_MAX_LENGTH,
    ADDRESS_REFERENCE_MAX_LENGTH,
    isOptionalAddressNumberValid,
    isValidAddressNumber,
} from "@/lib/validate-address";
import { isValidContact, normalizeContact } from "@/lib/validate-contact";
import { isValidCpf, normalizeCpf } from "@/lib/validate-cpf";
import { isBirthDateInputValid } from "@/lib/validate-date-of-birth";
import {
    aidTypes,
    beneficiaryGenders,
    beneficiaryStatuses,
    brazilianStates,
    disabilityOptions,
    employments,
    isKinshipAllowed,
    isValidExpectedDeliveryDay,
    maritalStatuses,
    rentOptions,
    type BeneficiaryInput,
} from "@/services/beneficiary/beneficiary.type";

const CONTACT_FORMAT_MESSAGE =
    "Informe um contato no formato (XX) XXXXX-XXXX ou (XX) XXXX-XXXX.";

const optionalCpfSchema = z
    .string()
    .trim()
    .refine((value) => value === "" || isValidCpf(value), "Informe um CPF válido.");

const optionalEmailSchema = z
    .string()
    .trim()
    .refine((value) => value === "" || z.email().safeParse(value).success, "Informe um e-mail válido.");

const optionalBirthDateSchema = z
    .string()
    .trim()
    .refine(
        (value) => value === "" || isBirthDateInputValid(value),
        "Informe uma data válida no formato DD/MM/AAAA.",
    );

const optionalExpectedDeliveryDaySchema = z
    .string()
    .trim()
    .refine(
        (value) => value === "" || isValidExpectedDeliveryDay(value),
        "Informe um dia do mês entre 1 e 31.",
    );

const requiredExpectedDeliveryDaySchema = z
    .string()
    .trim()
    .min(1, "Informe o dia previsto para entrega de benefício.")
    .refine(
        isValidExpectedDeliveryDay,
        "Informe um dia do mês entre 1 e 31.",
    );

const notesSchema = z
    .string()
    .trim()
    .max(2000, "As observações devem ter no máximo 2000 caracteres.");

function optionalPlace(message: string) {
    return z.string().trim().refine((value) => value === "" || value.length >= 2, message);
}

function optionalChoice(values: readonly string[], message: string) {
    return z.string().trim().refine((value) => value === "" || values.includes(value), message);
}

function requiredChoice(values: readonly string[], message: string) {
    return z.string().trim().refine((value) => values.includes(value), message);
}

function contactListSchema() {
    return z.array(z.string().trim()).superRefine((contacts, ctx) => {
        const seen = new Set<string>();

        contacts.forEach((contact, index) => {
            const digits = normalizeContact(contact);

            if (digits.length === 0) {
                if (index > 0) {
                    ctx.addIssue({
                        code: "custom",
                        message: "Informe o contato.",
                        path: [index],
                    });
                }

                return;
            }

            if (!isValidContact(contact)) {
                ctx.addIssue({
                    code: "custom",
                    message: CONTACT_FORMAT_MESSAGE,
                    path: [index],
                });
                return;
            }

            if (seen.has(digits)) {
                ctx.addIssue({
                    code: "custom",
                    message: "Contato repetido.",
                    path: [index],
                });
                return;
            }

            seen.add(digits);
        });
    });
}

export const familyMemberFormSchema = z.object({
    id: z.string().trim(),
    name: z.string().trim().min(2, "Informe o nome."),
    kinship: z.string().trim(),
    cpf: optionalCpfSchema,
    street: optionalPlace("Informe a rua."),
    number: z
        .string()
        .trim()
        .max(ADDRESS_NUMBER_MAX_LENGTH, "O número deve ter no máximo 20 caracteres.")
        .refine(isOptionalAddressNumberValid, "Informe somente números ou número com letra (ex: 123 ou 123A)."),
    complement: z
        .string()
        .trim()
        .max(ADDRESS_COMPLEMENT_MAX_LENGTH, "O complemento deve ter no máximo 120 caracteres."),
    neighborhood: optionalPlace("Informe o bairro."),
    city: optionalPlace("Informe a cidade."),
    state: optionalChoice(brazilianStates, "Selecione a UF."),
    email: optionalEmailSchema,
    contacts: contactListSchema(),
    dateOfBirth: optionalBirthDateSchema,
    gender: requiredChoice(beneficiaryGenders, "Selecione o gênero."),
    maritalStatus: optionalChoice(maritalStatuses, "Selecione o estado civil."),
    employment: optionalChoice(employments, "Selecione a situação de trabalho."),
    profession: z.string().trim(),
    notes: notesSchema,
    status: optionalChoice(beneficiaryStatuses, "Selecione a situação."),
    aidType: optionalChoice(aidTypes, "Selecione o tipo de auxílio."),
    expectedDeliveryDay: optionalExpectedDeliveryDaySchema,
    disability: optionalChoice(disabilityOptions, "Informe se possui deficiência."),
    rent: optionalChoice(rentOptions, "Informe se paga aluguel."),
});

export const beneficiaryFormSchema = z.object({
    name: z.string().trim().min(2, "Informe o nome."),
    cpf: optionalCpfSchema,
    street: z.string().trim().min(2, "Informe a rua."),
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
    reference: z
        .string()
        .trim()
        .max(ADDRESS_REFERENCE_MAX_LENGTH, "A referência deve ter no máximo 120 caracteres."),
    neighborhood: z.string().trim().min(2, "Informe o bairro."),
    city: z.string().trim().min(2, "Informe a cidade."),
    state: requiredChoice(brazilianStates, "Selecione a UF."),
    email: optionalEmailSchema,
    contacts: contactListSchema(),
    dateOfBirth: z
        .string()
        .trim()
        .refine(isBirthDateInputValid, "Informe uma data válida no formato DD/MM/AAAA."),
    gender: requiredChoice(beneficiaryGenders, "Selecione o gênero."),
    maritalStatus: requiredChoice(maritalStatuses, "Selecione o estado civil."),
    employment: requiredChoice(employments, "Selecione a situação de trabalho."),
    profession: z.string().trim(),
    notes: notesSchema,
    status: requiredChoice(beneficiaryStatuses, "Selecione a situação."),
    aidType: requiredChoice(aidTypes, "Selecione o tipo de auxílio."),
    expectedDeliveryDay: requiredExpectedDeliveryDaySchema,
    disability: requiredChoice(disabilityOptions, "Informe se possui deficiência."),
    rent: requiredChoice(rentOptions, "Informe se paga aluguel."),
    members: z.array(familyMemberFormSchema),
    assistantIds: z.array(z.string().trim().min(1)).superRefine((ids, ctx) => {
        const seen = new Set<string>();

        ids.forEach((id, index) => {
            if (seen.has(id)) {
                ctx.addIssue({
                    code: "custom",
                    message: "Assistente repetido.",
                    path: [index],
                });
                return;
            }

            seen.add(id);
        });
    }),
}).superRefine((value, ctx) => {
    if (value.employment === "employed" && value.profession.length < 2) {
        ctx.addIssue({
            code: "custom",
            message: "Informe a profissão.",
            path: ["profession"],
        });
    }

    const cpfPaths = new Map<string, Array<Array<string | number>>>();
    const titularCpf = normalizeCpf(value.cpf);

    if (titularCpf) {
        cpfPaths.set(titularCpf, [["cpf"]]);
    }

    value.members.forEach((member, index) => {
        if (member.employment === "employed" && member.profession.length < 2) {
            ctx.addIssue({
                code: "custom",
                message: "Informe a profissão.",
                path: ["members", index, "profession"],
            });
        }

        if (!isKinshipAllowed(member.kinship, member.gender)) {
            ctx.addIssue({
                code: "custom",
                message: "Selecione o vínculo.",
                path: ["members", index, "kinship"],
            });
        }

        const cpf = normalizeCpf(member.cpf);

        if (!cpf) {
            return;
        }

        const paths = cpfPaths.get(cpf);

        if (paths) {
            ctx.addIssue({
                code: "custom",
                message: "Este CPF está repetido no cadastro.",
                path: ["members", index, "cpf"],
            });

            for (const path of paths) {
                ctx.addIssue({
                    code: "custom",
                    message: "Este CPF está repetido no cadastro.",
                    path,
                });
            }

            paths.push(["members", index, "cpf"]);
            return;
        }

        cpfPaths.set(cpf, [["members", index, "cpf"]]);
    });
});

export const updateBeneficiarySchema = beneficiaryFormSchema.extend({
    id: z.string().min(1, "Beneficiário inválido."),
});

export const searchBeneficiariesSchema = z.object({
    query: z.string().trim().min(1).max(120),
});

export const searchBeneficiaryPlacesSchema = z.object({
    field: z.enum(["neighborhood", "city"]),
    query: z.string().trim().min(1).max(120),
});

export const deleteBeneficiarySchema = z.object({
    id: z.string().min(1, "Beneficiário inválido."),
    password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres."),
});

export type BeneficiaryFormValues = z.infer<typeof beneficiaryFormSchema>;
export type FamilyMemberFormValues = z.infer<typeof familyMemberFormSchema>;
export type UpdateBeneficiaryValues = z.infer<typeof updateBeneficiarySchema>;

export const emptyFamilyMemberFormValues: FamilyMemberFormValues = {
    id: "",
    name: "",
    kinship: "",
    cpf: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    email: "",
    contacts: [],
    dateOfBirth: "",
    gender: "",
    maritalStatus: "",
    employment: "",
    profession: "",
    notes: "",
    status: "",
    aidType: "",
    expectedDeliveryDay: "",
    disability: "",
    rent: "",
};

export const emptyBeneficiaryFormValues: BeneficiaryFormValues = {
    name: "",
    cpf: "",
    street: "",
    number: "",
    complement: "",
    reference: "",
    neighborhood: "",
    city: "",
    state: "",
    email: "",
    contacts: [""],
    dateOfBirth: "",
    gender: "unspecified",
    maritalStatus: "",
    employment: "",
    profession: "",
    notes: "",
    status: "",
    aidType: "",
    expectedDeliveryDay: "",
    disability: "",
    rent: "",
    members: [],
    assistantIds: [],
};

export function toBeneficiaryInput(value: BeneficiaryFormValues): BeneficiaryInput {
    return value;
}
