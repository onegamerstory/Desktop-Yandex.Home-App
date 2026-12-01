import React, { useState } from 'react';
import { YandexDevice } from '../../types/index';
import {
  getIconForDevice, getDeviceTint, isCameraDevice, isAlwaysOnDevice, isCameraPrivacyModeEnabled,
  hasDeviceSettings, isThermostatType, isFanType, extractSensorProperties, formatSensorProperty,
  SensorPropertyEntry, SensorDisplayConfig,
} from '../../constants';
import { getSensorInstanceIcon } from '../../constants/sensorProperties';
import { TileActions } from './TileActions';
import { Loader2, Mic, MicOff, Video, EyeOff } from 'lucide-react';
import { debugLog } from '../../utils/debugLog';

const loggedCameraCardIds = new Set<string>();

export interface DeviceCardProps {
  device: YandexDevice;
  onToggle: (id: string, currentState: boolean) => Promise<void>;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onOpenSettings?: (device: YandexDevice) => void;
  onOpenCameraStream?: (device: YandexDevice) => void;
  isEditMode?: boolean;
  iconHiddenState?: boolean;
  onToggleVisibility?: (id: string) => void;
  sensorDisplayConfig?: Record<string, SensorDisplayConfig>;
}

interface MicStatus {
  isOn: boolean;
  title: string;
}

/**
 * Microphone state of a camera. Only explicit microphone / hardware-mute properties count:
 * `camera_sw_mute` is the privacy shutter, not the mic.
 */
const getCameraMicStatus = (props: SensorPropertyEntry[]): MicStatus | null => {
  const hwMute = props.find(p => p.instance === 'camera_hw_mute');
  if (hwMute) {
    const value = String(hwMute.rawValue ?? '');
    const isMuted = value.includes('enabled') && !value.includes('disabled');
    return {
      isOn: !isMuted,
      title: isMuted
        ? 'Аппаратный микрофон выключен (кнопка на камере / настройки в приложении Дом)'
        : 'Аппаратный микрофон включен',
    };
  }
  const mic = props.find(p => {
    const id = p.instance.toLowerCase();
    if (id === 'camera_hw_mute' || id.includes('camera_sw')) return false;
    return id === 'mic' || id.endsWith('_mic') || id.includes('microphone');
  });
  if (!mic) return null;
  const value = String(mic.rawValue ?? '');
  const isOn = value === 'on' || value === 'true' || value.includes('unmuted');
  return { isOn, title: isOn ? 'Микрофон включен' : 'Микрофон выключен' };
};

/** Camera status as icons: live / privacy + microphone. */
const CameraStatus: React.FC<{ privacyOn: boolean; mic: MicStatus | null }> = ({ privacyOn, mic }) => (
  <span className="tile-status-icons">
    {privacyOn ? (
      <span className="status-icon is-warning" title="Режим приватности включён" aria-label="Режим приватности включён"><EyeOff /></span>
    ) : (
      <span className="status-icon is-live" title="Нажмите для просмотра" aria-label="Нажмите для просмотра"><Video /></span>
    )}
    {mic && (
      <span className={`status-icon ${mic.isOn ? 'is-ok' : 'is-off'}`} title={mic.title} aria-label={mic.title}>
        {mic.isOn ? <Mic /> : <MicOff />}
      </span>
    )}
  </span>
);

export const DeviceCard: React.FC<DeviceCardProps> = ({ device, onToggle, isFavorite, onToggleFavorite, onOpenSettings, onOpenCameraStream, isEditMode = false, iconHiddenState = false, onToggleVisibility }) => {
  const [loading, setLoading] = useState(false);

  const isCamera = isCameraDevice(device);
  const onOffCapability = device.capabilities.find(c => c.type === 'devices.capabilities.on_off');
  const isToggleable = !!onOffCapability;
  const isOn = onOffCapability?.state?.value === true;
  const isActive = (isToggleable && isOn) || isCamera || (!isToggleable && isAlwaysOnDevice(device));
  const canOpenSettings = hasDeviceSettings(device.type) && !!onOpenSettings;
  const openCamera = isCamera && onOpenCameraStream ? () => onOpenCameraStream(device) : undefined;

  const properties = extractSensorProperties(device);
  const climate = ['temperature', 'humidity']
    .map(instance => properties.find(p => p.instance === instance && p.type === 'devices.properties.float'))
    .filter((p): p is SensorPropertyEntry => p !== undefined);
  const privacyOn = isCamera && isCameraPrivacyModeEnabled(device);
  const mic = isCamera ? getCameraMicStatus(properties) : null;

  if (isCamera && !loggedCameraCardIds.has(device.id)) {
    loggedCameraCardIds.add(device.id);
    debugLog('camera', 'device card status', {
      id: device.id,
      name: device.name,
      properties: properties.map(p => ({ instance: p.instance, value: p.rawValue })),
      capabilities: device.capabilities.map((c: any) => ({ type: c?.type, instance: c?.parameters?.instance ?? c?.state?.instance, value: c?.state?.value })),
      mic,
      privacyOn,
    });
  }

  const status: React.ReactNode = loading ? 'Обновление...'
    : isCamera ? <CameraStatus privacyOn={privacyOn} mic={mic} />
    : climate.length > 0 ? climate.map(prop => (
      <span key={prop.instance} className="tile-status-part">{getSensorInstanceIcon(prop.instance)}{formatSensorProperty(prop)}</span>
    ))
    : isToggleable ? (isOn ? 'Включено' : 'Отключено')
    : properties[0] ? formatSensorProperty(properties[0])
    : '';

  const handleClick = async () => {
    if (openCamera) { openCamera(); return; }
    if (!isToggleable || loading) return;
    setLoading(true);
    try { await onToggle(device.id, isOn); }
    catch (err) { console.error(err); }
    finally { setLoading(false); }
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    const action = openCamera ?? (canOpenSettings ? () => onOpenSettings!(device) : undefined);
    if (!action) return;
    e.preventDefault();
    e.stopPropagation();
    action();
  };

  return (
    <div
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className={`tile ${isActive ? 'is-on' : ''} ${isEditMode && iconHiddenState ? 'is-hidden' : ''}`}
    >
      <div className="tile-icon" style={isActive ? { background: getDeviceTint(device.type) } : undefined}>
        {loading ? <Loader2 className="animate-spin" /> : getIconForDevice(device.type)}
      </div>
      <div className="tile-text">
        <div className="tile-name">{device.name}</div>
        {status !== '' && <div className="tile-status">{status}</div>}
      </div>
      <TileActions
        isFavorite={isFavorite}
        onToggleFavorite={() => onToggleFavorite(device.id)}
        onOpenSettings={canOpenSettings ? () => onOpenSettings!(device) : undefined}
        settingsTitle={isThermostatType(device.type) ? 'Настройки климата' : isFanType(device.type) ? 'Настройки вентилятора' : 'Настройки яркости'}
        onToggleVisibility={isEditMode && onToggleVisibility ? () => onToggleVisibility(`device_${device.id}`) : undefined}
        isHidden={iconHiddenState}
      />
    </div>
  );
};
