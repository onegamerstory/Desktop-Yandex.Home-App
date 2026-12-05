import { YandexUserInfoResponse, YandexDevice, YandexModeAction, CameraStreamResult } from '../types/index';

const yandexApi = window.api;

export const fetchUserInfo = async (
    token: string,
    options?: { retry?: boolean },
): Promise<YandexUserInfoResponse> => {
    try {
        const userInfo = await yandexApi.fetchUserInfo(token, options) as YandexUserInfoResponse;

        const knownDeviceIds = new Set(userInfo.devices.map(d => d.id));
        const roomDeviceIds = new Set(userInfo.rooms.flatMap(r => r.devices));
        const missingDeviceIds = Array.from(roomDeviceIds).filter(id => !knownDeviceIds.has(id));

        if (missingDeviceIds.length === 0) {
            return userInfo;
        }

        // Devices listed in rooms but missing from /user/info are fetched in parallel
        const results = await Promise.all(missingDeviceIds.map(async (deviceId): Promise<YandexDevice | null> => {
            try {
                const device = await yandexApi.fetchDevice(token, deviceId) as YandexDevice;
                const room = userInfo.rooms.find(r => r.devices.includes(deviceId));
                if (room) {
                    device.room ||= room.id;
                    const anyDevice = device as any;
                    anyDevice.household_id ||= room.household_id;
                }
                return device;
            } catch (error) {
                console.warn(`Не удалось загрузить устройство ${deviceId}:`, error);
                return null;
            }
        }));
        const fetchedDevices = results.filter((device): device is YandexDevice => device !== null);

        return {
            ...userInfo,
            devices: [...userInfo.devices, ...fetchedDevices],
        };
    } catch (error) {
        console.error('Ошибка при загрузке данных через IPC:', error);
        throw error;
    }
};

/** Calls the main process; logs failures with context and rethrows them. */
const callIpc = async <T,>(errorLabel: string, call: () => Promise<T>): Promise<T> => {
    try {
        return await call();
    } catch (error) {
        console.error(`${errorLabel}:`, error);
        throw error;
    }
};

export const toggleDevice = (token: string, deviceId: string, newState: boolean): Promise<void> =>
    callIpc('Ошибка при переключении устройства через IPC', () => yandexApi.toggleDevice(token, deviceId, newState));

export const executeScenario = (token: string, scenarioId: string): Promise<void> =>
    callIpc('Ошибка при запуске сценария через IPC', () => yandexApi.executeScenario(token, scenarioId));

export const setDeviceMode = (token: string, deviceId: string, modeActions: YandexModeAction[], turnOn: boolean = false): Promise<void> =>
    callIpc('Ошибка при установке режима устройства через IPC', () => yandexApi.setDeviceMode(token, deviceId, modeActions, turnOn));

export const toggleGroup = (token: string, groupId: string, deviceIds: string[], newState: boolean): Promise<void> =>
    callIpc('Ошибка при переключении группы через IPC', () => yandexApi.toggleGroup(token, groupId, deviceIds, newState));

export const getCameraStream = (deviceId: string): Promise<CameraStreamResult> =>
    callIpc('Ошибка при получении видеопотока через IPC', () => yandexApi.getCameraStream(deviceId));

export const setCameraPrivacyMode = (deviceId: string, privacyEnabled: boolean, toggleInstance = 'privacy'): Promise<void> =>
    callIpc('Ошибка при изменении режима приватности камеры', () => yandexApi.setCameraPrivacyMode(deviceId, privacyEnabled, toggleInstance));

export const getQuasarCameraDevice = (deviceId: string, options?: { retry?: boolean }): Promise<YandexDevice> =>
    callIpc('Ошибка при получении камеры из Quasar', () => yandexApi.getQuasarCameraDevice(deviceId, options));
