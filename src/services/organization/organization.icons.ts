import {
    Building03Icon,
    CharityIcon,
    ChurchIcon,
    Hospital01Icon,
    SchoolIcon,
} from "@hugeicons/core-free-icons";
import type { IconSvgElement } from "@hugeicons/react";

import {
    isOrganizationType,
    type OrganizationType,
} from "@/services/organization/organization.type";

export const ORGANIZATION_FALLBACK_ICON: IconSvgElement = Building03Icon;

/**
 * Mapa configurável que associa cada tipo de organização ao seu ícone exclusivo.
 */
export const organizationTypeIcons: Record<OrganizationType, IconSvgElement> = {
    church: ChurchIcon,
    charity: CharityIcon,
    school: SchoolIcon,
    hospital: Hospital01Icon,
};

/**
 * Retorna o ícone exclusivo configurado para o tipo de organização informado.
 */
export function getOrganizationTypeIcon(type: string | null | undefined): IconSvgElement {
    if (type && isOrganizationType(type)) {
        return organizationTypeIcons[type];
    }

    return ORGANIZATION_FALLBACK_ICON;
}
