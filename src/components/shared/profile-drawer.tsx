"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useStore } from "@tanstack/react-form";
import { useAction } from "next-safe-action/hooks";
import {
    BirthdayCakeIcon,
    Briefcase01Icon,
    Call02Icon,
    Edit03Icon,
    IdCardIcon,
    Location01Icon,
    Mail02Icon,
    SquareLock01Icon,
    UserCircleIcon,
    VenusAndMarsIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

import {
    changeMyPasswordAction,
    getMyProfileAction,
    searchProfilePlacesAction,
    searchProfileSectorsAction,
    updateMyProfileAction,
} from "@/app/(sistema)/_actions/profile.action";
import {
    profileFormSchema,
    type ProfileFormValues,
} from "@/app/(sistema)/_actions/profile.schema";
import { MemberPasswordDialog } from "@/app/(sistema)/membros/_components/member-password-dialog";
import SeparatorSection from "@/components/separator-section";
import { AdminPasswordDialog } from "@/components/shared/admin-password-dialog";
import { AutocompleteField } from "@/components/shared/autocomplete-field";
import { ResultDialog } from "@/components/shared/result-dialog";
import { Button } from "@/components/ui/button";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import {
    Drawer,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
} from "@/components/ui/drawer";
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useIsMobile } from "@/hooks/use-mobile";
import { notify } from "@/lib/notify";
import { formatContact } from "@/lib/validate-contact";
import { formatCpf } from "@/lib/validate-cpf";
import { formatDateOfBirthInput } from "@/lib/validate-date-of-birth";
import { brazilianStates } from "@/services/beneficiary/beneficiary.type";
import {
    userGenderLabels,
    userGenders,
    type UserGender,
    type UserProfile,
} from "@/services/user/user.type";

type ProfilePayload = {
    profile: UserProfile;
    initialNeighborhoods: string[];
    initialCities: string[];
    initialSectors: string[];
};

type ProfileDrawerProps = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    initialProfile?: UserProfile | null;
    initialNeighborhoods?: string[];
    initialCities?: string[];
    initialSectors?: string[];
};

const EMPTY_VALUE = "Não informado";

function extractValidationMessage(validationErrors: unknown): string | null {
    if (!validationErrors || typeof validationErrors !== "object") {
        return null;
    }

    if (Array.isArray(validationErrors)) {
        for (const item of validationErrors) {
            if (typeof item === "string" && item.trim().length > 0) {
                return item;
            }
            const nested = extractValidationMessage(item);
            if (nested) {
                return nested;
            }
        }
        return null;
    }

    const record = validationErrors as Record<string, unknown>;
    if (Array.isArray(record._errors)) {
        const firstError = record._errors.find(
            (item): item is string => typeof item === "string" && item.trim().length > 0,
        );
        if (firstError) {
            return firstError;
        }
    }

    for (const [key, value] of Object.entries(record)) {
        if (key === "_errors") {
            continue;
        }
        const nested = extractValidationMessage(value);
        if (nested) {
            return nested;
        }
    }

    return null;
}

const takenFieldMessages = {
    "Este CPF já está em uso.": {
        field: "cpf",
        message: "Alguém já possui este CPF!",
    },
    "Este e-mail já está em uso.": {
        field: "email",
        message: "Alguém já possui este email!",
    },
} as const;

/**
 * Dialog/Drawer responsivo de visualização e edição do próprio perfil,
 * disponível para membros e administradores com fluxo próprio de troca de senha.
 */
