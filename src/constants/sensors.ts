import { YandexDevice } from '../types/index';
import { formatFloatValue, localizeUnit } from './formatting';

/**
 * Pure helpers for sensor properties — shared by sensor cards, the sensor
 * settings sheet and the tray menu.
 */

/** Which properties a sensor card shows (indexes in device.properties). */
export interface SensorDisplayConfig {
  /** Index in device.properties array to use as the main (primary) value */
  primaryIndex: number;
  /** Indices in device.properties array to use as secondary values (max 2) */
  secondaryIndexes: number[];
}

/** @deprecated kept for existing imports — same as SensorDisplayConfig. */
export type TraySensorDisplayConfig = SensorDisplayConfig;

export interface SensorPropertyEntry {
  /** Index in device.properties — used as a stable id in the display config. */
  index: number;
  instance: string;
  type: string;
  rawValue: unknown;
  unit?: string;
  events?: Array<{ value: string; name: string }>;
}

type DeviceWithProperties = Pick<YandexDevice, 'properties'> | { properties?: Array<unknown> };

const UNIT_FALLBACK: Record<string, string> = {
  humidity: ' %',
  temperature: ' °C',
};

const TRAY_EMOJI: Record<string, string> = {
  temperature: '🌡️',
  humidity: '💧',
  illumination: '☀️',
  pressure: '📊',
  co2_level: '🫁',
  pm1_density: '🌬️',
  pm2_5_density: '🌬️',
  pm10_density: '🌬️',
  tvoc: '🌬️',
  battery_level: '🔋',
  water_level: '🌊',
  motion: '🚶',
  open: '🚪',
  smoke: '🔥',
  gas: '🔥',
  vibration: '📳',
  water_leak: '💧',
  button: '🔘',
};

/** All properties that have a type, an instance and a value. */
export const extractSensorProperties = (device: DeviceWithProperties): SensorPropertyEntry[] => {
  const result: SensorPropertyEntry[] = [];
  (device.properties ?? []).forEach((prop, index) => {
    const anyProp = prop as any;
    const type: string | undefined = anyProp?.type;
    const instance: string | undefined = anyProp?.parameters?.instance ?? anyProp?.state?.instance;
    const value: unknown = anyProp?.state?.value;
    if (typeof type !== 'string' || !type.includes('devices.properties') || !instance || value === undefined) return;
    result.push({
      index,
      instance,
      type,
      rawValue: value,
      unit: anyProp?.parameters?.unit ?? anyProp?.state?.unit,
      events: anyProp?.parameters?.events as Array<{ value: string; name: string }> | undefined,
    });
  });
  return result;
};

/** Human readable value: localized event name, number with unit, "Да"/"Нет". */
export const formatSensorProperty = (prop: SensorPropertyEntry): string => {
  if (prop.type === 'devices.properties.event' && typeof prop.rawValue === 'string') {
    return prop.events?.find(e => e.value === prop.rawValue)?.name ?? prop.rawValue;
  }
  if (typeof prop.rawValue === 'number') {
    const unit = localizeUnit(prop.unit) || UNIT_FALLBACK[prop.instance] || '';
    return `${formatFloatValue(prop.rawValue, 2)}${unit}`;
  }
  if (typeof prop.rawValue === 'boolean') return prop.rawValue ? 'Да' : 'Нет';
  return String(prop.rawValue ?? '—');
};

/**
 * Primary + up to two secondary properties according to the saved config.
 * Default: the third (or last) property is primary, the ones before it are secondary.
 */
export const pickDisplayedProperties = (
  allProps: SensorPropertyEntry[],
  config?: SensorDisplayConfig | null,
): { primary?: SensorPropertyEntry; secondary: SensorPropertyEntry[] } => {
  const primary = config ? allProps.find(p => p.index === config.primaryIndex) : undefined;
  if (config && primary) {
    const secondary = config.secondaryIndexes
      .map(idx => allProps.find(p => p.index === idx))
      .filter((p): p is SensorPropertyEntry => p !== undefined && p !== primary)
      .slice(0, 2);
    return { primary, secondary };
  }
  if (allProps.length >= 3) return { primary: allProps[2], secondary: [allProps[0], allProps[1]] };
  if (allProps.length === 2) return { primary: allProps[1], secondary: [allProps[0]] };
  return { primary: allProps[0], secondary: [] };
};

/** Sensor values for the tray menu, e.g. "📊 750   🌡️ 24.5 °C   💧 45 %". */
export const formatSensorValueForTray = (
  device: DeviceWithProperties,
  displayConfig?: SensorDisplayConfig | null,
): string | null => {
  const { primary, secondary } = pickDisplayedProperties(extractSensorProperties(device), displayConfig);
  if (!primary) return null;
  return [primary, ...secondary]
    .map(prop => `${TRAY_EMOJI[prop.instance] ?? '🔹'} ${formatSensorProperty(prop)}`)
    .join('   ');
};
