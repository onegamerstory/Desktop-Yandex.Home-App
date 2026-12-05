import { YandexCapability, YandexDevice } from '../types/index';

export const ON_OFF_CAPABILITY = 'devices.capabilities.on_off';

/** The on_off capability of a device or group, if it can be switched. */
export const getOnOffCapability = (entity: { capabilities: YandexCapability[] }): YandexCapability | undefined =>
    entity.capabilities.find(c => c.type === ON_OFF_CAPABILITY);

export const isPoweredOn = (entity: { capabilities: YandexCapability[] }): boolean =>
    getOnOffCapability(entity)?.state?.value === true;

/** A group is "on" only when every switchable device in it is on. */
export const areAllPoweredOn = (devices: YandexDevice[]): boolean => {
    const switchable = devices.filter(d => getOnOffCapability(d));
    return switchable.length > 0 && switchable.every(isPoweredOn);
};

/**
 * Checks if a device type is a light device
 * Supports all light types: devices.types.light, devices.types.light.ceiling, devices.types.light.lamp, devices.types.light.strip, etc.
 * @param deviceType - The device type string
 * @returns true if the device is a light type
 */
export const isLightDevice = (deviceType: string): boolean => {
    return deviceType.startsWith('devices.types.light');
};

export const isThermostatType = (deviceType: string): boolean =>
    deviceType === 'devices.types.thermostat' || deviceType === 'devices.types.thermostat.ac';

export const isFanType = (deviceType: string): boolean => deviceType === 'devices.types.ventilation.fan';

/** Devices with a settings sheet (light, climate, fan). */
export const hasDeviceSettings = (deviceType: string): boolean =>
    isLightDevice(deviceType) || isThermostatType(deviceType) || isFanType(deviceType);

/**
 * Checks if a group contains only light devices
 * @param devices - Array of YandexDevice objects in the group
 * @returns true if all devices in the group are light types
 */
export const isLightGroup = (devices: Array<{ type: string }>): boolean => {
    return devices.length > 0 && devices.every(d => isLightDevice(d.type));
};

export const isCameraDevice = (device: YandexDevice): boolean => {
    return device.type.startsWith('devices.types.camera')
        || device.capabilities.some((cap) => cap.type === 'devices.capabilities.video_stream');
};

/** Native Yandex cameras use devices.types.camera; partner cameras expose video_stream on other types. */
export const isYandexCameraDevice = (device: YandexDevice): boolean => {
    return device.type.startsWith('devices.types.camera');
};

export const isAlwaysOnDevice = (device: YandexDevice): boolean => {
    const t = device.type.toLowerCase();
    return t.includes('smart_speaker') || t.includes('hub') || t.includes('other');
};

export const isSensorDevice = (device: { type: string }): boolean => {
    return device.type.startsWith('devices.types.sensor')
        || device.type === 'devices.types.smart_meter'
        || device.type.startsWith('devices.types.cradle');
};