export function ProfileDrawer({
    open,
    onOpenChange,
    initialProfile = null,
    initialNeighborhoods,
    initialCities,
    initialSectors,
}: ProfileDrawerProps) {
    const router = useRouter();
    const isMobile = useIsMobile();
    const [prevOpen, setPrevOpen] = useState(open);
    const [mode, setMode] = useState<"view" | "edit">("view");
    const [editSession, setEditSession] = useState(0);
    const [loadedPayload, setLoadedPayload] = useState<ProfilePayload | null>(null);
    const [savedProfile, setSavedProfile] = useState<UserProfile | null>(null);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [memberPasswordOpen, setMemberPasswordOpen] = useState(false);
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [nextPassword, setNextPassword] = useState("");
    const [successResult, setSuccessResult] = useState<{ title: string; subtitle: string } | null>(null);

    if (open !== prevOpen) {
        setPrevOpen(open);

        if (open) {
            setMode("view");
            setLoadedPayload(null);
            setSavedProfile(null);
            setLoadError(null);
            setMemberPasswordOpen(false);
            setPasswordOpen(false);
            setNextPassword("");
        }
    }

    const { execute: fetchProfile } = useAction(getMyProfileAction, {
        onSuccess: ({ data }) => {
            if (!data.ok) {
                setLoadError(data.message);
                return;
            }

            setLoadError(null);
            setLoadedPayload(data.data);
        },
        onError: ({ error }) => {
            setLoadError(error.serverError ?? "Não foi possível carregar o perfil.");
        },
    });

    const { executeAsync: changePassword } = useAction(changeMyPasswordAction);

    useEffect(() => {
        if (!open || initialProfile) {
            return;
        }

        fetchProfile();
    }, [open, initialProfile, fetchProfile]);

    const profile = savedProfile ?? loadedPayload?.profile ?? initialProfile ?? null;
    const neighborhoods = loadedPayload?.initialNeighborhoods ?? initialNeighborhoods ?? [];
    const cities = loadedPayload?.initialCities ?? initialCities ?? [];
    const sectors = loadedPayload?.initialSectors ?? initialSectors ?? [];

    const isEditing = mode === "edit" && profile !== null;
    const title = isEditing ? "Editar Perfil" : "Meu Perfil";
    const description = isEditing
        ? "Atualize suas informações pessoais, endereço e setor."
        : "Esta são suas informações de perfil";

    function handleOpenChange(nextOpen: boolean) {
        if (!nextOpen) {
            setMemberPasswordOpen(false);
            setPasswordOpen(false);
            setNextPassword("");
        }

        onOpenChange(nextOpen);
    }

    function handleStartEdit() {
        setEditSession((current) => current + 1);
        setMode("edit");
    }

    function handleProfileSaved(updated: UserProfile, message: string) {
        setSavedProfile(updated);
        setMode("view");
        setSuccessResult({
            title: "Perfil atualizado",
            subtitle: message,
        });
        router.refresh();
    }

    function handlePasswordChanged() {
        setMemberPasswordOpen(false);
        setPasswordOpen(false);
        setNextPassword("");
        onOpenChange(false);
        setSuccessResult({
            title: "Deu certo!",
            subtitle: "Senha alterada com sucesso.",
        });
    }

    const surface = isMobile ? "drawer" : "dialog";

    const content = !profile ? (
        loadError ? (
            <div className={surface === "dialog" ? "px-6 py-8" : "px-4 py-8"}>
                <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed bg-muted/20 px-6 py-10 text-center">
                    <p className="text-sm font-medium text-foreground">{loadError}</p>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => {
                            setLoadError(null);
                            fetchProfile();
                        }}
                    >
                        Tentar novamente
                    </Button>
                </div>
            </div>
        ) : (
            <ProfileSkeleton surface={surface} />
        )
    ) : isEditing ? (
        <ProfileEditForm
            key={`${profile.id}-${editSession}`}
            profile={profile}
            initialNeighborhoods={neighborhoods}
            initialCities={cities}
            initialSectors={sectors}
            surface={surface}
            onCancel={() => setMode("view")}
            onRequestPasswordChange={() => setMemberPasswordOpen(true)}
            onSaved={handleProfileSaved}
        />
    ) : (
        <ProfileReadOnlyView
            profile={profile}
            surface={surface}
            onRequestEdit={handleStartEdit}
            onRequestPasswordChange={() => setMemberPasswordOpen(true)}
        />
    );

    const passwordDialogs = (
        <>
            <MemberPasswordDialog
                open={memberPasswordOpen}
                onOpenChange={setMemberPasswordOpen}
                onSubmit={(newPassword) => {
                    setNextPassword(newPassword);
                    setMemberPasswordOpen(false);
                    setPasswordOpen(true);
                }}
            />
            <AdminPasswordDialog
                open={passwordOpen}
                onOpenChange={setPasswordOpen}
                title="Confirmar senha atual"
                prompt="Digite a sua senha atual para confirmar a alteração."
                onConfirm={async (password) => {
                    const result = await changePassword({
                        password,
                        newPassword: nextPassword,
                    });

                    if (result.serverError) {
                        return { ok: false, message: result.serverError };
                    }

                    if (result.validationErrors) {
                        return { ok: false, message: "A senha deve ter pelo menos 8 caracteres." };
                    }

                    if (!result.data?.ok) {
                        return {
                            ok: false,
                            message: result.data?.message ?? "Não foi possível alterar a senha.",
                        };
                    }

                    return { ok: true };
                }}
                onSuccess={handlePasswordChanged}
            />
            <ResultDialog
                status="success"
                open={successResult !== null}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        setSuccessResult(null);
                    }
                }}
                title={successResult?.title ?? ""}
                subtitle={successResult?.subtitle ?? ""}
            />
        </>
    );

    if (isMobile) {
        return (
            <>
                <Drawer
                    open={open}
                    onOpenChange={handleOpenChange}
                    swipeDirection="down"
                    snapPoints={[1]}
                    showSwipeHandle
                >
                    <DrawerContent
                        className="rounded-none"
                        style={{
                            "--drawer-content-height": "100dvh",
                            "--drawer-content-max-height": "100dvh",
                            "--drawer-inset": "0px",
                        } as React.CSSProperties}
                    >
                        <DrawerHeader>
                            <DrawerTitle className="text-xl font-bold">{title}</DrawerTitle>
                            <DrawerDescription>{description}</DrawerDescription>
                        </DrawerHeader>
                        {content}
                        {!profile ? (
                            <DrawerFooter>
                                <DrawerClose render={<Button type="button" variant="outline" />}>
                                    Fechar
                                </DrawerClose>
                            </DrawerFooter>
                        ) : null}
                    </DrawerContent>
                </Drawer>
                {passwordDialogs}
            </>
        );
    }

    return (
        <>
            <Dialog open={open} onOpenChange={handleOpenChange}>
                <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(64rem,calc(100%-2rem))]">
                    <DialogHeader className="shrink-0 px-6 pt-6 pr-14">
                        <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>
                    {content}
                    {!profile ? (
                        <DialogFooter className="shrink-0 border-t px-6 py-4 sm:justify-end">
                            <DialogClose render={<Button type="button" variant="outline" />}>
                                Fechar
                            </DialogClose>
                        </DialogFooter>
                    ) : null}
                </DialogContent>
            </Dialog>
            {passwordDialogs}
        </>
    );
}

