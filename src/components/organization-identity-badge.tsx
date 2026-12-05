import { HugeiconsIcon } from "@hugeicons/react";

import { cn } from "@/lib/utils";
import { getOrganizationTypeIcon } from "@/services/organization/organization.icons";
import { getOrganization } from "@/services/organization/organization.service";

/**
 * Exibe a identificação compacta (`ícone + nome`) da organização responsável cadastrada.
 */
export async function OrganizationIdentityBadge({
    className,
}: {
    className?: string;
}) {
    const organization = await getOrganization();

    if (!organization) {
        return null;
    }

    return (
        <div
            className={cn(
                "flex items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground border px-3 py-2 rounded-full",
                className,
            )}
            title={organization.name}
        >
            <HugeiconsIcon
                icon={getOrganizationTypeIcon(organization.type)}
                strokeWidth={2}
                className="size-4 shrink-0"
            />
            <span className="truncate">{organization.name}</span>
        </div>
    );
}
