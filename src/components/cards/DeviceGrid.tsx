import React from 'react';
import { YandexDevice } from '../../types/index';
import { isSensorDevice } from '../../constants';

interface DeviceGridProps {
  devices: YandexDevice[];
  renderDevice: (device: YandexDevice) => React.ReactNode;
}

/** Device tiles of a room: sensors (taller tiles) go first on their own row(s), then everything else. */
export const DeviceGrid: React.FC<DeviceGridProps> = ({ devices, renderDevice }) => {
  const sensors = devices.filter(isSensorDevice);
  const others = devices.filter(device => !isSensorDevice(device));
  return (
    <>
      {sensors.length > 0 && <div className="device-grid">{sensors.map(renderDevice)}</div>}
      {others.length > 0 && <div className="device-grid">{others.map(renderDevice)}</div>}
    </>
  );
};