function ProfileReadOnlyView({
    profile,
    surface,
    onRequestEdit,
    onRequestPasswordChange,
}: {
    profile: UserProfile;
    surface: "drawer" | "dialog";
    onRequestEdit: () => void;
    onRequestPasswordChange: () => void;
}) {
    const bodyClassName =
        surface === "dialog"
            ? "min-h-0 flex-1 overflow-y-auto px-6 py-4"
            : "min-h-0 flex-1 overflow-y-auto px-4 py-4";

    return (
        <>
            <div className={bodyClassName}>
                <div className="flex flex-col gap-7">
                    <ProfileInfoItem label="Nome Completo" value={profile.name} icon={UserCircleIcon} />
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <ProfileInfoItem label="CPF" value={profile.cpf} icon={IdCardIcon} />
                        <ProfileInfoItem label="E-mail" value={profile.email} icon={Mail02Icon} />
                    </div>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                        <ProfileInfoItem label="Contato" value={profile.contact} icon={Call02Icon} />
                        <ProfileInfoItem label="Data de Nascimento" value={profile.dateOfBirth} icon={BirthdayCakeIcon} />
                        <ProfileInfoItem
                            label="Gênero"
                            value={userGenderLabels[profile.gender]}
                            icon={VenusAndMarsIcon}
                        />
                    </div>

                    <SeparatorSection title="Endereço" />
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <ProfileInfoItem label="Rua" value={profile.street} icon={Location01Icon} />
                        <ProfileInfoItem label="Número" value={profile.number} />
                        <ProfileInfoItem label="Complemento" value={profile.complement} />
                        <ProfileInfoItem label="Bairro" value={profile.neighborhood} />
                        <ProfileInfoItem label="Cidade" value={profile.city} />
                        <ProfileInfoItem label="UF" value={profile.state} />
                    </div>

                    <SeparatorSection title="Atribuição" />
                    <ProfileInfoItem label="Setor" value={profile.sector} icon={Briefcase01Icon} />

                    <SeparatorSection title="Segurança" />
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                            type="button"
                            variant="outline"
                            className="font-bold"
                            onClick={onRequestPasswordChange}
                        >
                            <HugeiconsIcon icon={SquareLock01Icon} strokeWidth={2.5} className="size-5" />
                            Alterar Senha
                        </Button>
                    </div>
                </div>
            </div>
            {surface === "dialog" ? (
                <DialogFooter className="shrink-0 border-t px-6 py-4 sm:justify-end">
                    <DialogClose render={<Button type="button" variant="outline" />}>
                        Fechar
                    </DialogClose>
                    <Button type="button" onClick={onRequestEdit}>
                        <HugeiconsIcon icon={Edit03Icon} strokeWidth={2} className="size-4" />
                        Editar
                    </Button>
                </DialogFooter>
            ) : (
                <DrawerFooter>
                    <Button type="button" onClick={onRequestEdit}>
                        <HugeiconsIcon icon={Edit03Icon} strokeWidth={2} className="size-4" />
                        Editar
                    </Button>
                    <DrawerClose render={<Button type="button" variant="outline" />}>
                        Fechar
                    </DrawerClose>
                </DrawerFooter>
            )}
        </>
    );
}

