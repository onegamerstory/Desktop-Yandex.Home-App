import React, { useState, useEffect, useRef } from 'react';
import { YandexDevice, YandexGroup } from '../../types/index';
import { Check, Fan, Rotate3d, Settings } from 'lucide-react';
import { loadModalPreferences, saveModalPreferences } from '../../utils/modalPreferences';
import { pluralize } from '../../utils/dataUtils';
import { ToggleSwitch } from '../ToggleSwitch';
import { Sheet, SheetActions, SheetLabel } from '../ui/Sheet';
import { FAN_SPEED_ICONS, findModeCapability, getModes, getModeValue } from './ThermostatSettingsModal';
import { getOnOffCapability, isPoweredOn } from '../../constants/deviceTypes';

type FanAction = { instance: string; value: any; type?: string };

interface FanSettingsSheetProps {
  device: YandexDevice | null;
  title: string;
  subtitle: string;
  preferencesKey: string;
  isOpen: boolean;
  onClose: () => void;
  onApply: (modeActions: FanAction[], turnOn?: boolean) => Promise<void>;
}

/** Fan settings sheet shared by a single fan and a group of fans. */
export const FanSettingsSheet: React.FC<FanSettingsSheetProps> = ({
  device,
  title,
  subtitle,
  preferencesKey,
  isOpen,
  onClose,
  onApply,
}) => {
  const [fanSpeed, setFanSpeed] = useState('');
  const [oscillation, setOscillation] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const isApplyingRef = useRef(false);

  const fanSpeedCap = findModeCapability(device, 'fan_speed');
  const fanSpeedModes = getModes(fanSpeedCap);
  const oscillationCapability = device?.capabilities.find(
    (cap) => cap.type === 'devices.capabilities.toggle' && (cap.parameters as any)?.instance === 'oscillation'
  );
  const getCurrentOscillation = (): boolean => ((oscillationCapability?.state as any)?.value as boolean) ?? false;

  useEffect(() => {
    if (!isOpen) {
      setPreferencesReady(false);
      return;
    }
    setPreferencesReady(false);
    const saved = loadModalPreferences<{ fanSpeed: string; oscillation: boolean }>(preferencesKey);
    setFanSpeed(
      saved.fanSpeed && fanSpeedModes.some(mode => mode.value === saved.fanSpeed)
        ? saved.fanSpeed
        : getModeValue(fanSpeedCap)
    );
    setOscillation(typeof saved.oscillation === 'boolean' ? saved.oscillation : getCurrentOscillation());
    setPreferencesReady(true);
  }, [isOpen, device, preferencesKey]);

  useEffect(() => {
    if (!isOpen || !preferencesReady) return;
    saveModalPreferences(preferencesKey, { fanSpeed, oscillation });
  }, [isOpen, preferencesReady, preferencesKey, fanSpeed, oscillation]);

  if (!isOpen) return null;

  const handleApply = async () => {
    // Предотвращаем двойной клик
    if (isApplyingRef.current) return;

    const modeActions: FanAction[] = [];
    // Отправляем только измененные параметры
    if (fanSpeedCap && fanSpeed && fanSpeed !== getModeValue(fanSpeedCap)) {
      modeActions.push({ instance: 'fan_speed', value: fanSpeed });
    }
    if (oscillationCapability && oscillation !== getCurrentOscillation()) {
      modeActions.push({ instance: 'oscillation', value: oscillation, type: 'devices.capabilities.toggle' });
    }
    if (modeActions.length === 0) return;

    // Включаем устройство только если оно выключено
    // Devices without on_off are treated as always on
    const isDeviceOn = device && getOnOffCapability(device) ? isPoweredOn(device) : true;

    isApplyingRef.current = true;
    setIsLoading(true);
    try {
      await onApply(modeActions, !isDeviceOn);
      onClose();
    } catch (error) {
      console.error('Ошибка при применении настроек вентилятора:', error);
    } finally {
      setIsLoading(false);
      isApplyingRef.current = false;
    }
  };

  // Speed levels for the vertical pill (bottom → top); "auto" is shown as a fully filled pill.
  const levels = fanSpeedModes.filter(mode => mode.value !== 'auto');
  const isAuto = fanSpeed === 'auto';
  const selectedLevel = levels.findIndex(mode => mode.value === fanSpeed);
  const selectedName = fanSpeedModes.find(mode => mode.value === fanSpeed)?.name || '—';
  // List mirrors the pill: "auto" on top, then from the fastest (top) to the slowest (bottom).
  const listModes = [...fanSpeedModes.filter(mode => mode.value === 'auto'), ...[...levels].reverse()];

  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      icon={<Fan className="spin-slow" />}
      iconColor="#30B0C7"
      onClose={onClose}
      footer={<SheetActions onCancel={onClose} onConfirm={handleApply} loading={isLoading} />}
    >
      {fanSpeedCap && fanSpeedModes.length > 0 && (
        <div className="fan-layout">
          {levels.length > 0 && (
            <div className="vpill-wrap">
              <div className="vpill fan-levels" role="radiogroup" aria-label="Скорость">
                {levels.map((mode, index) => (
                  <button
                    key={mode.value}
                    type="button"
                    role="radio"
                    aria-checked={fanSpeed === mode.value}
                    aria-label={mode.name || mode.value}
                    title={mode.name || mode.value}
                    className={`fan-level ${isAuto || index <= selectedLevel ? 'is-filled' : ''}`}
                    onClick={() => setFanSpeed(mode.value)}
                  />
                ))}
              </div>
              <span className="vpill-caption">{selectedName}</span>
            </div>
          )}
          <div className="fan-speeds">
            <SheetLabel>Скорость вращения</SheetLabel>
            {listModes.map(mode => {
              const Icon = FAN_SPEED_ICONS[mode.value] ?? Settings;
              const isSelected = fanSpeed === mode.value;
              return (
                <button
                  key={mode.value}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  className={`setting-row fan-speed ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setFanSpeed(mode.value)}
                >
                  <Icon className="setting-row-icon" />
                  <span className="setting-row-title">{mode.name || mode.value}</span>
                  {isSelected && <Check className="fan-speed-check" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {oscillationCapability && (
        <ToggleSwitch
          checked={oscillation}
          onChange={setOscillation}
          label={<><Rotate3d className="setting-row-icon" />Вращение вентилятора</>}
          description={oscillation ? 'Корпус поворачивается' : 'Выключено'}
        />
      )}
    </Sheet>
  );
};

interface FanSettingsModalProps {
  device: YandexDevice;
  isOpen: boolean;
  onClose: () => void;
  onApply: (modeActions: FanAction[], turnOn?: boolean) => Promise<void>;
}

export const FanSettingsModal: React.FC<FanSettingsModalProps> = ({ device, ...rest }) => (
  <FanSettingsSheet
    {...rest}
    device={device}
    title={device.name}
    subtitle="Настройки вентилятора"
    preferencesKey={`dashboard:modal-preferences:fan:${device.id}`}
  />
);

interface GroupFanSettingsModalProps {
  group: YandexGroup;
  devices: YandexDevice[];
  isOpen: boolean;
  onClose: () => void;
  onApply: (modeActions: FanAction[], turnOn?: boolean) => Promise<void>;
}

export const GroupFanSettingsModal: React.FC<GroupFanSettingsModalProps> = ({ group, devices, ...rest }) => {
  const groupDevices = devices.filter(d => group.devices.includes(d.id));
  return (
    <FanSettingsSheet
      {...rest}
      device={groupDevices[0] ?? null}
      title={group.name}
      subtitle={`Вентиляторы · группа из ${pluralize(groupDevices.length, ['устройства', 'устройств', 'устройств'])}`}
      preferencesKey={`dashboard:modal-preferences:group-fan:${group.id}`}
    />
  );
};
