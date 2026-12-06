import "server-only";

import { cacheLife, cacheTag } from "next/cache";

import {
    serverFailure,
    serverSuccess,
    type ServerResponse,
} from "@/@types/server-response";
import { organizationFormSchema } from "@/app/(sistema)/organizacao/schema";
import type { Organization as PrismaOrganization } from "@/generated/prisma/client";
import prisma from "@/lib/prisma";
import { formatContact, normalizeContact } from "@/lib/validate-contact";
import { recordAuditLog } from "@/services/audit/audit.service";
import { isBrazilianState } from "@/services/beneficiary/beneficiary.type";
import {
    ORGANIZATION_SINGLETON_ID,
    formatOrganizationAddress,
    isOrganizationType,
    type OrganizationInput,
    type OrganizationRecord,
} from "@/services/organization/organization.type";

export const ORGANIZATION_CACHE_TAG = "organization";

export type OrganizationActor = {
    id: string;
    name: string;
};

/**
 * Busca os dados da organização responsável cadastrada no sistema.
 */
export async function getOrganization(): Promise<OrganizationRecord | null> {
    "use cache";
    cacheTag(ORGANIZATION_CACHE_TAG);
    cacheLife("hours");

    const organization = await prisma.organization.findUnique({
        where: { id: ORGANIZATION_SINGLETON_ID },
    });

    if (!organization) {
        return null;
    }

    return mapOrganization(organization);
}

/**
 * Cria ou atualiza os dados da organização responsável e registra evento na trilha de auditoria.
 */
export async function upsertOrganization(
    actor: OrganizationActor,
    input: OrganizationInput,
): Promise<ServerResponse<OrganizationRecord>> {
    const parsed = organizationFormSchema.safeParse(input);

    if (!parsed.success) {
        return serverFailure(
            parsed.error.issues[0]?.message ?? "Dados da organização inválidos.",
        );
    }

    const values = parsed.data;
    const normalizedType = isOrganizationType(values.type) ? values.type : "charity";
    const data = {
        name: values.name,
        type: normalizedType,
        street: nullableText(values.street),
        number: nullableText(values.number),
        neighborhood: nullableText(values.neighborhood),
        city: nullableText(values.city),
        state: nullableText(values.state),
        contact: values.contact ? normalizeContact(values.contact) : null,
    };

    const existing = await prisma.organization.findUnique({
        where: { id: ORGANIZATION_SINGLETON_ID },
        select: { id: true },
    });

    const saved = await prisma.organization.upsert({
        where: { id: ORGANIZATION_SINGLETON_ID },
        create: {
            id: ORGANIZATION_SINGLETON_ID,
            ...data,
        },
        update: data,
    });

    await recordAuditLog({
        action: "organization.update",
        entityType: "organization",
        entityId: saved.id,
        entityLabel: saved.name,
        description: existing
            ? `Organização atualizada (${saved.name})`
            : `Organização cadastrada (${saved.name})`,
        actorId: actor.id,
        actorName: actor.name,
        metadata: {
            type: saved.type,
        },
    });

    return serverSuccess(
        mapOrganization(saved),
        existing
            ? "Organização atualizada com sucesso."
            : "Organização cadastrada com sucesso.",
    );
}

function nullableText(value: string): string | null {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

function mapOrganization(row: PrismaOrganization): OrganizationRecord {
    const type = isOrganizationType(row.type) ? row.type : "charity";
    const street = row.street ?? "";
    const number = row.number ?? "";
    const neighborhood = row.neighborhood ?? "";
    const city = row.city ?? "";
    const state = row.state && isBrazilianState(row.state) ? row.state : "";
    const contact = row.contact ? formatContact(row.contact) : "";

    return {
        id: row.id,
        name: row.name,
        type,
        street,
        number,
        neighborhood,
        city,
        state,
        contact,
        formattedAddress: formatOrganizationAddress({
            street,
            number,
            neighborhood,
            city,
            state,
        }),
    };
}
