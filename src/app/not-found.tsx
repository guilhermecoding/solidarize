import type { Metadata } from "next";
import Link from "next/link";
import { Home01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import IconLogo from "@/components/logo/icon-logo";
import TextLogo from "@/components/logo/text-logo";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
    title: "Página não encontrada",
    description: "A página que você tentou acessar não existe ou foi movida.",
};

/**
 * Página global de erro 404 exibida para rotas inexistentes ou chamadas a `notFound()`.
 */
export default function NotFound() {
    return (
        <main className="flex min-h-dvh flex-1 flex-col items-center justify-center px-6 py-12 text-center text-foreground">
            <div className="flex w-full max-w-md flex-col items-center gap-6 p-8">
                <div className="flex items-center gap-2 opacity-85">
                    <IconLogo className="size-7" />
                    <TextLogo className="text-xl" />
                </div>

                <div className="flex flex-col items-center gap-3">
                    <span className="text-6xl font-bold tracking-wider text-foreground font-young-serif uppercase">
                        404
                    </span>
                </div>

                <div className="flex flex-col gap-2">
                    <h1 className="font-young-serif text-xl font-bold sm:text-3xl">
                        Ops! Não há nada aqui
                    </h1>
                    <p className="text-sm text-muted-foreground mt-2">
                        O endereço que você tentou acessar não existe. Que tal voltarmos para o início?
                    </p>
                </div>

                <Button
                    size="lg"
                    nativeButton={false}
                    className="w-full sm:w-auto"
                    render={<Link href="/" />}
                >
                    <HugeiconsIcon icon={Home01Icon} strokeWidth={2} className="size-4" />
                    Voltar ao início
                </Button>
            </div>
        </main>
    );
}
