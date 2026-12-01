import React, { useState, useEffect } from 'react';
import { YandexDevice } from '../../types/index';
import type { SensorDisplayConfig } from '../../constants/sensors';
import { getIconForDevice, getDeviceTint } from '../../constants';
import {
  extractSensorProperties,
  formatSensorProperty,
  getSensorInstanceIcon,
  getSensorInstanceLabel,
} from '../../constants/sensorProperties';
import { Sheet, SheetActions } from '../ui/Sheet';
import { SensorTileBody } from '../cards/SensorCard';

export type { SensorDisplayConfig } from '../../constants/sensors';

interface SensorSettingsModalProps {
  device: YandexDevice;
  isOpen: boolean;
  onClose: () => void;
  onSave: (deviceId: string, config: SensorDisplayConfig) => void;
  initialConfig?: SensorDisplayConfig | null;
}

type Role = 'none' | 'secondary' | 'primary';

const ROLE_OPTIONS: Array<{ value: Role; label: string }> = [
  { value: 'none', label: 'Скрыто' },
  { value: 'secondary', label: 'Доп.' },
  { value: 'primary', label: 'Основное' },
];

const MAX_SECONDARY = 2;

export const SensorSettingsModal: React.FC<SensorSettingsModalProps> = ({
  device,
  isOpen,
  onClose,
  onSave,
  initialConfig,
}) => {
  const allProperties = extractSensorProperties(device);

  const [primaryIndex, setPrimaryIndex] = useState<number | null>(null);
  const [secondaryIndexes, setSecondaryIndexes] = useState<number[]>([]);

  // Initialize state when modal opens
  useEffect(() => {
    if (!isOpen) return;

    if (initialConfig && allProperties.some(p => p.index === initialConfig.primaryIndex)) {
      setPrimaryIndex(initialConfig.primaryIndex);
      const validSecondary = initialConfig.secondaryIndexes.filter(
        idx => idx !== initialConfig.primaryIndex && allProperties.some(p => p.index === idx)
      );
      setSecondaryIndexes(validSecondary.slice(0, MAX_SECONDARY));
    } else if (allProperties.length > 0) {
      // Default: last property as primary, first up to 2 as secondary
      const lastIdx = allProperties[allProperties.length - 1].index;
      setPrimaryIndex(lastIdx);
      setSecondaryIndexes(allProperties.filter(p => p.index !== lastIdx).slice(0, MAX_SECONDARY).map(p => p.index));
    }
  }, [isOpen, device.id]);

  const roleOf = (index: number): Role =>
    primaryIndex === index ? 'primary' : secondaryIndexes.includes(index) ? 'secondary' : 'none';

  const setRole = (index: number, role: Role) => {
    if (primaryIndex === index && role !== 'primary') setPrimaryIndex(null);
    if (role === 'primary') setPrimaryIndex(index);
    setSecondaryIndexes(prev => {
      const rest = prev.filter(i => i !== index);
      // A new secondary value pushes out the oldest one when the limit is reached.
      return role === 'secondary' ? [...rest, index].slice(-MAX_SECONDARY) : rest;
    });
  };

  const isValid = primaryIndex !== null && !secondaryIndexes.includes(primaryIndex);

  const handleSave = () => {
    if (!isValid || primaryIndex === null) return;
    onSave(device.id, { primaryIndex, secondaryIndexes });
    onClose();
  };

  if (!isOpen) return null;

  const primary = allProperties.find(p => p.index === primaryIndex);
  const secondary = secondaryIndexes
    .map(idx => allProperties.find(p => p.index === idx))
    .filter((p): p is NonNullable<typeof p> => p !== undefined);
  const tint = getDeviceTint(device.type);

  return (
    <Sheet
      title={device.name}
      subtitle="Настройки отображения на карточке"
      icon={getIconForDevice(device.type)}
      iconColor={tint}
      onClose={onClose}
      width={560}
      footer={<SheetActions onCancel={onClose} onConfirm={handleSave} confirmLabel="Сохранить" disabled={!isValid} />}
    >
      {allProperties.length === 0 ? (
        <p className="sheet-empty">У этого датчика нет доступных свойств для отображения.</p>
      ) : (
        <>
          <div className="sensor-preview">
            <div className="tile tile--sensor is-on sensor-preview-tile" aria-label="Предпросмотр карточки">
              <SensorTileBody device={device} primary={primary} secondary={secondary} />
            </div>
            <p className="sheet-text">
              Одно <b>основное</b> показание крупно внизу карточки и до двух <b>дополнительных</b> в верхней строке.
            </p>
          </div>

          <div className="setting-list">
            {allProperties.map(prop => {
              const role = roleOf(prop.index);
              return (
                <div key={prop.index} className="setting-row is-static">
                  <span className="chip-icon chip-icon-lg" style={{ background: role === 'none' ? 'var(--icon-off)' : tint }}>
                    {getSensorInstanceIcon(prop.instance)}
                  </span>
                  <span className="setting-row-text">
                    <span className="setting-row-title">{getSensorInstanceLabel(prop.instance)}</span>
                    <span className="setting-row-sub">{formatSensorProperty(prop)}</span>
                  </span>
                  <div className="segmented segmented-sm" role="radiogroup" aria-label={`Показ: ${getSensorInstanceLabel(prop.instance)}`}>
                    {ROLE_OPTIONS.map(option => (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={role === option.value}
                        className={`segment ${role === option.value ? 'is-selected' : ''} ${option.value === 'primary' ? 'segment-accent' : ''}`}
                        onClick={() => setRole(prop.index, option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </Sheet>
  );
};