function ProfileInfoItem({
    label,
    value,
    icon,
}: {
    label: string;
    value: string;
    icon?: IconSvgElement;
}) {
    const trimmed = value.trim();

    return (
        <div className="flex flex-col gap-1 rounded-2xl border bg-muted/20 px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                {icon ? <HugeiconsIcon icon={icon} strokeWidth={2} className="size-3.5 shrink-0" /> : null}
                <span>{label}</span>
            </div>
            <p className="text-sm font-semibold wrap-break-word text-foreground sm:text-base">
                {trimmed || EMPTY_VALUE}
            </p>
        </div>
    );
}

function ProfileEditForm({
    profile,
    initialNeighborhoods,
    initialCities,
    initialSectors,
    surface,
    onCancel,
    onRequestPasswordChange,
    onSaved,
}: {
    profile: UserProfile;
    initialNeighborhoods: string[];
    initialCities: string[];
    initialSectors: string[];
    surface: "drawer" | "dialog";
    onCancel: () => void;
    onRequestPasswordChange: () => void;
    onSaved: (profile: UserProfile, message: string) => void;
}) {
    const formId = useId();
    const formRef = useRef<HTMLFormElement>(null);
    const [takenField, setTakenField] = useState<"cpf" | "email" | null>(null);
    const [saveError, setSaveError] = useState<string | null>(null);

    const scrollToField = useCallback((fieldName: string) => {
        window.requestAnimationFrame(() => {
            const formElement = formRef.current;
            if (!formElement || !fieldName) {
                return;
            }

            const escapedFieldName =
                typeof CSS !== "undefined" ? CSS.escape(fieldName) : fieldName;
            const target = formElement.querySelector<HTMLElement>(
                `[id="${escapedFieldName}"], [name="${escapedFieldName}"]`,
            );

            if (!target) {
                return;
            }

            target.scrollIntoView({ behavior: "smooth", block: "center" });
            target.focus({ preventScroll: true });
        });
    }, []);

    const handleSearchNeighborhood = useCallback(async (query: string) => {
        const result = await searchProfilePlacesAction({ field: "neighborhood", query });
        return result?.data ?? [];
    }, []);

    const handleSearchCity = useCallback(async (query: string) => {
        const result = await searchProfilePlacesAction({ field: "city", query });
        return result?.data ?? [];
    }, []);

    const handleSearchSectors = useCallback(async (query: string) => {
        const result = await searchProfileSectorsAction({ query });
        return result?.data ?? [];
    }, []);

    function showActionError(message: string) {
        const taken = takenFieldMessages[message as keyof typeof takenFieldMessages];

        if (!taken) {
            setTakenField(null);
            setSaveError(message);
            return;
        }

        setTakenField(taken.field);
        notify("error", taken.message);
        scrollToField(taken.field);
    }

    const { execute: saveProfile, isPending } = useAction(updateMyProfileAction, {
        onSuccess: ({ data }) => {
            if (!data.ok) {
                showActionError(data.message);
                return;
            }

            onSaved(data.data, data.message ?? "Perfil atualizado com sucesso.");
        },
        onError: ({ error }) => {
            const validationMessage = extractValidationMessage(error.validationErrors);
            setSaveError(
                validationMessage ?? error.serverError ?? "Não foi possível atualizar o perfil.",
            );
        },
    });

    const form = useForm({
        defaultValues: toProfileFormValues(profile),
        validators: {
            onSubmit: profileFormSchema,
        },
        onSubmit: ({ value }) => {
            saveProfile(value);
        },
    });
    const submissionAttempts = useStore(form.store, (state) => state.submissionAttempts);

    return (
        <>
            <form
                ref={formRef}
                id={formId}
                className={
                    surface === "dialog"
                        ? "min-h-0 flex-1 overflow-y-auto px-6 py-4"
                        : "min-h-0 flex-1 overflow-y-auto px-4 py-4"
                }
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    const parsed = profileFormSchema.safeParse(form.state.values);

                    if (!parsed.success) {
                        const firstIssue = parsed.error.issues[0];
                        const firstFieldName = firstIssue?.path[0];

                        notify(
                            "error",
                            firstIssue?.message ?? "Verifique os campos obrigatórios antes de salvar.",
                        );

                        if (typeof firstFieldName === "string") {
                            scrollToField(firstFieldName);
                        }
                    }

                    void form.handleSubmit();
                }}
            >
                <FieldGroup>
                    <form.Field name="name">
                        {(field) => (
                            <ProfileTextField
                                field={field}
                                label="Nome Completo"
                                autoComplete="name"
                                placeholder="Ex: João da Silva"
                                attempts={submissionAttempts}
                                icon={UserCircleIcon}
                            />
                        )}
                    </form.Field>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <form.Field name="cpf">
                            {(field) => (
                                <ProfileTextField
                                    field={field}
                                    label="CPF"
                                    inputMode="numeric"
                                    autoComplete="off"
                                    placeholder="000.000.000-00"
                                    attempts={submissionAttempts}
                                    format={formatCpf}
                                    icon={IdCardIcon}
                                    serverError={takenField === "cpf" ? takenFieldMessages["Este CPF já está em uso."].message : undefined}
                                    onEdit={() => {
                                        setTakenField((current) => current === "cpf" ? null : current);
                                    }}
                                />
                            )}
                        </form.Field>
                        <form.Field name="email">
                            {(field) => (
                                <ProfileTextField
                                    field={field}
                                    label="E-mail"
                                    type="email"
                                    inputMode="email"
                                    autoComplete="email"
                                    placeholder="exemplo@email.com"
                                    attempts={submissionAttempts}
                                    icon={Mail02Icon}
                                    serverError={takenField === "email" ? takenFieldMessages["Este e-mail já está em uso."].message : undefined}
                                    onEdit={() => {
                                        setTakenField((current) => current === "email" ? null : current);
                                    }}
                                />
                            )}
                        </form.Field>
                    </div>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                        <form.Field name="contact">
                            {(field) => (
                                <ProfileTextField
                                    field={field}
                                    label="Contato"
                                    inputMode="tel"
                                    autoComplete="tel"
                                    placeholder="(00) 00000-0000"
                                    attempts={submissionAttempts}
                                    format={formatContact}
                                    icon={Call02Icon}
                                />
                            )}
                        </form.Field>
                        <form.Field name="dateOfBirth">
                            {(field) => (
                                <ProfileTextField
                                    field={field}
                                    label="Data de Nascimento"
                                    inputMode="numeric"
                                    autoComplete="bday"
                                    placeholder="DD/MM/AAAA"
                                    attempts={submissionAttempts}
                                    format={formatDateOfBirthInput}
                                    icon={BirthdayCakeIcon}
                                />
                            )}
                        </form.Field>
                        <form.Field name="gender">
                            {(field) => (
                                <ProfileChoiceField
                                    field={field}
                                    label="Gênero"
                                    attempts={submissionAttempts}
                                    options={userGenders.map((gender) => ({
                                        value: gender,
                                        label: userGenderLabels[gender],
                                    }))}
                                    onChange={(value) => {
                                        if (isUserGender(value)) {
                                            field.handleChange(value);
                                        }
                                    }}
                                    icon={VenusAndMarsIcon}
                                />
                            )}
                        </form.Field>
                    </div>

                    <SeparatorSection title="Endereço" />
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                        <form.Field name="street">
                            {(field) => (
                                <ProfileTextField
                                    field={field}
                                    label="Rua"
                                    placeholder="Ex: Rua das Flores"
                                    autoComplete="street-address"
                                    attempts={submissionAttempts}
                                    icon={Location01Icon}
                                />
                            )}
                        </form.Field>
                        <form.Field name="number">
                            {(field) => (
                                <ProfileTextField
                                    field={field}
                                    label="Número"
                                    placeholder="Ex: 123 ou 123A"
                                    maxLength={20}
                                    attempts={submissionAttempts}
                                />
                            )}
                        </form.Field>
                        <form.Field name="complement">
                            {(field) => (
                                <ProfileTextField
                                    field={field}
                                    label="Complemento"
                                    placeholder="Ex: Casa, Apto 101"
                                    maxLength={120}
                                    attempts={submissionAttempts}
                                />
                            )}
                        </form.Field>
                        <form.Field name="neighborhood">
                            {(field) => (
                                <AutocompleteField
                                    field={field}
                                    label="Bairro"
                                    placeholder="Ex: Centro"
                                    maxLength={100}
                                    attempts={submissionAttempts}
                                    initialSuggestions={initialNeighborhoods}
                                    helperText="Pré-busca disponível"
                                    onSearch={handleSearchNeighborhood}
                                    required
                                />
                            )}
                        </form.Field>
                        <form.Field name="city">
                            {(field) => (
                                <AutocompleteField
                                    field={field}
                                    label="Cidade"
                                    placeholder="Ex: Uberlândia"
                                    maxLength={100}
                                    attempts={submissionAttempts}
                                    initialSuggestions={initialCities}
                                    helperText="Pré-busca disponível"
                                    onSearch={handleSearchCity}
                                    required
                                />
                            )}
                        </form.Field>
                        <form.Field name="state">
                            {(field) => (
                                <ProfileChoiceField
                                    field={field}
                                    label="UF"
                                    attempts={submissionAttempts}
                                    placeholder="Selecione"
                                    options={brazilianStates.map((uf) => ({
                                        value: uf,
                                        label: uf,
                                    }))}
                                    onChange={(value) => field.handleChange(value ?? "")}
                                />
                            )}
                        </form.Field>
                    </div>

                    <SeparatorSection title="Atribuição" />
                    <form.Field name="sector">
                        {(field) => (
                            <AutocompleteField
                                field={field}
                                label="Setor"
                                placeholder="Ex: Logística"
                                maxLength={100}
                                attempts={submissionAttempts}
                                initialSuggestions={initialSectors}
                                helperText="Pré-busca disponível"
                                onSearch={handleSearchSectors}
                                icon={Briefcase01Icon}
                                required
                            />
                        )}
                    </form.Field>

                    <SeparatorSection title="Segurança" />
                    <div className="flex flex-col gap-2 sm:flex-row">
                        <Button
                            type="button"
                            variant="outline"
                            className="font-bold"
                            disabled={isPending}
                            onClick={onRequestPasswordChange}
                        >
                            <HugeiconsIcon icon={SquareLock01Icon} strokeWidth={2.5} className="size-5" />
                            Alterar Senha
                        </Button>
                    </div>
                </FieldGroup>
            </form>
            {surface === "dialog" ? (
                <DialogFooter className="shrink-0 border-t px-6 py-4 sm:justify-end">
                    <Button type="button" variant="outline" disabled={isPending} onClick={onCancel}>
                        Cancelar
                    </Button>
                    <Button
                        type="submit"
                        form={formId}
                        loading={isPending}
                        loadingText="Salvando"
                    >
                        Salvar
                    </Button>
                </DialogFooter>
            ) : (
                <DrawerFooter>
                    <Button
                        type="submit"
                        form={formId}
                        loading={isPending}
                        loadingText="Salvando"
                    >
                        Salvar
                    </Button>
                    <Button type="button" variant="outline" disabled={isPending} onClick={onCancel}>
                        Cancelar
                    </Button>
                </DrawerFooter>
            )}
            <ResultDialog
                status="warning"
                open={saveError !== null}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        setSaveError(null);
                    }
                }}
                title="Não foi possível salvar"
                subtitle={saveError ?? ""}
            />
        </>
    );
}

