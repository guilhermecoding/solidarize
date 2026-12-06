"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Autocomplete } from "@base-ui/react/autocomplete";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import Spinner from "@/components/ui/spinner";
import { cn, normalizeSearchKey } from "@/lib/utils";

const SEARCH_DEBOUNCE_MS = 250;

export type AutocompleteFieldApi = {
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

type AutocompleteFieldProps = {
    field: AutocompleteFieldApi;
    label: string;
    attempts: number;
    onSearch: (query: string) => Promise<string[]>;
    placeholder?: string;
    required?: boolean;
    maxLength?: number;
    icon?: IconSvgElement;
    initialSuggestions?: string[];
    helperText?: string;
};

function visibleErrors(field: AutocompleteFieldApi, attempts: number) {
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

/**
 * Campo com autocomplete genérico, suporte a sugestões pré-carregadas ao focar/clicar e cache em memória por sessão.
 */
export function AutocompleteField({
    field,
    label,
    attempts,
    onSearch,
    placeholder,
    required = false,
    maxLength,
    icon,
    initialSuggestions,
    helperText,
}: AutocompleteFieldProps) {
    const initialList = useMemo(
        () => (initialSuggestions ? initialSuggestions.filter((item) => item.trim().length > 0) : []),
        [initialSuggestions],
    );
    const [searchSuggestions, setSearchSuggestions] = useState<string[] | null>(null);
    const [open, setOpen] = useState(false);
    const [isSearching, setIsSearching] = useState(false);
    const cacheRef = useRef<Map<string, string[]>>(new Map());
    const timerRef = useRef<number | null>(null);
    const suppressTimerRef = useRef<number | null>(null);
    const suppressNextFocusOpenRef = useRef(false);
    const requestId = useRef(0);

    const suggestions = searchSuggestions ?? initialList;
    const errors = visibleErrors(field, attempts);
    const invalid = errors.length > 0;

    function clearTimer() {
        if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }

    useEffect(() => {
        cacheRef.current.clear();
    }, [initialSuggestions, onSearch]);

    useEffect(() => {
        return () => {
            clearTimer();
            if (suppressTimerRef.current !== null) {
                window.clearTimeout(suppressTimerRef.current);
                suppressTimerRef.current = null;
            }
            requestId.current += 1;
        };
    }, []);

    function showInitialSuggestions() {
        if (initialList.length === 0) {
            return;
        }

        clearTimer();
        requestId.current += 1;
        setIsSearching(false);
        setSearchSuggestions(null);
        setOpen(true);
    }

    function openAvailableSuggestions() {
        const trimmed = field.state.value.trim().replace(/\s+/g, " ");

        if (!trimmed) {
            showInitialSuggestions();
            return;
        }

        if (suggestions.length > 0) {
            setOpen(true);
        }
    }

    function handleValueChange(
        nextValue: string,
        details: { reason: string },
    ) {
        field.handleChange(nextValue);

        if (details.reason === "item-press") {
            suppressNextFocusOpenRef.current = true;
            if (suppressTimerRef.current !== null) {
                window.clearTimeout(suppressTimerRef.current);
            }
            suppressTimerRef.current = window.setTimeout(() => {
                suppressNextFocusOpenRef.current = false;
                suppressTimerRef.current = null;
            }, 0);
            clearTimer();
            requestId.current += 1;
            setIsSearching(false);
            setOpen(false);
            return;
        }

        suppressNextFocusOpenRef.current = false;
        const trimmed = nextValue.trim().replace(/\s+/g, " ");
        clearTimer();

        if (!trimmed) {
            requestId.current += 1;
            setIsSearching(false);
            setSearchSuggestions(null);
            setOpen(initialList.length > 0);
            return;
        }

        const cacheKey = normalizeSearchKey(trimmed);

        if (!cacheKey) {
            requestId.current += 1;
            setIsSearching(false);
            setSearchSuggestions([]);
            setOpen(false);
            return;
        }

        const cached = cacheRef.current.get(cacheKey);

        if (cached) {
            requestId.current += 1;
            setIsSearching(false);
            setSearchSuggestions(cached);
            setOpen(cached.length > 0);
            return;
        }

        const id = ++requestId.current;
        setIsSearching(true);
        timerRef.current = window.setTimeout(() => {
            void onSearch(trimmed)
                .then((items) => {
                    if (id !== requestId.current) {
                        return;
                    }

                    cacheRef.current.set(cacheKey, items);
                    setSearchSuggestions(items);
                    setOpen(items.length > 0);
                })
                .catch(() => {
                    if (id !== requestId.current) {
                        return;
                    }

                    setSearchSuggestions([]);
                    setOpen(false);
                })
                .finally(() => {
                    if (id === requestId.current) {
                        setIsSearching(false);
                    }
                });
        }, SEARCH_DEBOUNCE_MS);
    }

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
            <Autocomplete.Root
                value={field.state.value}
                items={suggestions}
                mode="none"
                openOnInputClick={initialList.length > 0}
                open={open && suggestions.length > 0}
                onOpenChange={(nextOpen) => {
                    if (!nextOpen) {
                        setOpen(false);
                        return;
                    }

                    openAvailableSuggestions();
                }}
                onValueChange={handleValueChange}
            >
                <div className="relative w-full min-w-0">
                    <Autocomplete.Input
                        id={field.name}
                        name={field.name}
                        required={required}
                        maxLength={maxLength}
                        placeholder={placeholder}
                        onFocus={() => {
                            if (suppressNextFocusOpenRef.current) {
                                suppressNextFocusOpenRef.current = false;
                                return;
                            }

                            openAvailableSuggestions();
                        }}
                        onClick={() => {
                            suppressNextFocusOpenRef.current = false;
                            if (!open) {
                                openAvailableSuggestions();
                            }
                        }}
                        onBlur={() => {
                            suppressNextFocusOpenRef.current = false;
                            field.handleBlur();
                        }}
                        aria-invalid={invalid || undefined}
                        className={cn(
                            "h-12 w-full min-w-0 rounded-2xl border border-input bg-input/30 px-5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed aria-invalid:border-destructive aria-invalid:ring-[3px] aria-invalid:ring-destructive/20 md:text-base dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&::-ms-clear]:hidden [&::-ms-reveal]:hidden",
                            isSearching && "pe-11",
                        )}
                    />
                    {isSearching ? (
                        <span className="pointer-events-none absolute inset-y-0 inset-e-0 z-10 flex items-center pe-4 text-muted-foreground">
                            <Spinner className="size-4" />
                        </span>
                    ) : null}
                </div>
                <Autocomplete.Portal>
                    <Autocomplete.Positioner
                        side="bottom"
                        sideOffset={4}
                        align="start"
                        className="isolate z-50"
                    >
                        <Autocomplete.Popup
                            className="relative isolate z-50 max-h-60 w-(--anchor-width) min-w-36 origin-(--transform-origin) overflow-x-hidden overflow-y-auto rounded-2xl bg-popover p-1 text-popover-foreground shadow-2xl ring-1 ring-foreground/5 duration-100 data-[side=bottom]:slide-in-from-top-2 data-[side=top]:slide-in-from-bottom-2 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"
                        >
                            <Autocomplete.List className="flex flex-col gap-0.5">
                                {suggestions.map((item) => (
                                    <Autocomplete.Item
                                        key={item}
                                        value={item}
                                        className="relative flex w-full cursor-default items-center gap-2 rounded-xl px-3 py-2 text-sm outline-hidden select-none data-highlighted:bg-accent data-highlighted:text-accent-foreground"
                                    >
                                        {item}
                                    </Autocomplete.Item>
                                ))}
                            </Autocomplete.List>
                        </Autocomplete.Popup>
                    </Autocomplete.Positioner>
                </Autocomplete.Portal>
            </Autocomplete.Root>
            {helperText ? (
                <FieldDescription className="text-xs text-muted-foreground/70">
                    {helperText}
                </FieldDescription>
            ) : null}
            <FieldError errors={errors} />
        </Field>
    );
}
