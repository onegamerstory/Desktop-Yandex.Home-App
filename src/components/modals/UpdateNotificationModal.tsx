import React, { useState } from 'react';
import { Download, ArrowRight } from 'lucide-react';
import { ToggleSwitch } from '../ToggleSwitch';
import { getCheckUpdatesOnStartup, setCheckUpdatesOnStartup } from '../../utils/updateSettings';
import { UpdateDownloadAction } from './UpdateDownloadAction';
import { Sheet } from '../ui/Sheet';

interface UpdateNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentVersion: string;
  latestVersion: string;
  releaseDate: string;
}

export const UpdateNotificationModal: React.FC<UpdateNotificationModalProps> = ({
  isOpen,
  onClose,
  currentVersion,
  latestVersion,
  releaseDate,
}) => {
  const [checkOnStartup, setCheckOnStartup] = useState(getCheckUpdatesOnStartup);

  if (!isOpen) return null;

  return (
    <Sheet
      title="Обновление доступно"
      subtitle={`Выпущено: ${releaseDate}`}
      icon={<Download />}
      iconColor="#30D158"
      onClose={onClose}
      width={440}
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Позже</button>
          <UpdateDownloadAction version={latestVersion} className="btn btn-primary" />
        </>
      }
    >
      <div className="version-compare">
        <div>
          <span className="setting-row-sub">Текущая версия</span>
          <strong>v{currentVersion}</strong>
        </div>
        <ArrowRight aria-hidden="true" />
        <div>
          <span className="setting-row-sub">Новая версия</span>
          <strong className="is-new">{latestVersion}</strong>
        </div>
      </div>
      <p className="sheet-text">
        Рекомендуется обновиться для получения последних функций и исправлений ошибок.
      </p>
      <ToggleSwitch
        checked={checkOnStartup}
        onChange={(enabled) => {
          setCheckOnStartup(enabled);
          setCheckUpdatesOnStartup(enabled);
        }}
        label="Проверять наличие обновлений при запуске"
      />
    </Sheet>
  );
};
