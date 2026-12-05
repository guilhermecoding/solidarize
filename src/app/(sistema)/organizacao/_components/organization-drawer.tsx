"use client";

import { useState } from "react";
import { useForm, useStore } from "@tanstack/react-form";
import { useAction } from "next-safe-action/hooks";
import {
    Building03Icon,
    Call02Icon,
    Location01Icon,
    Tag01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";

import { saveOrganizationAction } from "@/app/(sistema)/organizacao/action";
import {
    emptyOrganizationFormValues,
    organizationFormSchema,
    type OrganizationFormValues,
} from "@/app/(sistema)/organizacao/schema";
import SeparatorSection from "@/components/separator-section";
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
import { useIsMobile } from "@/hooks/use-mobile";
import { formatContact } from "@/lib/validate-contact";
import { brazilianStates } from "@/services/beneficiary/beneficiary.type";
import { getOrganizationTypeIcon } from "@/services/organization/organization.icons";
import {
    isOrganizationType,
    organizationTypeLabels,
    organizationTypes,
    type OrganizationRecord,
} from "@/services/organization/organization.type";

type OrganizationDrawerProps = {
    open: boolean;
    organization: OrganizationRecord | null;
    onOpenChange: (open: boolean) => void;
    onSaved: (message: string) => void;
};

const organizationTypeOptions = organizationTypes.map((type) => ({
    value: type,
    label: organizationTypeLabels[type],
}));

const stateOptions = [
    { value: "", label: "Não informada" },
    ...brazilianStates.map((uf) => ({ value: uf, label: uf })),
];

export function OrganizationDrawer({
    open,
    organization,
    onOpenChange,
    onSaved,
}: OrganizationDrawerProps) {
    const isMobile = useIsMobile();
    const title = organization ? "Editar Organização" : "Configurar Organização";
    const description = organization
        ? "Atualize os dados da organização responsável pela plataforma."
        : "Informe os dados da organização responsável pela plataforma.";
    const formKey = organization
        ? `${organization.id}-${organization.name}-${organization.type}-${organization.formattedAddress}-${organization.contact}-${open ? "open" : "closed"}`
        : `new-${open ? "open" : "closed"}`;

    const form = (
        <OrganizationForm
            key={formKey}
            organization={organization}
            surface={isMobile ? "drawer" : "dialog"}
            onSaved={onSaved}
        />
    );

    if (isMobile) {
        return (
            <Drawer
                open={open}
                onOpenChange={onOpenChange}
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
        );
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="flex max-h-[calc(100dvh-2rem)] w-full max-w-[calc(100%-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(46rem,calc(100%-2rem))]">
                <DialogHeader className="shrink-0 px-6 pt-6 pr-14">
                    <DialogTitle className="text-xl font-bold">{title}</DialogTitle>
                    <DialogDescription>{description}</DialogDescription>
                </DialogHeader>
                {form}
            </DialogContent>
        </Dialog>
    );
}

function OrganizationForm({
    organization,
    surface,
    onSaved,
}: {
    organization: OrganizationRecord | null;
    surface: "drawer" | "dialog";
    onSaved: (message: string) => void;
}) {
    const [saveError, setSaveError] = useState<string | null>(null);

    const { execute: saveOrganization, isPending } = useAction(saveOrganizationAction, {
        onSuccess: ({ data }) => {
            if (!data.ok) {
                setSaveError(data.message);
                return;
            }

            onSaved(data.message ?? "Organização salva com sucesso.");
        },
        onError: ({ error }) => {
            setSaveError(error.serverError ?? "Não foi possível salvar a organização.");
        },
    });

    const form = useForm({
        defaultValues: organization ? toFormValues(organization) : emptyOrganizationFormValues,
        validators: {
            onSubmit: organizationFormSchema,
        },
        onSubmit: ({ value }) => {
            saveOrganization(value);
        },
    });

    const submissionAttempts = useStore(form.store, (state) => state.submissionAttempts);

    return (
        <>
            <form
                id="organization-form"
                className={
                    surface === "dialog"
                        ? "min-h-0 flex-1 overflow-y-auto px-6 py-4"
                        : "min-h-0 flex-1 overflow-y-auto px-4 py-4"
                }
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    form.handleSubmit();
                }}
            >
                <FieldGroup>
                    <SeparatorSection title="Identificação" />
                    <form.Field name="name">
                        {(field) => (
                            <OrganizationTextField
                                field={field}
                                label="Nome da organização"
                                placeholder="Ex: Paróquia São José"
                                autoComplete="organization"
                                attempts={submissionAttempts}
                                icon={Building03Icon}
                                required
                            />
                        )}
                    </form.Field>
                    <form.Field name="type">
                        {(field) => {
                            const errors = visibleErrors(field, submissionAttempts);
                            const invalid = errors.length > 0;

                            return (
                                <Field data-invalid={invalid || undefined}>
                                    <div className="flex items-center gap-2">
                                        <HugeiconsIcon
                                            icon={Tag01Icon}
                                            strokeWidth={2}
                                            className="pointer-events-none size-4"
                                        />
                                        <FieldLabel htmlFor={field.name} required>
                                            Tipo de organização
                                        </FieldLabel>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <div
                                            aria-hidden="true"
                                            className="flex size-12 shrink-0 items-center justify-center rounded-2xl border bg-muted/50 text-foreground"
                                        >
                                            <HugeiconsIcon
                                                icon={getOrganizationTypeIcon(field.state.value)}
                                                strokeWidth={2}
                                                className="size-6"
                                            />
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <Select
                                                value={field.state.value}
                                                items={organizationTypeOptions}
                                                onValueChange={(value) => {
                                                    if (value && isOrganizationType(value)) {
                                                        field.handleChange(value);
                                                    }
                                                }}
                                            >
                                                <SelectTrigger
                                                    id={field.name}
                                                    className="w-full text-base"
                                                    aria-required="true"
                                                    aria-invalid={invalid || undefined}
                                                    onBlur={field.handleBlur}
                                                >
                                                    <SelectValue placeholder="Selecione o tipo" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {organizationTypes.map((typeValue) => (
                                                        <SelectItem key={typeValue} value={typeValue}>
                                                            <HugeiconsIcon
                                                                icon={getOrganizationTypeIcon(typeValue)}
                                                                strokeWidth={2}
                                                                className="size-4"
                                                            />
                                                            <span>{organizationTypeLabels[typeValue]}</span>
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <FieldError errors={errors} />
                                </Field>
                            );
                        }}
                    </form.Field>

                    <SeparatorSection title="Endereço" />
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_10rem]">
                        <form.Field name="street">
                            {(field) => (
                                <OrganizationTextField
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
                                <OrganizationTextField
                                    field={field}
                                    label="Número"
                                    placeholder="Ex: 123"
                                    attempts={submissionAttempts}
                                />
                            )}
                        </form.Field>
                    </div>
                    <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                        <form.Field name="neighborhood">
                            {(field) => (
                                <OrganizationTextField
                                    field={field}
                                    label="Bairro"
                                    placeholder="Ex: Centro"
                                    attempts={submissionAttempts}
                                />
                            )}
                        </form.Field>
                        <form.Field name="city">
                            {(field) => (
                                <OrganizationTextField
                                    field={field}
                                    label="Cidade"
                                    placeholder="Ex: São Paulo"
                                    attempts={submissionAttempts}
                                />
                            )}
                        </form.Field>
                        <form.Field name="state">
                            {(field) => {
                                const errors = visibleErrors(field, submissionAttempts);
                                const invalid = errors.length > 0;

                                return (
                                    <Field data-invalid={invalid || undefined}>
                                        <FieldLabel htmlFor={field.name}>UF</FieldLabel>
                                        <Select
                                            value={field.state.value === "" ? null : field.state.value}
                                            items={stateOptions}
                                            onValueChange={(value) => field.handleChange(value ?? "")}
                                        >
                                            <SelectTrigger
                                                id={field.name}
                                                className="w-full text-base"
                                                aria-invalid={invalid || undefined}
                                                onBlur={field.handleBlur}
                                            >
                                                <SelectValue placeholder="Não informada" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {stateOptions.map((option) => (
                                                    <SelectItem key={option.value || "empty"} value={option.value}>
                                                        {option.label}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                        <FieldError errors={errors} />
                                    </Field>
                                );
                            }}
                        </form.Field>
                    </div>

                    <SeparatorSection title="Contato" />
                    <form.Field name="contact">
                        {(field) => (
                            <OrganizationTextField
                                field={field}
                                label="Contato"
                                inputMode="tel"
                                autoComplete="tel"
                                placeholder="(00) 00000-0000"
                                format={formatContact}
                                attempts={submissionAttempts}
                                icon={Call02Icon}
                            />
                        )}
                    </form.Field>
                </FieldGroup>
            </form>
            {surface === "dialog" ? (
                <DialogFooter className="shrink-0 border-t px-6 py-4 sm:justify-end">
                    <DialogClose render={<Button type="button" variant="outline" disabled={isPending} />}>
                        Cancelar
                    </DialogClose>
                    <Button
                        type="submit"
                        form="organization-form"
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
                        form="organization-form"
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

type OrganizationFieldState = {
    name: string;
    state: {
        value: string;
        meta: {
            isTouched: boolean;
            errors: ReadonlyArray<unknown>;
        };
    };
    handleBlur: () => void;
    handleChange: (value: string) => void;
};

function OrganizationTextField({
    field,
    label,
    attempts,
    format,
    icon,
    required = false,
    ...inputProps
}: {
    field: OrganizationFieldState;
    label: string;
    attempts: number;
    format?: (value: string) => string;
    icon?: IconSvgElement;
    required?: boolean;
} & Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "onBlur" | "id" | "name">) {
    const errors = visibleErrors(field, attempts);
    const invalid = errors.length > 0;

    return (
        <Field data-invalid={invalid || undefined}>
            <div className="flex items-center gap-2">
                {icon ? (
                    <HugeiconsIcon
                        icon={icon}
                        strokeWidth={2}
                        className="pointer-events-none size-4"
                    />
                ) : null}
                <FieldLabel htmlFor={field.name} required={required}>
                    {label}
                </FieldLabel>
            </div>
            <Input
                id={field.name}
                name={field.name}
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => {
                    const nextValue = format
                        ? format(event.target.value)
                        : event.target.value;
                    field.handleChange(nextValue);
                }}
                aria-required={required || undefined}
                aria-invalid={invalid || undefined}
                {...inputProps}
            />
            <FieldError errors={errors} />
        </Field>
    );
}

function visibleErrors(
    field: Pick<OrganizationFieldState, "state">,
    attempts: number,
) {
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

function toFormValues(organization: OrganizationRecord): OrganizationFormValues {
    return {
        name: organization.name,
        type: organization.type,
        street: organization.street,
        number: organization.number,
        neighborhood: organization.neighborhood,
        city: organization.city,
        state: organization.state,
        contact: organization.contact,
    };
}
