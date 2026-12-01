import React, { useState, useEffect } from 'react';
import { YandexDevice, YandexCapability, YandexModeAction } from '../../types/index';
import {
  Settings, Fan, Volume2, Zap, RotateCcw, Pause, Snowflake, Droplet, Leaf, Flame, Wind, Gauge,
  MoveHorizontal, MoveVertical, Minus, Plus,
} from 'lucide-react';
import { loadModalPreferences, saveModalPreferences } from '../../utils/modalPreferences';
import { pluralize } from '../../utils/dataUtils';
import { Sheet, SheetActions, SheetLabel, OptionGrid, ChoiceOption } from '../ui/Sheet';
import { YandexGroup } from '../../types/index';

type ModeOption = { value: string; name: string };
type IconComponent = React.ComponentType<{ className?: string }>;

const THERMOSTAT_MODES: Record<string, { icon: IconComponent; color: string }> = {
  auto: { icon: Settings, color: 'var(--accent)' },
  cool: { icon: Snowflake, color: '#0A84FF' },
  dry: { icon: Droplet, color: '#32ADE6' },
  eco: { icon: Leaf, color: '#30D158' },
  fan_only: { icon: Fan, color: '#30B0C7' },
  heat: { icon: Flame, color: '#FF9F0A' },
};

const SWING_ICONS: Record<string, IconComponent> = {
  auto: RotateCcw,
  horizontal: MoveHorizontal,
  stationary: Pause,
  vertical: MoveVertical,
};

/** Fan speed icons — shared with the fan settings sheet. */
export const FAN_SPEED_ICONS: Record<string, IconComponent> = {
  auto: Settings,
  high: Gauge,
  low: Wind,
  medium: Fan,
  quiet: Volume2,
  turbo: Zap,
};

/** Mode capability helpers shared by the climate and fan sheets. */
export const findModeCapability = (device: YandexDevice | null, instance: string): YandexCapability | undefined =>
  device?.capabilities.find(cap => cap.type === 'devices.capabilities.mode' && (cap.parameters as any)?.instance === instance);

export const getModes = (cap: YandexCapability | undefined): ModeOption[] => {
  const modes = (cap?.parameters as any)?.modes;
  return Array.isArray(modes) ? modes : [];
};

export const getModeValue = (cap: YandexCapability | undefined): string => ((cap?.state as any)?.value as string) || '';

export const toChoiceOptions = (modes: ModeOption[], icons: Record<string, IconComponent>, fallback: IconComponent): ChoiceOption<string>[] =>
  modes.map(mode => {
    const Icon = icons[mode.value] ?? fallback;
    return { value: mode.value, label: mode.name || mode.value, icon: <Icon /> };
  });

const DIAL_ARC = 452.4; // 270° of a circle with r = 96
const DIAL_CIRCUMFERENCE = 603.2;

interface ClimateSettingsSheetProps {
  device: YandexDevice | null;
  title: string;
  subtitle: string;
  preferencesKey: string;
  isOpen: boolean;
  onClose: () => void;
  onApply: (modeActions: YandexModeAction[], turnOn?: boolean) => Promise<void>;
  defaultToMidpoint?: boolean;
}

