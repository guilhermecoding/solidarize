import type { BrazilianState } from "@/services/beneficiary/beneficiary.type";

export const ORGANIZATION_SINGLETON_ID = "default";

export const organizationTypes = ["church", "charity", "school", "hospital"] as const;
export type OrganizationType = (typeof organizationTypes)[number];

export const organizationTypeLabels: Record<OrganizationType, string> = {
    church: "Igreja",
    charity: "Instituição de caridade",
    school: "Escola",
    hospital: "Hospital",
};

/**
 * Verifica se o valor informado corresponde a um tipo de organização válido.
 */
export function isOrganizationType(value: string): value is OrganizationType {
    return organizationTypes.some((type) => type === value);
}

export type OrganizationRecord = {
    id: string;
    name: string;
    type: OrganizationType;
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: BrazilianState | "";
    contact: string;
    formattedAddress: string;
};

export type OrganizationInput = {
    name: string;
    type: OrganizationType;
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    contact: string;
};

/**
 * Formata o endereço da organização no padrão `Rua, Número, Bairro, Cidade - UF`.
 */
export function formatOrganizationAddress(parts: {
    street?: string | null;
    number?: string | null;
    neighborhood?: string | null;
    city?: string | null;
    state?: string | null;
}): string {
    const street = parts.street?.trim() ?? "";
    const number = parts.number?.trim() ?? "";
    const neighborhood = parts.neighborhood?.trim() ?? "";
    const city = parts.city?.trim() ?? "";
    const state = parts.state?.trim() ?? "";

    const prefixParts = [street, number, neighborhood].filter((part) => part.length > 0);
    const cityState = city && state ? `${city} - ${state}` : city || state;

    if (cityState) {
        prefixParts.push(cityState);
    }

    return prefixParts.join(", ");
}
