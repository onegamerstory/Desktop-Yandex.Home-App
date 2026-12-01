/**
 * Unit localization map for Yandex Smart Home API
 * Maps technical unit codes to user-friendly display strings
 */
export const UNIT_LOCALIZATION_MAP: Record<string, string> = {
    'unit.cubic_meter': ' м³',
    'unit.kilowatt_hour': ' кВт/ч',
    'unit.temperature.celsius': ' °C',
    'unit.illumination.lux': ' лк',
    'unit.percent': ' %',
};

/**
 * Localizes a technical unit code to a user-friendly display string
 * @param unitCode - The technical unit code (e.g., 'unit.cubic_meter')
 * @returns The localized display string (e.g., 'м³') or the original code if not found
 */
export const localizeUnit = (unitCode: string | undefined): string => {
    if (!unitCode) {
        return '';
    }

    // Check if the unit code exists in the localization map
    if (UNIT_LOCALIZATION_MAP[unitCode]) {
        return UNIT_LOCALIZATION_MAP[unitCode];
    }

    return '';
};

/**
 * Formats a float value to a fixed number of decimal places, removing trailing zeros.
 * @param value - The number to format
 * @param decimalPlaces - Number of decimal places (default: 1)
 * @returns Formatted string (e.g., 45.0 → "45", 24.5 → "24.5", 24.1038 → "24.1")
 */
export function formatFloatValue(value: number, decimalPlaces: number = 1): string {
    if (!Number.isFinite(value)) return String(value);
    return String(Number(value.toFixed(decimalPlaces)));
}
