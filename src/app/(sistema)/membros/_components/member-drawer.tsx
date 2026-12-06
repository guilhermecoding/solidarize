"use client";

import { useCallback, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useStore } from "@tanstack/react-form";
import { useAction } from "next-safe-action/hooks";
import {
    createMemberAction,
    deleteMemberAction,
    searchMemberSectorsAction,
    setMemberPasswordAction,
    updateMemberAction,
} from "@/app/(sistema)/membros/action";
import { MemberDangerZoneDialog } from "@/app/(sistema)/membros/_components/member-danger-zone-dialog";
import { MemberPasswordDialog } from "@/app/(sistema)/membros/_components/member-password-dialog";
import { AdminPasswordDialog } from "@/components/shared/admin-password-dialog";
import { AutocompleteField } from "@/components/shared/autocomplete-field";
import { PlaceAutocompleteField } from "@/components/shared/place-autocomplete-field";
import { ResultDialog } from "@/components/shared/result-dialog";
import { memberFormSchema, type MemberFormValues } from "@/app/(sistema)/membros/schema";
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
    FieldContent,
    FieldDescription,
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
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import { notify } from "@/lib/notify";
import { formatContact } from "@/lib/validate-contact";
import { formatCpf } from "@/lib/validate-cpf";
import { formatDateOfBirthInput } from "@/lib/validate-date-of-birth";
import { brazilianStates } from "@/services/beneficiary/beneficiary.type";
import {
    userAccessLabels,
    userGenderLabels,
    userGenders,
    userPermissionLabels,
    userPermissions,
    userRoleLabels,
    userRoles,
    type Member,
    type MemberCredentials,
    type UserAccess,
    type UserGender,
    type UserPermission,
    type UserRole,
} from "@/services/user/user.type";
import SeparatorSection from "@/components/separator-section";
import { HugeiconsIcon, IconSvgElement } from "@hugeicons/react";
import { BirthdayCakeIcon, Briefcase01Icon, Call02Icon, IdCardIcon, Key01Icon, Location01Icon, Mail02Icon, PowerIcon, SquareLock01Icon, StarAward02Icon, UserCircleIcon, UserRemove01Icon, VenusAndMarsIcon } from "@hugeicons/core-free-icons";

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

const emptyMemberFormValues: MemberFormValues = {
    name: "",
    cpf: "",
    email: "",
    contact: "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
    sector: "",
    dateOfBirth: "",
    gender: "unspecified",
    role: "member",
    access: "active",
    permission: "read",
};

type MemberDrawerProps = {
    open: boolean;
    member: Member | null;
    initialNeighborhoods: string[];
    initialCities: string[];
    initialSectors: string[];
    currentUserId: string;
    onOpenChange: (open: boolean) => void;
    onCreated: (credentials: MemberCredentials, message: string) => void;
    onUpdated: (message: string) => void;
};

