import React from 'react';
import {
  Thermometer, Droplets, Sun, Gauge, Wind, BatteryFull,
  Waves, Footprints, DoorOpen, AlarmSmoke, Flame, Vibrate, Droplet,
  MousePointerClick, CircleDot,
} from 'lucide-react';

/** Icons and labels for sensor properties (pure logic lives in sensors.ts). */

export { extractSensorProperties, formatSensorProperty, pickDisplayedProperties } from './sensors';
export type { SensorPropertyEntry } from './sensors';

const INSTANCE_ICON_COMPONENTS: Record<string, React.ElementType> = {
  temperature: Thermometer,
  humidity: Droplets,
  illumination: Sun,
  pressure: Gauge,
  co2_level: Wind,
  pm1_density: Wind,
  pm2_5_density: Wind,
  pm10_density: Wind,
  tvoc: Wind,
  battery_level: BatteryFull,
  water_level: Waves,
  motion: Footprints,
  open: DoorOpen,
  smoke: AlarmSmoke,
  gas: Flame,
  vibration: Vibrate,
  water_leak: Droplet,
  button: MousePointerClick,
};

const INSTANCE_LABELS: Record<string, string> = {
  temperature: 'Температура',
  humidity: 'Влажность',
  illumination: 'Освещённость',
  pressure: 'Давление',
  co2_level: 'CO₂',
  pm1_density: 'PM1',
  pm2_5_density: 'PM2.5',
  pm10_density: 'PM10',
  tvoc: 'TVOC',
  battery_level: 'Заряд батареи',
  water_level: 'Уровень воды',
  motion: 'Движение',
  open: 'Открытие',
  smoke: 'Дым',
  gas: 'Газ',
  vibration: 'Вибрация',
  water_leak: 'Протечка',
  button: 'Кнопка',
};

export const getSensorInstanceIcon = (instance: string, className = 'w-5 h-5'): React.ReactNode => {
  const IconComponent = INSTANCE_ICON_COMPONENTS[instance] ?? CircleDot;
  return <IconComponent className={className} />;
};

export const getSensorInstanceLabel = (instance: string): string => INSTANCE_LABELS[instance] ?? instance;
