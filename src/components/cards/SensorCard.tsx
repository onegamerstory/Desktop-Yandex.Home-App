import React from 'react';
import { getIconForDevice, getDeviceTint } from '../../constants';
import {
  extractSensorProperties,
  formatSensorProperty,
  getSensorInstanceIcon,
  pickDisplayedProperties,
  SensorPropertyEntry,
} from '../../constants/sensorProperties';
import { YandexDevice } from '../../types/index';
import { DeviceCardProps } from './DeviceCard';
import { TileActions } from './TileActions';

interface SensorTileBodyProps {
  device: YandexDevice;
  primary?: SensorPropertyEntry;
  secondary: SensorPropertyEntry[];
  actions?: React.ReactNode;
}

/**
 * Content of a sensor tile: icon · name + secondary values · actions, big primary value below.
 * Also used for the live preview in the sensor settings sheet.
 */
export const SensorTileBody: React.FC<SensorTileBodyProps> = ({ device, primary, secondary, actions }) => (
  <>
    <div className="tile-row">
      <div className="tile-icon" style={{ background: getDeviceTint(device.type) }}>
        {getIconForDevice(device.type)}
      </div>
      <div className="tile-text">
        <div className="tile-name">{device.name}</div>
        {secondary.length > 0 && (
          <div className="tile-status">
            {secondary.map(prop => (
              <span key={prop.index} className="tile-status-part">
                {getSensorInstanceIcon(prop.instance)}
                {formatSensorProperty(prop)}
              </span>
            ))}
          </div>
        )}
      </div>
      {actions}
    </div>
    {primary && (
      <div className="tile-value">
        {getSensorInstanceIcon(primary.instance)}
        {formatSensorProperty(primary)}
      </div>
    )}
  </>
);

export const SensorCard: React.FC<DeviceCardProps> = ({
  device,
  isFavorite,
  onToggleFavorite,
  onOpenSettings,
  isEditMode = false,
  iconHiddenState = false,
  onToggleVisibility,
  sensorDisplayConfig,
}) => {
  const { primary, secondary } = pickDisplayedProperties(extractSensorProperties(device), sensorDisplayConfig?.[device.id]);
  const openSettings = onOpenSettings ? () => onOpenSettings(device) : undefined;

  return (
    <div
      onClick={openSettings}
      onContextMenu={e => {
        if (!openSettings) return;
        e.preventDefault();
        e.stopPropagation();
        openSettings();
      }}
      className={`tile tile--sensor is-on ${isEditMode && iconHiddenState ? 'is-hidden' : ''}`}
    >
      <SensorTileBody
        device={device}
        primary={primary}
        secondary={secondary}
        actions={
          <TileActions
            isFavorite={isFavorite}
            onToggleFavorite={() => onToggleFavorite(device.id)}
            onOpenSettings={openSettings}
            settingsTitle="Настройки отображения"
            onToggleVisibility={isEditMode && onToggleVisibility ? () => onToggleVisibility(`device_${device.id}`) : undefined}
            isHidden={iconHiddenState}
          />
        }
      />
    </div>
  );
};