export function MemberDrawer({
    open,
    member,
    initialNeighborhoods,
    initialCities,
    initialSectors,
    currentUserId,
    onOpenChange,
    onCreated,
    onUpdated,
}: MemberDrawerProps) {
    const router = useRouter();
    const isMobile = useIsMobile();
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [passwordOpen, setPasswordOpen] = useState(false);
    const [memberPasswordOpen, setMemberPasswordOpen] = useState(false);
    const [nextPassword, setNextPassword] = useState("");
    const [dangerAction, setDangerAction] = useState<"delete" | "set-password">("delete");
    const [successKind, setSuccessKind] = useState<"delete" | "set-password">("delete");
    const [successOpen, setSuccessOpen] = useState(false);
    const { executeAsync: deleteMember } = useAction(deleteMemberAction);
    const { executeAsync: changeMemberPassword } = useAction(setMemberPasswordAction);
    const canChangePassword = member !== null;
    const canDelete = canChangePassword && member.id !== currentUserId;
    const title = member ? "Editar Membro" : "Adicionar Membro";
    const description = member
        ? "Atualize os dados e o acesso deste membro."
        : "Preencha os dados para criar o acesso do membro.";

    function handleEditOpenChange(nextOpen: boolean) {
        if (!nextOpen) {
            setConfirmOpen(false);
            setPasswordOpen(false);
            setMemberPasswordOpen(false);
            setNextPassword("");
        }

        onOpenChange(nextOpen);
    }

    function handleDeleted() {
        setConfirmOpen(false);
        setPasswordOpen(false);
        setMemberPasswordOpen(false);
        setNextPassword("");
        onOpenChange(false);
        setSuccessKind("delete");
        setSuccessOpen(true);
        router.refresh();
    }

    function handlePasswordChanged() {
        setMemberPasswordOpen(false);
        setPasswordOpen(false);
        setNextPassword("");
        onOpenChange(false);
        setSuccessKind("set-password");
        setSuccessOpen(true);
    }

    const form = (
        <MemberForm
            key={member?.id ?? "new"}
            member={member}
            initialNeighborhoods={initialNeighborhoods}
            initialCities={initialCities}
            initialSectors={initialSectors}
            surface={isMobile ? "drawer" : "dialog"}
            canChangePassword={canChangePassword}
            canDelete={canDelete}
            onRequestDelete={() => setConfirmOpen(true)}
            onRequestPasswordChange={() => setMemberPasswordOpen(true)}
            onCreated={onCreated}
            onUpdated={onUpdated}
        />
    );
    const deleteDialogs = (
        <>
            <MemberDangerZoneDialog
                open={confirmOpen}
                onOpenChange={setConfirmOpen}
                onConfirm={() => {
                    setDangerAction("delete");
                    setConfirmOpen(false);
                    setPasswordOpen(true);
                }}
            />
            <MemberPasswordDialog
                open={memberPasswordOpen}
                onOpenChange={setMemberPasswordOpen}
                onSubmit={(newPassword) => {
                    setNextPassword(newPassword);
                    setDangerAction("set-password");
                    setPasswordOpen(true);
                }}
            />
            <AdminPasswordDialog
                open={passwordOpen}
                onOpenChange={setPasswordOpen}
                onConfirm={async (password) => {
                    if (!member) {
                        return { ok: false, message: "Membro inválido." };
                    }

                    const changingPassword = dangerAction === "set-password";
                    const result = changingPassword
                        ? await changeMemberPassword({
                            id: member.id,
                            password,
                            newPassword: nextPassword,
                        })
                        : await deleteMember({ id: member.id, password });

                    if (result.serverError) {
                        return { ok: false, message: result.serverError };
                    }

                    if (result.validationErrors) {
                        return { ok: false, message: "A senha deve ter pelo menos 8 caracteres." };
                    }

                    if (!result.data?.ok) {
                        return {
                            ok: false,
                            message: result.data?.message ?? (
                                changingPassword
                                    ? "Não foi possível alterar a senha."
                                    : "Não foi possível excluir o membro."
                            ),
                        };
                    }

                    return { ok: true };
                }}
                onSuccess={() => {
                    if (dangerAction === "set-password") {
                        handlePasswordChanged();
                        return;
                    }

                    handleDeleted();
                }}
            />
            <ResultDialog
                status="success"
                open={successOpen}
                onOpenChange={setSuccessOpen}
                title="Deu certo!"
                subtitle={successKind === "set-password" ? "Senha alterada com sucesso." : "Membro excluído com sucesso."}
            />
        </>
    );

    if (isMobile) {
        return (
            <>
                <Drawer
                    open={open}
                    onOpenChange={handleEditOpenChange}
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
                        {form}
                    </DrawerContent>
                </Drawer>
                {deleteDialogs}
            </>
        );
    }

    return (
        <>
            <Dialog open={open} onOpenChange={handleEditOpenChange}>
                <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(64rem,calc(100%-2rem))]">
                    <DialogHeader className="shrink-0 px-6 pt-6 pr-14">
                        <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
                        <DialogDescription>{description}</DialogDescription>
                    </DialogHeader>
                    {form}
                </DialogContent>
            </Dialog>
            {deleteDialogs}
        </>
    );
}

