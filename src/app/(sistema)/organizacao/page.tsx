import { Suspense } from "react";
import type { Metadata } from "next";

import { OrganizationSection } from "@/app/(sistema)/organizacao/_components/organization-section";
import { OrganizationSkeleton } from "@/app/(sistema)/organizacao/_components/organization-skeleton";
import Page from "@/components/shared/page";
import Section from "@/components/shared/section";
import TitlePage from "@/components/title-page";

export const metadata: Metadata = {
    title: "Organização",
    description: "Informações da organização responsável pela plataforma.",
};

/**
 * Página dedicada às informações e configuração da organização responsável.
 */
export default function OrganizationPage() {
    return (
        <Page showBack>
            <Section>
                <TitlePage
                    title="Organização"
                    description="Informações da organização responsável pela plataforma."
                />
            </Section>

            <Section className="flex flex-col gap-6 mt-12">
                <Suspense fallback={<OrganizationSkeleton />}>
                    <OrganizationSection />
                </Suspense>
            </Section>
        </Page>
    );
}
