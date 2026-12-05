import { HugeiconsIcon } from "@hugeicons/react";
import { Building03Icon } from "@hugeicons/core-free-icons";

import { OrganizationEditor } from "@/app/(sistema)/organizacao/_components/organization-editor";
import TitlePage from "@/components/title-page";
import { Separator } from "@/components/ui/separator";
import { getCurrentUser } from "@/lib/current-user";
import { hasWriteAccess } from "@/lib/member-access";
import { getOrganizationTypeIcon } from "@/services/organization/organization.icons";
import { getOrganization } from "@/services/organization/organization.service";
import { organizationTypeLabels } from "@/services/organization/organization.type";

const EMPTY_VALUE = "Não informado";

/**
 * Carrega e exibe os dados da organização responsável e o controle de edição para administradores.
 */
export async function OrganizationSection() {
    const [user, organization] = await Promise.all([
        getCurrentUser(),
        getOrganization(),
    ]);
    const canWrite = hasWriteAccess(user);

    return (
        <>
            <div className="flex items-start justify-between gap-4">
                {organization ? (
                    <div className="flex min-w-0 items-center gap-4">
                        <span className="flex size-14 shrink-0 items-center justify-center rounded-2xl border bg-muted/50 text-foreground">
                            <HugeiconsIcon
                                icon={getOrganizationTypeIcon(organization.type)}
                                strokeWidth={2}
                                className="size-7"
                            />
                        </span>
                        <div className="min-w-0 flex flex-col gap-1">
                            <h1 className="font-young-serif text-3xl leading-tight break-words sm:text-4xl">
                                {organization.name}
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                Organização responsável
                            </p>
                        </div>
                    </div>
                ) : (
                    <TitlePage
                        title="Organização"
                        description="Informações da organização responsável pela plataforma."
                    />
                )}
                <OrganizationEditor organization={organization} canWrite={canWrite} />
            </div>

            <Separator />

            {organization ? (
                <div className="flex flex-col gap-5">
                    <div className="flex flex-col gap-1">
                        <span className="text-sm text-muted-foreground">
                            Tipo de organização
                        </span>
                        <span className="inline-flex items-center gap-2 text-base font-bold">
                            <HugeiconsIcon
                                icon={getOrganizationTypeIcon(organization.type)}
                                strokeWidth={2}
                                className="size-4 shrink-0"
                            />
                            {organizationTypeLabels[organization.type]}
                        </span>
                    </div>

                    <div className="flex flex-col gap-1">
                        <span className="text-sm text-muted-foreground">Endereço</span>
                        <span className="text-base font-bold">
                            {organization.formattedAddress || EMPTY_VALUE}
                        </span>
                    </div>

                    <div className="flex flex-col gap-1">
                        <span className="text-sm text-muted-foreground">Contato</span>
                        <span className="text-base font-bold">
                            {organization.contact || EMPTY_VALUE}
                        </span>
                    </div>
                </div>
            ) : (
                <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border bg-card px-6 py-14 text-center text-muted-foreground">
                    <HugeiconsIcon icon={Building03Icon} strokeWidth={2} className="size-10" />
                    <div className="flex flex-col gap-1">
                        <p className="text-base font-semibold text-foreground">
                            Nenhuma organização configurada
                        </p>
                        <p className="text-sm">
                            {canWrite
                                ? "Use o botão de edição no canto superior direito para cadastrar a organização responsável."
                                : "Os dados da organização responsável ainda não foram cadastrados por um administrador."}
                        </p>
                    </div>
                </div>
            )}
        </>
    );
}