function ProfileSkeleton({ surface }: { surface: "drawer" | "dialog" }) {
    return (
        <div className={surface === "dialog" ? "min-h-0 flex-1 overflow-y-auto px-6 py-4" : "min-h-0 flex-1 overflow-y-auto px-4 py-4"}>
            <div className="flex flex-col gap-6">
                <Skeleton className="h-16 w-full rounded-2xl" />
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                </div>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                    <Skeleton className="h-16 w-full rounded-2xl" />
                    <Skeleton className="h-16 w-full rounded-2xl" />
                </div>
            </div>
        </div>
    );
}

type ProfileFieldState = {
    name: string;
    state: {
        value: string;
        meta: {
            isTouched: boolean;
            errors: ReadonlyArray<unknown>;
        };
    };
    handleBlur: () => void;
};

type ProfileFieldApi<TValue extends string> = ProfileFieldState & {
    state: ProfileFieldState["state"] & {
        value: TValue;
    };
    handleChange: (value: TValue) => void;
};

function ProfileTextField({
    field,
    label,
    attempts,
    format,
    icon,
    serverError,
    onEdit,
    ...inputProps
}: {
    field: ProfileFieldApi<string>;
    label: string;
    attempts: number;
    format?: (value: string) => string;
    icon?: IconSvgElement;
    serverError?: string;
    onEdit?: () => void;
} & Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "onBlur" | "id" | "name">) {
    const errors = [
        ...visibleErrors(field, attempts),
        ...(serverError ? [{ message: serverError }] : []),
    ];
    const invalid = errors.length > 0;

    return (
        <Field data-invalid={invalid || undefined}>
            <div className="flex items-center gap-2">
                {icon ? <HugeiconsIcon icon={icon} strokeWidth={2} className="pointer-events-none size-4" /> : null}
                <FieldLabel htmlFor={field.name} required>{label}</FieldLabel>
            </div>
            <Input
                id={field.name}
                name={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => {
                    const nextValue = format ? format(event.target.value) : event.target.value;
                    field.handleChange(nextValue);
                    onEdit?.();
                }}
                aria-invalid={invalid || undefined}
                {...inputProps}
            />
            <FieldError errors={errors} />
        </Field>
    );
}

