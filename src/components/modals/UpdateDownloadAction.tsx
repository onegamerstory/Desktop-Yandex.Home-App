import React, { useState } from 'react';
import { Download, FolderOpen } from 'lucide-react';
import { Sheet } from '../ui/Sheet';
import type { DownloadedUpdate, UpdateDownloadProgress } from '../../types/electron-api';

interface UpdateDownloadActionProps {
  version: string;
  className: string;
}

const getUpdateInstructions = (update: DownloadedUpdate) => {
  if (update.platform === 'win32' && update.canAutoInstall) {
    return {
      title: 'Обновление готово к установке',
      message: 'После подтверждения приложение закроется и запустится установщик. Следуйте его инструкциям, чтобы завершить обновление.',
      action: 'Установить обновление',
    };
  }

  if (update.platform === 'darwin') {
    return {
      title: 'Обновление скачано',
      message: String.raw`Автоматическая установка на macOS не поддерживается для неподписанного приложения. Откройте скачанный DMG, замените приложение в папке «Программы» и выполните в Терминале: xattr -d com.apple.quarantine /Applications/Yandex\ Smart\ Home\ Control.app`,
      action: null,
    };
  }

  if (update.platform === 'linux' && update.isAppImage && update.canAutoInstall) {
    return {
      title: 'Обновление готово к установке',
      message: 'После подтверждения приложение закроется, новый AppImage заменит текущий файл, а приложение запустится снова. Для этого папка с приложением должна быть доступна для записи.',
      action: 'Установить обновление',
    };
  }

  if (update.platform === 'win32') {
    return {
      title: 'Обновление скачано',
      message: 'Автоматическая установка недоступна для этой сборки приложения. Запустите скачанный установщик вручную.',
      action: null,
    };
  }

  return {
    title: 'Обновление скачано',
    message: update.fileName.toLowerCase().endsWith('.appimage')
      ? 'Автоматическая установка поддерживается только для AppImage. Если приложение установлено из deb или rpm, скачанный AppImage не заменит системный пакет — обновите его вручную подходящим пакетом.'
      : 'Системный пакет скачан. Для установки откройте файл и подтвердите запрос прав администратора. Затем закройте приложение и дождитесь завершения установки.',
    action: null,
  };
};

export const UpdateDownloadAction: React.FC<UpdateDownloadActionProps> = ({ version, className }) => {
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<UpdateDownloadProgress | null>(null);
  const [downloadedUpdate, setDownloadedUpdate] = useState<DownloadedUpdate | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isInstalling, setIsInstalling] = useState(false);
  const [isShowingDownloadedUpdate, setIsShowingDownloadedUpdate] = useState(false);

  const downloadUpdate = async () => {
    setError(null);
    setDownloadProgress(null);
    setIsDownloading(true);
    const requestId = window.crypto.randomUUID();
    const unsubscribe = window.api.onUpdateDownloadProgress(requestId, setDownloadProgress);
    try {
      setDownloadedUpdate(await window.api.downloadLatestUpdate(version, requestId));
    } catch (downloadError) {
      console.error('Не удалось скачать обновление', downloadError);
      setError(downloadError instanceof Error ? downloadError.message : 'Не удалось скачать обновление.');
    } finally {
      unsubscribe();
      setIsDownloading(false);
    }
  };

  const downloadLabel = !isDownloading
    ? 'Скачать'
    : downloadProgress && downloadProgress.percent !== null
      ? `Скачивание… ${downloadProgress.percent}%`
      : downloadProgress
        ? `Скачивание… ${(downloadProgress.downloadedBytes / (1024 * 1024)).toFixed(1)} МБ`
        : 'Подготовка скачивания…';

  const installUpdate = async () => {
    setError(null);
    setIsInstalling(true);
    try {
      if (!downloadedUpdate) throw new Error('Сначала скачайте файл обновления.');
      await window.api.installDownloadedUpdate(downloadedUpdate.id);
    } catch (installError) {
      console.error('Не удалось установить обновление', installError);
      setError(installError instanceof Error ? installError.message : 'Не удалось установить обновление.');
    } finally {
      setIsInstalling(false);
    }
  };

  const showDownloadedUpdate = async () => {
    setError(null);
    setIsShowingDownloadedUpdate(true);
    try {
      if (!downloadedUpdate) throw new Error('Сначала скачайте файл обновления.');
      await window.api.showDownloadedUpdate(downloadedUpdate.id);
    } catch (showError) {
      console.error('Не удалось открыть папку с обновлением', showError);
      setError(showError instanceof Error ? showError.message : 'Не удалось открыть папку с обновлением.');
    } finally {
      setIsShowingDownloadedUpdate(false);
    }
  };

  const instructions = downloadedUpdate ? getUpdateInstructions(downloadedUpdate) : null;
  const dismiss = () => {
    setDownloadedUpdate(null);
    setError(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={downloadUpdate}
        disabled={isDownloading}
        aria-live="polite"
        className={className}
      >
        <Download className="h-4 w-4" />
        {downloadLabel}
      </button>

      {(downloadedUpdate || error) && (
        <Sheet
          title={instructions?.title || 'Не удалось скачать обновление'}
          icon={<Download />}
          iconColor={error ? '#FF453A' : '#30D158'}
          onClose={dismiss}
          footer={
            <>
              <button type="button" className="btn" onClick={dismiss}>
                {instructions?.action ? 'Позже' : 'Понятно'}
              </button>
              {instructions?.action && (
                <button type="button" className="btn btn-primary" onClick={installUpdate} disabled={isInstalling}>
                  {isInstalling ? 'Подготовка…' : instructions.action}
                </button>
              )}
              {error && !downloadedUpdate && (
                <button type="button" className="btn btn-primary" onClick={downloadUpdate} disabled={isDownloading}>
                  Повторить
                </button>
              )}
            </>
          }
        >
          {downloadedUpdate && instructions && (
            <>
              <p className="sheet-text">{instructions.message}</p>
              <p className="sheet-code">Файл: {downloadedUpdate.fileName}</p>
              <button type="button" className="btn" onClick={showDownloadedUpdate} disabled={isShowingDownloadedUpdate}>
                <FolderOpen />
                {isShowingDownloadedUpdate ? 'Открытие папки…' : 'Показать файл в папке'}
              </button>
            </>
          )}
          {error && <p className="sheet-error" role="alert">{error}</p>}
        </Sheet>
      )}
    </>
  );
};