function MemberForm({
    member,
    initialNeighborhoods,
    initialCities,
    initialSectors,
    surface,
    canChangePassword,
    canDelete,
    onRequestDelete,
    onRequestPasswordChange,
    onCreated,
    onUpdated,
}: {
    member: Member | null;
    initialNeighborhoods: string[];
    initialCities: string[];
    initialSectors: string[];
    surface: "drawer" | "dialog";
    canChangePassword: boolean;
    canDelete: boolean;
    onRequestDelete: () => void;
    onRequestPasswordChange: () => void;
    onCreated: (credentials: MemberCredentials, message: string) => void;
    onUpdated: (message: string) => void;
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

    const handleSearchSectors = useCallback(async (query: string) => {
        const result = await searchMemberSectorsAction({ query });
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

    const { execute: createMember, isPending: isCreating } = useAction(createMemberAction, {
        onSuccess: ({ data }) => {
            if (!data.ok) {
                showActionError(data.message);
                return;
            }

            onCreated(data.data, data.message ?? "Membro adicionado com sucesso.");
        },
        onError: ({ error }) => {
            const validationMessage = extractValidationMessage(error.validationErrors);
            setSaveError(
                validationMessage ?? error.serverError ?? "Não foi possível adicionar o membro.",
            );
        },
    });
    const { execute: updateMember, isPending: isUpdating } = useAction(updateMemberAction, {
        onSuccess: ({ data }) => {
            if (!data.ok) {
                showActionError(data.message);
                return;
            }

            onUpdated(data.message ?? "Membro atualizado com sucesso.");
        },
        onError: ({ error }) => {
            const validationMessage = extractValidationMessage(error.validationErrors);
            setSaveError(
                validationMessage ?? error.serverError ?? "Não foi possível editar o membro.",
            );
        },
    });
    const isPending = isCreating || isUpdating;
    const form = useForm({
        defaultValues: member ? toFormValues(member) : emptyMemberFormValues,
        validators: {
            onSubmit: memberFormSchema,
        },
        onSubmit: ({ value }) => {
            if (member) {
                updateMember({ id: member.id, ...value });
                return;
            }

            createMember(value);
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
                    const parsed = memberFormSchema.safeParse(form.state.values);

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
                            <TextField
                                field={field}
                                label="Nome Completo"
                                autoComplete="name"
                                placeholder="Ex: João da Silva"
                                attempts={submissionAttempts}
                                icon={UserCircleIcon}
                            />
                        )}
                    </form.Field>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <form.Field name="cpf">
                            {(field) => (
                                <TextField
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
                                <TextField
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
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <form.Field name="contact">
                            {(field) => (
                                <TextField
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
                                <TextField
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
                                <ChoiceField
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
                                <TextField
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
                                <TextField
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
                                <TextField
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
                                <PlaceAutocompleteField
                                    field={field}
                                    placeField="neighborhood"
                                    label="Bairro"
                                    placeholder="Ex: Centro"
                                    maxLength={100}
                                    attempts={submissionAttempts}
                                    initialSuggestions={initialNeighborhoods}
                                    helperText="Pré-busca disponível"
                                    required
                                />
                            )}
                        </form.Field>
                        <form.Field name="city">
                            {(field) => (
                                <PlaceAutocompleteField
                                    field={field}
                                    placeField="city"
                                    label="Cidade"
                                    placeholder="Ex: Uberlândia"
                                    maxLength={100}
                                    attempts={submissionAttempts}
                                    initialSuggestions={initialCities}
                                    helperText="Pré-busca disponível"
                                    required
                                />
                            )}
                        </form.Field>
                        <form.Field name="state">
                            {(field) => (
                                <ChoiceField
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

                    <SeparatorSection title="Permissões" />

                    <div className="grid grid-cols-1 md:grid-cols-3 items-center gap-6">
                        <form.Field name="role">
                            {(field) => (
                                <ChoiceField
                                    field={field}
                                    label="Papel"
                                    attempts={submissionAttempts}
                                    options={userRoles.map((role) => ({
                                        value: role,
                                        label: userRoleLabels[role],
                                    }))}
                                    onChange={(value) => {
                                        if (isUserRole(value)) {
                                            field.handleChange(value);
                                        }
                                    }}
                                    icon={StarAward02Icon}
                                />
                            )}
                        </form.Field>

                        <form.Field name="permission">
                            {(field) => (
                                <ChoiceField
                                    field={field}
                                    label="Permissão"
                                    attempts={submissionAttempts}
                                    options={userPermissions.map((permission) => ({
                                        value: permission,
                                        label: userPermissionLabels[permission],
                                    }))}
                                    onChange={(value) => {
                                        if (isUserPermission(value)) {
                                            field.handleChange(value);
                                        }
                                    }}
                                    icon={Key01Icon}
                                />
                            )}
                        </form.Field>
                    </div>

                    <form.Field name="access">
                        {(field) => (
                            <AccessField field={field} attempts={submissionAttempts} />
                        )}
                    </form.Field>

                    {canChangePassword ? (
                        <>
                            <SeparatorSection title="Zona de Perigo" />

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
                                {canDelete ? (
                                    <Button
                                        type="button"
                                        variant="destructive"
                                        className="font-bold"
                                        disabled={isPending}
                                        onClick={onRequestDelete}
                                    >
                                        <HugeiconsIcon icon={UserRemove01Icon} strokeWidth={2.5} className="size-5" />
                                        Excluir Membro
                                    </Button>
                                ) : null}
                            </div>
                        </>
                    ) : null}

                </FieldGroup>
            </form>
            {surface === "dialog" ? (
                <DialogFooter className="shrink-0 border-t px-6 py-4 sm:justify-end">
                    <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
                        Cancelar
                    </DialogClose>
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
                    <DrawerClose render={<Button type="button" variant="outline" disabled={isPending} />}>
                        Cancelar
                    </DrawerClose>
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

function TextField({
    field,
    label,
    attempts,
    format,
    icon,
    serverError,
    onEdit,
    ...inputProps
}: {
    field: MemberFieldApi<string>;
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
                {icon && <HugeiconsIcon icon={icon} strokeWidth={2} className="pointer-events-none size-4" />}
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

function AccessField({
    field,
    attempts,
}: {
    field: MemberFieldApi<UserAccess>;
    attempts: number;
}) {
    const errors = visibleErrors(field, attempts);
    const invalid = errors.length > 0;

    return (
        <Field className="w-fit" data-invalid={invalid || undefined}>
            <div className="flex justify-between gap-4">
                <FieldContent>
                    <div className="flex items-center gap-2">
                        <HugeiconsIcon icon={PowerIcon} strokeWidth={2} className="pointer-events-none size-4" />
                        <FieldLabel htmlFor={field.name} required>Status do Usuário</FieldLabel>
                    </div>
                    <FieldDescription>{userAccessLabels[field.state.value]}</FieldDescription>
                </FieldContent>
                <Switch
                    id={field.name}
                    className="data-checked:bg-emerald-600"
                    checked={field.state.value === "active"}
                    onCheckedChange={(checked) => {
                        field.handleChange(checked ? "active" : "inactive");
                    }}
                    onBlur={field.handleBlur}
                    aria-invalid={invalid || undefined}
                />
            </div>
            <FieldError errors={errors} />
        </Field>
    );
}

function ChoiceField({
    field,
    label,
    attempts,
    options,
    onChange,
    placeholder,
    icon,
}: {
    field: ChoiceFieldApi;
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
                {icon && <HugeiconsIcon icon={icon} strokeWidth={2} className="pointer-events-none size-4" />}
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

type MemberFieldState = {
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

type MemberFieldApi<TValue extends string> = MemberFieldState & {
    state: MemberFieldState["state"] & {
        value: TValue;
    };
    handleChange: (value: TValue) => void;
};

type ChoiceFieldApi = MemberFieldState;

function visibleErrors(field: MemberFieldState, attempts: number) {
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

function toFormValues(member: Member): MemberFormValues {
    return {
        name: member.name,
        cpf: member.cpf,
        email: member.email,
        contact: member.contact,
        street: member.street,
        number: member.number,
        complement: member.complement,
        neighborhood: member.neighborhood,
        city: member.city,
        state: member.state,
        sector: member.sector,
        dateOfBirth: member.dateOfBirth,
        gender: member.gender,
        role: member.role,
        access: member.access,
        permission: member.permission,
    };
}

function isUserGender(value: string | null): value is UserGender {
    return userGenders.some((gender) => gender === value);
}

function isUserRole(value: string | null): value is UserRole {
    return userRoles.some((role) => role === value);
}

function isUserPermission(value: string | null): value is UserPermission {
    return userPermissions.some((permission) => permission === value);
}
