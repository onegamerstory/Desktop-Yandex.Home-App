import { useMemo } from 'react';
import { YandexDevice, YandexGroup, YandexHousehold, YandexRoom, YandexScenario } from '../types/index';
import { useDashboardContext } from '../contexts/DashboardContext';

export const DEFAULT_HOME_NAME = 'Мой Дом';

export interface HomeData {
    currentHousehold: YandexHousehold | null;
    homeName: string;
    hasMultipleHomes: boolean;
    roomsForHome: YandexRoom[];
    groupsForHome: YandexGroup[];
    devicesForHome: YandexDevice[];
    /** Active scenarios that control at least one device of the current home. */
    activeScenarios: YandexScenario[];
    isScenarioInCurrentHome: (scenario: YandexScenario) => boolean;
}

/** Rooms, groups, devices and scenarios of the currently selected household. */
export function useHomeData(): HomeData {
    const { data, households, activeHouseholdId } = useDashboardContext();

    return useMemo(() => {
        const currentHousehold = households?.find(h => h.id === activeHouseholdId) ?? households?.[0] ?? null;
        const homeId = currentHousehold?.id;

        const roomsForHome = homeId ? data.rooms.filter(room => room.household_id === homeId) : data.rooms;
        const roomIds = new Set(roomsForHome.map(room => room.id));
        const groupsForHome = homeId ? data.groups.filter(group => group.household_id === homeId) : data.groups;

        // Household of every device: explicit household_id or the household of its room.
        const roomHousehold = new Map(data.rooms.map(room => [room.id, room.household_id]));
        const deviceHousehold = new Map<string, string>();
        data.devices.forEach(device => {
            const explicit = (device as { household_id?: unknown }).household_id;
            const householdId = typeof explicit === 'string' ? explicit : device.room ? roomHousehold.get(device.room) : undefined;
            if (householdId) deviceHousehold.set(device.id, householdId);
        });
        data.rooms.forEach(room => room.devices.forEach(id => {
            if (!deviceHousehold.has(id)) deviceHousehold.set(id, room.household_id);
        }));

        const devicesForHome = homeId
            ? data.devices.filter(device => {
                const explicit = (device as { household_id?: unknown }).household_id;
                if (typeof explicit === 'string') return explicit === homeId;
                return !!device.room && roomIds.has(device.room);
            })
            : data.devices;

        const isScenarioInCurrentHome = (scenario: YandexScenario) => {
            if (!households || households.length <= 1) return true;
            if (!homeId) return false;
            const deviceIds = (scenario.steps ?? []).flatMap(step => step?.parameters?.items ?? []).map(item => item.id);
            return deviceIds.length === 0 || deviceIds.some(id => typeof id === 'string' && deviceHousehold.get(id) === homeId);
        };

        return {
            currentHousehold,
            homeName: currentHousehold?.name || DEFAULT_HOME_NAME,
            hasMultipleHomes: (households?.length || 0) > 1,
            roomsForHome,
            groupsForHome,
            devicesForHome,
            activeScenarios: data.scenarios.filter(s => s.is_active && isScenarioInCurrentHome(s)),
            isScenarioInCurrentHome,
        };
    }, [data, households, activeHouseholdId]);
}
