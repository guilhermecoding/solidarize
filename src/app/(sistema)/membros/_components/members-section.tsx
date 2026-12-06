import { redirect } from "next/navigation";

import { MembersPanel } from "@/app/(sistema)/membros/_components/members-panel";
import { getCurrentUser } from "@/lib/current-user";
import { hasReadAccess, hasWriteAccess } from "@/lib/member-access";
import { listInitialPlaces } from "@/services/beneficiary/beneficiary.service";
import { listInitialMemberSectors, listMembers } from "@/services/user/user.service";

export async function MembersSection() {
    const user = await getCurrentUser();

    if (!hasReadAccess(user)) {
        redirect("/");
    }

    const canWrite = hasWriteAccess(user);
    const [members, initialPlaces, initialSectors] = await Promise.all([
        listMembers(),
        canWrite ? listInitialPlaces(5) : Promise.resolve({ neighborhoods: [], cities: [] }),
        canWrite ? listInitialMemberSectors(5) : Promise.resolve([]),
    ]);

    return (
        <MembersPanel
            members={members}
            initialNeighborhoods={initialPlaces.neighborhoods}
            initialCities={initialPlaces.cities}
            initialSectors={initialSectors}
            canWrite={canWrite}
            currentUserId={user.id}
        />
    );
}
