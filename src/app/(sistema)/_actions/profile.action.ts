"use server";

import { revalidatePath, updateTag } from "next/cache";

import { serverFailure, serverSuccess } from "@/@types/server-response";
import { authActionClient } from "@/lib/safe-action";
import { AUDIT_LOG_CACHE_TAG } from "@/services/audit/audit.service";
import {
    BENEFICIARY_CACHE_TAG,
    listInitialPlaces,
    searchBeneficiaryPlaces,
} from "@/services/beneficiary/beneficiary.service";
import {
    USER_CACHE_TAG,
    changeMyPassword,
    getUserProfile,
    listInitialMemberSectors,
    searchMemberSectors,
    updateMyProfile,
} from "@/services/user/user.service";
import {
    changeMyPasswordSchema,
    profileFormSchema,
    searchProfilePlacesSchema,
    searchProfileSectorsSchema,
} from "./profile.schema";

function refreshAudit() {
    updateTag(AUDIT_LOG_CACHE_TAG);
    revalidatePath("/auditoria");
}

export const getMyProfileAction = authActionClient.action(async ({ ctx }) => {
    const [profile, initialPlaces, initialSectors] = await Promise.all([
        getUserProfile(ctx.actor.id),
        listInitialPlaces(5),
        listInitialMemberSectors(5),
    ]);

    if (!profile) {
        return serverFailure("Perfil não encontrado.");
    }

    return serverSuccess({
        profile,
        initialNeighborhoods: initialPlaces.neighborhoods,
        initialCities: initialPlaces.cities,
        initialSectors,
    });
});

export const updateMyProfileAction = authActionClient
    .inputSchema(profileFormSchema)
    .action(async ({ parsedInput, ctx }) => {
        const result = await updateMyProfile(ctx.actor, parsedInput);

        if (result.ok) {
            updateTag(USER_CACHE_TAG);
            updateTag(BENEFICIARY_CACHE_TAG);
            revalidatePath("/", "layout");
            revalidatePath("/membros");
            revalidatePath("/indicadores");
            refreshAudit();
        }

        return result;
    });

export const changeMyPasswordAction = authActionClient
    .inputSchema(changeMyPasswordSchema)
    .action(async ({ parsedInput, ctx }) => {
        const result = await changeMyPassword(ctx.actor, parsedInput);
        refreshAudit();
        return result;
    });

export const searchProfilePlacesAction = authActionClient
    .inputSchema(searchProfilePlacesSchema)
    .action(async ({ parsedInput }) => {
        return searchBeneficiaryPlaces(
            parsedInput.field,
            parsedInput.query.replace(/\s+/g, " "),
        );
    });

export const searchProfileSectorsAction = authActionClient
    .inputSchema(searchProfileSectorsSchema)
    .action(async ({ parsedInput }) => {
        return searchMemberSectors(parsedInput.query.replace(/\s+/g, " "));
    });
