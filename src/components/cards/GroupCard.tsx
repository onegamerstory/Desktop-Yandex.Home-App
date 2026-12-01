import React, { useState, useMemo } from 'react';
import { YandexGroup, YandexDevice } from '../../types/index';
import { DeviceCardAdapter } from './DeviceCardAdapter';
import { isLightDevice, isThermostatType, isFanType } from '../../constants';
import type { SensorDisplayConfig } from '../../constants';
import { Loader2, Power, ChevronDown, Settings, Star, LayoutGrid } from 'lucide-react';


interface GroupCardProps {
  group: YandexGroup;
  devices: YandexDevice[];
  onToggleGroup: (id: string, currentState: boolean) => Promise<void>;
  onToggleDevice: (id: string, currentState: boolean) => Promise<void>;
  favoriteDeviceIds: string[];
  onToggleDeviceFavorite: (id: string) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  onOpenSettings?: (device: YandexDevice) => void;
  onOpenCameraStream?: (device: YandexDevice) => void;
  sensorDisplayConfig?: Record<string, SensorDisplayConfig>;
  onOpenGroupSettings?: (group: YandexGroup) => void;
  isEditMode?: boolean;
  getEffectiveHidden?: (cardId: string) => boolean;
  getIconHiddenState?: (cardId: string) => boolean;
  onToggleDeviceVisibility?: (id: string) => void;
}

export const GroupCard: React.FC<GroupCardProps> = ({
  group,
  devices,
  onToggleGroup,
  onToggleDevice,
  favoriteDeviceIds,
  onToggleDeviceFavorite,
  isFavorite = false,
  onToggleFavorite,
  onOpenSettings,
  onOpenCameraStream,
  sensorDisplayConfig,
  onOpenGroupSettings,
  isEditMode = false,
  getEffectiveHidden = (_cardId: string) => false,
  getIconHiddenState = (_cardId: string) => false,
  onToggleDeviceVisibility,
}) => {
  const [loading, setLoading] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  const groupDevices = useMemo(() => {
    return devices.filter(d => group.devices.includes(d.id));
  }, [devices, group.devices]);

  const groupInfo = useMemo(() => {
    if (groupDevices.length === 0) {
      return {
        isLightGroup: false,
        isThermostatGroup: false,
        isFanGroup: false,
        groupIsOn: false,
        hasOnOffCapability: group.capabilities.some(c => c.type === 'devices.capabilities.on_off'),
        visibleDevices: [] as YandexDevice[],
      };
    }

    let isLight = true, isThermostat = true, isFan = true;
    let onCount = 0, totalOnOff = 0;

    for (const d of groupDevices) {
      if (!isLightDevice(d.type)) isLight = false;
      if (!isThermostatType(d.type)) isThermostat = false;
      if (!isFanType(d.type)) isFan = false;
      const onOffCap = d.capabilities.find(c => c.type === 'devices.capabilities.on_off');
      if (onOffCap) {
        totalOnOff++;
        if (onOffCap.state?.value === true) onCount++;
      }
    }

    const onOffCap = group.capabilities.find(c => c.type === 'devices.capabilities.on_off');

    return {
      isLightGroup: isLight,
      isThermostatGroup: isThermostat,
      isFanGroup: isFan,
      groupIsOn: totalOnOff > 0 && onCount === totalOnOff,
      hasOnOffCapability: !!onOffCap,
      visibleDevices: groupDevices.filter(d => !getEffectiveHidden(`device_${d.id}`)),
    };
  }, [groupDevices, group.capabilities, getEffectiveHidden]);

  const handleToggleGroup = async () => {
    if (!groupInfo.hasOnOffCapability || loading) return;
    setLoading(true);
    try { await onToggleGroup(group.id, groupInfo.groupIsOn); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const isHidden = isEditMode && getIconHiddenState(`group_${group.id}`);
  const hasGroupSettings = (groupInfo.isLightGroup || groupInfo.isThermostatGroup || groupInfo.isFanGroup) && !!onOpenGroupSettings;

  return (
    <div className={`group-panel ${groupInfo.groupIsOn ? 'is-on' : ''} ${isHidden ? 'is-hidden' : ''}`}>
      <div className="group-header">
        <button type="button" className="group-title" onClick={() => setIsCollapsed(!isCollapsed)} aria-expanded={!isCollapsed}>
          <span className="chip-icon" style={{ background: '#5E5CE6' }}><LayoutGrid /></span>
          <h3>{group.name}</h3>
          <span className="count-badge">{groupDevices.length}</span>
          <ChevronDown className={`chevron ${isCollapsed ? 'is-collapsed' : ''}`} />
        </button>
        <div className="group-actions">
          {onToggleFavorite && (
            <button
              type="button"
              className={`tile-act is-visible ${isFavorite ? 'is-fav' : ''}`}
              onClick={() => onToggleFavorite(group.id)}
              title={isFavorite ? 'Убрать из избранного' : 'В избранное'}
              aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            >
              <Star fill={isFavorite ? 'currentColor' : 'none'} />
            </button>
          )}
          {hasGroupSettings && (
            <button type="button" className="tile-act is-visible" onClick={() => onOpenGroupSettings!(group)} title="Настройки" aria-label="Настройки группы">
              <Settings />
            </button>
          )}
          {groupInfo.hasOnOffCapability && (
            <button
              type="button"
              onClick={handleToggleGroup}
              disabled={loading}
              className={`power-btn ${groupInfo.groupIsOn ? 'is-on' : ''}`}
              title={groupInfo.groupIsOn ? 'Выключить' : 'Включить'}
              aria-label={groupInfo.groupIsOn ? 'Выключить группу' : 'Включить группу'}
            >
              {loading ? <Loader2 className="animate-spin" /> : <Power />}
            </button>
          )}
        </div>
      </div>

      {!isCollapsed && groupDevices.length > 0 && (
        groupInfo.visibleDevices.length > 0 ? (
          <div className="device-grid">
            {groupInfo.visibleDevices.map(device => (
              <DeviceCardAdapter key={device.id} device={device} onToggle={onToggleDevice} isFavorite={favoriteDeviceIds.includes(device.id)} onToggleFavorite={onToggleDeviceFavorite} onOpenSettings={onOpenSettings} onOpenCameraStream={onOpenCameraStream} sensorDisplayConfig={sensorDisplayConfig} isEditMode={isEditMode} iconHiddenState={getIconHiddenState(`device_${device.id}`)} onToggleVisibility={() => onToggleDeviceVisibility?.(`device_${device.id}`)} />
            ))}
          </div>
        ) : (
          <p className="panel-note">Все устройства в этой группе скрыты</p>
        )
      )}

      {groupDevices.length === 0 && <p className="panel-note">В этой группе нет устройств</p>}
    </div>
  );
};
