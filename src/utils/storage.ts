// --- Вспомогательные функции для LocalStorage ---

/** Reads a JSON value; a missing or broken entry yields `fallback`. */
export function readStoredJson<T>(key: string, fallback: T): T {
    try {
        const stored = localStorage.getItem(key);
        return stored !== null ? (JSON.parse(stored) as T) : fallback;
    } catch {
        return fallback;
    }
}

export function writeStoredJson(key: string, value: unknown): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        console.error(`Не удалось сохранить ${key} в localStorage`, e);
    }
}

/** Per-household key; without a household the legacy (global) key is used. */
export const householdStorageKey = (baseKey: string, householdId: string | null): string =>
    householdId ? `${baseKey}:household:${householdId}` : baseKey;

export const SENSOR_DISPLAY_CONFIG_KEY = 'dashboard:sensorDisplayConfig';

export const getFavorites = (key: string): string[] => readStoredJson<string[]>(key, []);

export const setFavorites = (key: string, ids: string[]): void => writeStoredJson(key, ids);