function ProfileChoiceField({
    field,
    label,
    attempts,
    options,
    onChange,
    placeholder,
    icon,
}: {
    field: ProfileFieldState;
    label: string;
    attempts: number;
    options: Array<{ value: string; label: string }>;
    onChange: (value: string | null) => void;
    placeholder?: string;
    icon?: IconSvgElement;
}) {
    const errors = visibleErrors(field, attempts);
    const invalid = errors.length > 0;

    return (
        <Field data-invalid={invalid || undefined}>
            <div className="flex items-center gap-2">
                {icon ? <HugeiconsIcon icon={icon} strokeWidth={2} className="pointer-events-none size-4" /> : null}
                <FieldLabel htmlFor={field.name} required>{label}</FieldLabel>
            </div>
            <Select
                value={field.state.value === "" ? null : field.state.value}
                items={options}
                onValueChange={onChange}
            >
                <SelectTrigger
                    id={field.name}
                    className="text-base"
                    aria-invalid={invalid || undefined}
                    onBlur={field.handleBlur}
                >
                    <SelectValue placeholder={placeholder} />
                </SelectTrigger>
                <SelectContent>
                    {options.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                            {option.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            <FieldError errors={errors} />
        </Field>
    );
}

function visibleErrors(field: ProfileFieldState, attempts: number) {
    const visible = field.state.meta.isTouched || attempts > 0;

    if (!visible) {
        return [];
    }

    return field.state.meta.errors.flatMap((error) => {
        if (typeof error === "string" && error.length > 0) {
            return [{ message: error }];
        }

        if (
            error
            && typeof error === "object"
            && "message" in error
            && typeof error.message === "string"
            && error.message.length > 0
        ) {
            return [{ message: error.message }];
        }

        return [];
    });
}

function toProfileFormValues(profile: UserProfile): ProfileFormValues {
    return {
        name: profile.name,
        cpf: profile.cpf,
        email: profile.email,
        contact: profile.contact,
        street: profile.street,
        number: profile.number,
        complement: profile.complement,
        neighborhood: profile.neighborhood,
        city: profile.city,
        state: profile.state,
        sector: profile.sector,
        dateOfBirth: profile.dateOfBirth,
        gender: profile.gender,
    };
}

function isUserGender(value: string | null): value is UserGender {
    return userGenders.some((gender) => gender === value);
}