/** Climate (AC / thermostat) settings sheet shared by a single device and a group. */
export const ClimateSettingsSheet: React.FC<ClimateSettingsSheetProps> = ({
  device,
  title,
  subtitle,
  preferencesKey,
  isOpen,
  onClose,
  onApply,
  defaultToMidpoint = false,
}) => {
  const [thermostatMode, setThermostatMode] = useState('');
  const [swingMode, setSwingMode] = useState('');
  const [fanSpeed, setFanSpeed] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [temperature, setTemperature] = useState<number | null>(null);
  const [temperatureRange, setTemperatureRange] = useState<{ min: number; max: number; precision: number } | null>(null);
  const [preferencesReady, setPreferencesReady] = useState(false);

  const rangeCapability = device?.capabilities.find(
    (cap) => cap.type === 'devices.capabilities.range' && (cap.parameters as any)?.instance === 'temperature'
  );
  const thermostatCap = findModeCapability(device, 'thermostat');
  const swingCap = findModeCapability(device, 'swing');
  const fanSpeedCap = findModeCapability(device, 'fan_speed');
  const thermostatModes = getModes(thermostatCap);
  const swingModes = getModes(swingCap);
  const fanSpeedModes = getModes(fanSpeedCap);

  useEffect(() => {
    if (!isOpen) {
      setPreferencesReady(false);
      return;
    }
    setPreferencesReady(false);
    const saved = loadModalPreferences<{
      thermostatMode: string;
      swingMode: string;
      fanSpeed: string;
      temperature: number | null;
    }>(preferencesKey);

    const range = (rangeCapability?.parameters as any)?.range;
    if (range) {
      setTemperatureRange(range);
      const state = rangeCapability?.state?.value;
      const fallback = defaultToMidpoint
        ? Math.round((range.min + range.max) / 2)
        : typeof state === 'number' ? state : range.min;
      const value = typeof saved.temperature === 'number' ? saved.temperature : fallback;
      setTemperature(Math.min(range.max, Math.max(range.min, value)));
    } else {
      setTemperatureRange(null);
      setTemperature(null);
    }

    const pick = (modes: ModeOption[], savedValue: string, cap: YandexCapability | undefined) =>
      modes.some(mode => mode.value === savedValue) ? savedValue : getModeValue(cap);
    setThermostatMode(pick(thermostatModes, saved.thermostatMode, thermostatCap));
    setSwingMode(pick(swingModes, saved.swingMode, swingCap));
    setFanSpeed(pick(fanSpeedModes, saved.fanSpeed, fanSpeedCap));
    setPreferencesReady(true);
  }, [rangeCapability, isOpen, device, preferencesKey]);

  useEffect(() => {
    if (!isOpen || !preferencesReady) return;
    saveModalPreferences(preferencesKey, { thermostatMode, swingMode, fanSpeed, temperature });
  }, [isOpen, preferencesReady, preferencesKey, thermostatMode, swingMode, fanSpeed, temperature]);

  if (!isOpen) return null;

  const handleApply = async () => {
    const modeActions: YandexModeAction[] = [];
    if (thermostatCap && thermostatMode) {
      modeActions.push({ instance: 'thermostat', value: thermostatMode, type: 'devices.capabilities.mode' });
    }
    if (swingCap && swingMode) {
      modeActions.push({ instance: 'swing', value: swingMode, type: 'devices.capabilities.mode' });
    }
    if (fanSpeedCap && fanSpeed) {
      modeActions.push({ instance: 'fan_speed', value: fanSpeed, type: 'devices.capabilities.mode' });
    }
    if (rangeCapability && temperature !== null) {
      modeActions.push({ instance: 'temperature', value: temperature, type: 'devices.capabilities.range' });
    }
    if (modeActions.length === 0) return;

    setIsLoading(true);
    try {
      await onApply(modeActions, true);
    } catch (error) {
      console.error('Ошибка при применении настроек климата:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const mode = THERMOSTAT_MODES[thermostatMode] ?? { icon: Snowflake, color: '#0A84FF' };
  const ModeIcon = mode.icon;
  const modeName = thermostatModes.find(m => m.value === thermostatMode)?.name;
  const step = (direction: 1 | -1) => {
    if (!temperatureRange || temperature === null) return;
    const next = temperature + direction * (temperatureRange.precision || 1);
    setTemperature(Math.min(temperatureRange.max, Math.max(temperatureRange.min, Number(next.toFixed(2)))));
  };
  const arc = temperatureRange && temperature !== null && temperatureRange.max > temperatureRange.min
    ? (DIAL_ARC * (temperature - temperatureRange.min)) / (temperatureRange.max - temperatureRange.min)
    : 0;

  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      icon={<ModeIcon />}
      iconColor={mode.color}
      onClose={onClose}
      width={520}
      footer={<SheetActions onCancel={onClose} onConfirm={handleApply} loading={isLoading} />}
    >
      {temperatureRange && temperature !== null && (
        <div className="dial">
          <svg className="dial-svg" viewBox="0 0 240 240" aria-hidden="true">
            <circle cx="120" cy="120" r="96" className="dial-track" strokeDasharray={`${DIAL_ARC} ${DIAL_CIRCUMFERENCE}`} transform="rotate(135 120 120)" />
            <circle cx="120" cy="120" r="96" className="dial-progress" stroke={mode.color} strokeDasharray={`${arc} ${DIAL_CIRCUMFERENCE}`} transform="rotate(135 120 120)" />
          </svg>
          <div className="dial-readout">
            {modeName && <span className="dial-mode">{modeName}</span>}
            <span className="dial-value">{temperature}°</span>
            <span className="dial-range">{temperatureRange.min} – {temperatureRange.max} °C</span>
          </div>
          <div className="dial-buttons">
            <button type="button" className="icon-btn icon-btn-lg" onClick={() => step(-1)} aria-label="Уменьшить температуру"><Minus /></button>
            <button type="button" className="icon-btn icon-btn-lg" onClick={() => step(1)} aria-label="Увеличить температуру"><Plus /></button>
          </div>
        </div>
      )}

      {thermostatCap && thermostatModes.length > 0 && (
        <div>
          <SheetLabel>Режим термостата</SheetLabel>
          <OptionGrid
            ariaLabel="Режим термостата"
            columns={thermostatModes.length > 5 ? 3 : thermostatModes.length}
            value={thermostatMode}
            onChange={setThermostatMode}
            options={toChoiceOptions(thermostatModes, Object.fromEntries(Object.entries(THERMOSTAT_MODES).map(([k, v]) => [k, v.icon])), Settings)}
            selectedColor={value => THERMOSTAT_MODES[value]?.color}
          />
        </div>
      )}

      {fanSpeedCap && fanSpeedModes.length > 0 && (
        <div>
          <SheetLabel>Скорость вращения</SheetLabel>
          <OptionGrid
            ariaLabel="Скорость вращения"
            className="option-grid-compact"
            columns={Math.min(fanSpeedModes.length, 4)}
            value={fanSpeed}
            onChange={setFanSpeed}
            options={toChoiceOptions(fanSpeedModes, FAN_SPEED_ICONS, Settings)}
          />
        </div>
      )}

      {swingCap && swingModes.length > 0 && (
        <div>
          <SheetLabel>Вращение вентилятора</SheetLabel>
          <OptionGrid
            ariaLabel="Вращение вентилятора"
            className="option-grid-compact"
            columns={Math.min(swingModes.length, 4)}
            value={swingMode}
            onChange={setSwingMode}
            options={toChoiceOptions(swingModes, SWING_ICONS, RotateCcw)}
          />
        </div>
      )}
    </Sheet>
  );
};

interface ThermostatSettingsModalProps {
  device: YandexDevice;
  isOpen: boolean;
  onClose: () => void;
  onApply: (modeActions: YandexModeAction[], turnOn?: boolean) => Promise<void>;
}

export const ThermostatSettingsModal: React.FC<ThermostatSettingsModalProps> = ({ device, ...rest }) => (
  <ClimateSettingsSheet
    {...rest}
    device={device}
    title={device.name}
    subtitle="Настройки климата"
    preferencesKey={`dashboard:modal-preferences:climate:${device.id}`}
  />
);

interface GroupThermostatSettingsModalProps {
  group: YandexGroup;
  devices: YandexDevice[];
  isOpen: boolean;
  onClose: () => void;
  onApply: (modeActions: YandexModeAction[], turnOn?: boolean) => Promise<void>;
}

export const GroupThermostatSettingsModal: React.FC<GroupThermostatSettingsModalProps> = ({ group, devices, ...rest }) => {
  const groupDevices = devices.filter(d => group.devices.includes(d.id));
  return (
    <ClimateSettingsSheet
      {...rest}
      device={groupDevices[0] ?? null}
      title={group.name}
      subtitle={`Климат · группа из ${pluralize(groupDevices.length, ['устройства', 'устройств', 'устройств'])}`}
      preferencesKey={`dashboard:modal-preferences:group-climate:${group.id}`}
      defaultToMidpoint
    />
  );
};
