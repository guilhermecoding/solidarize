"use server";

import { revalidatePath, updateTag } from "next/cache";

import { organizationWriteActionClient } from "@/lib/safe-action";
import { AUDIT_LOG_CACHE_TAG } from "@/services/audit/audit.service";
import {
    ORGANIZATION_CACHE_TAG,
    upsertOrganization,
} from "@/services/organization/organization.service";
import { organizationFormSchema, toOrganizationInput } from "./schema";

function refreshOrganizationCaches() {
    updateTag(ORGANIZATION_CACHE_TAG);
    updateTag(AUDIT_LOG_CACHE_TAG);
    revalidatePath("/organizacao");
    revalidatePath("/entrar");
    revalidatePath("/", "layout");
    revalidatePath("/auditoria");
}

export const saveOrganizationAction = organizationWriteActionClient
    .inputSchema(organizationFormSchema)
    .action(async ({ parsedInput, ctx }) => {
        const result = await upsertOrganization(
            { id: ctx.actor.id, name: ctx.actor.name },
            toOrganizationInput(parsedInput),
        );

        if (result.ok) {
            refreshOrganizationCaches();
        }

        return result;
    });
