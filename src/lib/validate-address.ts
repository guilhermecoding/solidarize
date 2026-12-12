export const ADDRESS_NUMBER_MAX_LENGTH = 20;
export const ADDRESS_COMPLEMENT_MAX_LENGTH = 120;
export const ADDRESS_REFERENCE_MAX_LENGTH = 120;
export const ADDRESS_NUMBER_PATTERN = /^\d+[A-Za-z]*$/;

/**
 * Valida se o número do endereço contém apenas dígitos ou dígitos seguidos de letra(s).
 */
export function isValidAddressNumber(value: string): boolean {
    const trimmed = value.trim();

    if (trimmed.length === 0 || trimmed.length > ADDRESS_NUMBER_MAX_LENGTH) {
        return false;
    }

    return ADDRESS_NUMBER_PATTERN.test(trimmed);
}

/**
 * Valida número de endereço opcional (vazio ou dígitos com letra opcional).
 */
export function isOptionalAddressNumberValid(value: string): boolean {
    return value.trim() === "" || isValidAddressNumber(value);
}
