import { z } from "zod";

import { isValidContact } from "@/lib/validate-contact";
import {
    brazilianStates,
    type BrazilianState,
} from "@/services/beneficiary/beneficiary.type";
import {
    organizationTypes,
    type OrganizationInput,
    type OrganizationType,
} from "@/services/organization/organization.type";

function optionalPlace(max: number, message: string, maxMessage: string) {
    return z
        .string()
        .trim()
        .max(max, maxMessage)
        .refine((value) => value === "" || value.length >= 2, message);
}

export const organizationFormSchema = z.object({
    name: z
        .string()
        .trim()
        .min(2, "Informe o nome da organização.")
        .max(120, "O nome deve ter no máximo 120 caracteres."),
    type: z.enum(organizationTypes, "Selecione o tipo de organização."),
    street: optionalPlace(
        120,
        "Informe uma rua válida.",
        "A rua deve ter no máximo 120 caracteres.",
    ),
    number: z
        .string()
        .trim()
        .max(20, "O número deve ter no máximo 20 caracteres."),
    neighborhood: optionalPlace(
        100,
        "Informe um bairro válido.",
        "O bairro deve ter no máximo 100 caracteres.",
    ),
    city: optionalPlace(
        100,
        "Informe uma cidade válida.",
        "A cidade deve ter no máximo 100 caracteres.",
    ),
    state: z
        .string()
        .trim()
        .refine(
            (value) => value === "" || brazilianStates.includes(value as BrazilianState),
            "Selecione uma UF válida.",
        ),
    contact: z
        .string()
        .trim()
        .refine(
            (value) => value === "" || isValidContact(value),
            "Informe um contato no formato (XX) XXXXX-XXXX ou (XX) XXXX-XXXX.",
        ),
});

export type OrganizationFormValues = z.infer<typeof organizationFormSchema>;

export const emptyOrganizationFormValues: OrganizationFormValues = {
    name: "",
    type: "charity",
    street: "",
    number: "",
    neighborhood: "",
    city: "",
    state: "",
    contact: "",
};

/**
 * Converte os valores validados do formulário para o payload de entrada do serviço.
 */
export function toOrganizationInput(value: OrganizationFormValues): OrganizationInput {
    return {
        ...value,
        type: value.type as OrganizationType,
    };
}
