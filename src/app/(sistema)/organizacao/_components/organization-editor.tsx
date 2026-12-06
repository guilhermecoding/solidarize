"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Edit03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import { OrganizationDrawer } from "@/app/(sistema)/organizacao/_components/organization-drawer";
import { ResultDialog } from "@/components/shared/result-dialog";
import { Button } from "@/components/ui/button";
import { useMemberAccess } from "@/hooks/use-member-access";
import type { OrganizationRecord } from "@/services/organization/organization.type";

/**
 * Botão de edição da organização no canto superior direito, restrito a administradores com permissão total.
 */
export function OrganizationEditor({
    organization,
    canWrite: initialCanWrite,
}: {
    organization: OrganizationRecord | null;
    canWrite: boolean;
}) {
    const router = useRouter();
    const access = useMemberAccess();
    const canWrite = access.isPending ? initialCanWrite : access.canWrite;
    const [open, setOpen] = useState(false);
    const [savedMessage, setSavedMessage] = useState<string | null>(null);

    if (!canWrite) {
        return null;
    }

    return (
        <>
            <Button
                type="button"
                variant="outline"
                size="default"
                aria-label={organization ? "Editar organização" : "Configurar organização"}
                title={organization ? "Editar organização" : "Configurar organização"}
                onClick={() => setOpen(true)}
                className="shrink-0 gap-2 w-full sm:w-fit"
            >
                <HugeiconsIcon icon={Edit03Icon} strokeWidth={2} />
                Editar
            </Button>
            <OrganizationDrawer
                open={open}
                organization={organization}
                onOpenChange={setOpen}
                onSaved={(message) => {
                    setOpen(false);
                    setSavedMessage(message);
                    router.refresh();
                }}
            />
            <ResultDialog
                status="success"
                open={savedMessage !== null}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        setSavedMessage(null);
                    }
                }}
                title="Organização salva!"
                subtitle={savedMessage ?? ""}
            />
        </>
    );
}
