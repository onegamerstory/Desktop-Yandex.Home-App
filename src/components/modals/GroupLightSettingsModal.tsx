import React from 'react';
import { YandexGroup, YandexDevice } from '../../types/index';
import { pluralize } from '../../utils/dataUtils';
import { LightSettingsSheet, LightSettings } from './BrightnessSettingsModal';

interface GroupLightSettingsModalProps {
  group: YandexGroup;
  devices: YandexDevice[];
  isOpen: boolean;
  onClose: () => void;
  onApply: (settings: LightSettings) => Promise<void>;
}

export const GroupLightSettingsModal: React.FC<GroupLightSettingsModalProps> = ({ group, devices, isOpen, onClose, onApply }) => {
  const groupDevices = devices.filter(d => group.devices.includes(d.id));
  return (
    <LightSettingsSheet
      device={groupDevices[0] ?? null}
      title={group.name}
      subtitle={`Группа · ${pluralize(groupDevices.length, ['устройство', 'устройства', 'устройств'])}`}
      preferencesKey={`dashboard:modal-preferences:group-light:${group.id}`}
      isOpen={isOpen}
      onClose={onClose}
      onApply={onApply}
      defaultToMidpoint
    />
  );
};
