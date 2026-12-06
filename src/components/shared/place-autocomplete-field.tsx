"use client";

import { useCallback } from "react";
import { type IconSvgElement } from "@hugeicons/react";
import { searchBeneficiaryPlacesAction } from "@/app/(sistema)/beneficiarios/action";
import {
    AutocompleteField,
    type AutocompleteFieldApi,
} from "@/components/shared/autocomplete-field";

export type PlaceAutocompleteFieldApi = AutocompleteFieldApi;

type PlaceAutocompleteFieldProps = {
    field: PlaceAutocompleteFieldApi;
    placeField: "neighborhood" | "city";
    label: string;
    attempts: number;
    placeholder?: string;
    required?: boolean;
    maxLength?: number;
    icon?: IconSvgElement;
    initialSuggestions?: string[];
    helperText?: string;
};

/**
 * Campo com autocomplete para bairros e cidades, com suporte a sugestões pré-carregadas ao focar/clicar.
 */
export function PlaceAutocompleteField({
    field,
    placeField,
    label,
    attempts,
    placeholder,
    required = false,
    maxLength,
    icon,
    initialSuggestions,
    helperText,
}: PlaceAutocompleteFieldProps) {
    const handleSearch = useCallback(
        async (query: string) => {
            const result = await searchBeneficiaryPlacesAction({
                field: placeField,
                query,
            });

            return result?.data ?? [];
        },
        [placeField],
    );

    return (
        <AutocompleteField
            field={field}
            label={label}
            attempts={attempts}
            onSearch={handleSearch}
            placeholder={placeholder}
            required={required}
            maxLength={maxLength}
            icon={icon}
            initialSuggestions={initialSuggestions}
            helperText={helperText}
        />
    );
}
