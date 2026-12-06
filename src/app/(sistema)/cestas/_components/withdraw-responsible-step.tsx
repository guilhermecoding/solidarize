"use client";

import { useState } from "react";
import {
    Search01Icon,
    StarAward02Icon,
    Tick02Icon,
    UserIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";

import SeparatorSection from "@/components/separator-section";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn, normalizeSearchKey } from "@/lib/utils";
import type { WithdrawalResponsibleOption } from "@/services/user/user.type";

type WithdrawResponsibleStepProps = {
    admins: WithdrawalResponsibleOption[];
    assistants: WithdrawalResponsibleOption[];
    currentUserId: string;
    selectedUserId: string | null;
    disabled?: boolean;
    onSelect: (userId: string | null) => void;
};

/**
 * Etapa 3 da retirada de cestas: seleção única do assistente vinculado ou administrador responsável.
 */
export function WithdrawResponsibleStep({
    admins,
    assistants,
    currentUserId,
    selectedUserId,
    disabled = false,
    onSelect,
}: WithdrawResponsibleStepProps) {
    const [search, setSearch] = useState("");

    const assistantIdSet = new Set(assistants.map((item) => item.id));
    const isCurrentUserAssistant = assistantIdSet.has(currentUserId);

    const sortedAssistants = sortUsers(assistants, currentUserId, isCurrentUserAssistant);
    const sortedOtherAdmins = sortUsers(
        admins.filter((admin) => !assistantIdSet.has(admin.id)),
        currentUserId,
        !isCurrentUserAssistant,
    );

    const normalizedSearch = normalizeSearchKey(search);
    const matchesSearch = (item: WithdrawalResponsibleOption) => {
        if (!normalizedSearch) {
            return true;
        }

        return (
            normalizeSearchKey(item.name).includes(normalizedSearch)
            || normalizeSearchKey(item.sector).includes(normalizedSearch)
        );
    };

    const filteredAssistants = sortedAssistants.filter(matchesSearch);
    const filteredOtherAdmins = sortedOtherAdmins.filter(matchesSearch);
    const totalOptions = sortedAssistants.length + sortedOtherAdmins.length;
    const hasResults = filteredAssistants.length > 0 || filteredOtherAdmins.length > 0;

    return (
        <div className="flex flex-col gap-4">
            {totalOptions > 1 ? (
                <Input
                    value={search}
                    onValueChange={setSearch}
                    placeholder="Buscar por nome ou setor"
                    aria-label="Buscar responsável por nome ou setor"
                    maxLength={120}
                    disabled={disabled}
                    startIcon={<HugeiconsIcon icon={Search01Icon} strokeWidth={2} />}
                />
            ) : null}

            <div
                role="radiogroup"
                aria-label="Selecione em nome de quem a retirada será realizada"
                className="flex flex-col gap-4 p-2"
            >
                {!hasResults ? (
                    <div className="rounded-2xl border border-dashed bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
                        Nenhum responsável encontrado para a busca informada.
                    </div>
                ) : (
                    <>
                        {filteredAssistants.length > 0 ? (
                            <div className="flex flex-col gap-3">
                                <SeparatorSection title="Assistentes" />
                                {filteredAssistants.map((item) => (
                                    <ResponsibleCard
                                        key={item.id}
                                        item={item}
                                        group="assistant"
                                        isCurrentUser={item.id === currentUserId}
                                        isSelected={selectedUserId === item.id}
                                        disabled={disabled}
                                        onToggle={() =>
                                            onSelect(selectedUserId === item.id ? null : item.id)
                                        }
                                    />
                                ))}
                            </div>
                        ) : null}

                        {filteredOtherAdmins.length > 0 ? (
                            <div className="flex flex-col gap-3">
                                <SeparatorSection
                                    title={
                                        assistants.length > 0
                                            ? "Demais administradores"
                                            : "Administradores"
                                    }
                                />
                                {filteredOtherAdmins.map((item) => (
                                    <ResponsibleCard
                                        key={item.id}
                                        item={item}
                                        group="admin"
                                        isCurrentUser={item.id === currentUserId}
                                        isSelected={selectedUserId === item.id}
                                        disabled={disabled}
                                        onToggle={() =>
                                            onSelect(selectedUserId === item.id ? null : item.id)
                                        }
                                    />
                                ))}
                            </div>
                        ) : null}
                    </>
                )}
            </div>
        </div>
    );
}

function ResponsibleCard({
    item,
    group,
    isCurrentUser,
    isSelected,
    disabled,
    onToggle,
}: {
    item: WithdrawalResponsibleOption;
    group: "assistant" | "admin";
    isCurrentUser: boolean;
    isSelected: boolean;
    disabled: boolean;
    onToggle: () => void;
}) {
    const contextLabel = isCurrentUser
        ? "Retirada em seu próprio nome"
        : group === "assistant"
            ? "Assistente do beneficiário"
            : "Administrador do sistema";

    return (
        <button
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={onToggle}
            className={cn(
                "relative flex w-full flex-col gap-2 rounded-2xl border bg-card p-4 text-left text-card-foreground transition-all outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:flex-row sm:items-center sm:justify-between",
                disabled
                    ? "cursor-not-allowed opacity-50"
                    : "cursor-pointer hover:border-foreground/25",
                isSelected &&
                    "border-emerald-500/70 bg-emerald-500/5 ring-1 ring-emerald-500/20 dark:bg-emerald-500/10",
            )}
        >
            {isSelected ? (
                <span
                    aria-hidden="true"
                    className="absolute -top-2 -left-2 z-10 flex size-6 items-center justify-center rounded-full bg-emerald-600 text-white shadow-sm ring-2 ring-background"
                >
                    <HugeiconsIcon
                        icon={Tick02Icon}
                        strokeWidth={2.5}
                        className="size-3.5"
                    />
                </span>
            ) : null}

            <div className="flex min-w-0 flex-1 items-center gap-3">
                <span
                    className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        isSelected
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-muted text-muted-foreground",
                    )}
                >
                    <HugeiconsIcon
                        icon={group === "assistant" ? UserIcon : StarAward02Icon}
                        strokeWidth={2}
                        className="size-5"
                    />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold sm:text-base">
                            {item.name}
                        </p>
                        {isCurrentUser ? <Badge variant="outline">Você</Badge> : null}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                        {item.sector ? (
                            <>
                                <span className="truncate">{item.sector}</span>
                                <span aria-hidden="true">•</span>
                            </>
                        ) : null}
                        <span>{contextLabel}</span>
                    </div>
                </div>
            </div>

            {group === "assistant" ? (
                <Badge variant="secondary" className="self-start sm:self-center">
                    {item.role === "admin" ? "Assistente · Admin" : "Assistente"}
                </Badge>
            ) : (
                <Badge variant="default" className="self-start sm:self-center">
                    Administrador
                </Badge>
            )}
        </button>
    );
}

function sortUsers(
    items: WithdrawalResponsibleOption[],
    currentUserId: string,
    prioritizeCurrentUser: boolean,
): WithdrawalResponsibleOption[] {
    return [...items].sort((a, b) => {
        if (prioritizeCurrentUser) {
            if (a.id === currentUserId && b.id !== currentUserId) {
                return -1;
            }
            if (b.id === currentUserId && a.id !== currentUserId) {
                return 1;
            }
        }

        return a.name.localeCompare(b.name, "pt-BR", { sensitivity: "base" });
    });
}
