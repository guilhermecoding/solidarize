import { redirect } from "next/navigation";

import { MembersPanel } from "@/app/(sistema)/membros/_components/members-panel";
import { getCurrentUser } from "@/lib/current-user";
import { hasReadAccess, hasWriteAccess } from "@/lib/member-access";
import { listInitialNeighborhoods } from "@/services/beneficiary/beneficiary.service";
import { listMembers } from "@/services/user/user.service";

export async function MembersSection() {
    const user = await getCurrentUser();

    if (!hasReadAccess(user)) {
        redirect("/");
    }

    const canWrite = hasWriteAccess(user);
    const [members, initialNeighborhoods] = await Promise.all([
        listMembers(),
        canWrite ? listInitialNeighborhoods(5) : Promise.resolve([]),
    ]);

    return (
        <MembersPanel
            members={members}
            initialNeighborhoods={initialNeighborhoods}
            canWrite={canWrite}
            currentUserId={user.id}
        />
    );
}
