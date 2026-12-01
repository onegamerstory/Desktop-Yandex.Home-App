import React, { useState, useEffect } from 'react';
import { Plus, Trash2, Keyboard, Palette, Download, Home, Check, Loader2, RefreshCw } from 'lucide-react';
import { Sheet, Segmented } from '../ui/Sheet';
import { ToggleSwitch } from '../ToggleSwitch';
import { getCheckUpdatesOnStartup, setCheckUpdatesOnStartup } from '../../utils/updateSettings';
import { compareVersions } from '../../utils/dataUtils';
import { formatKeyboardShortcut, getDeviceShortcuts, saveDeviceShortcuts } from '../../utils/deviceShortcuts';
import { useTheme } from '../../contexts/ThemeContext';
import { COLOR_SCHEMES, COLOR_SCHEME_IDS } from '../../constants/colorSchemes';
import type { DeviceShortcut, ShortcutTargetType } from '../../utils/deviceShortcuts';
import type { YandexDevice, YandexScenario } from '../../types';
import { UpdateDownloadAction } from './UpdateDownloadAction';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentVersion: string;
  devices: YandexDevice[];
  scenarios: YandexScenario[];
  onUpdateAvailabilityChange: (available: boolean) => void;
}

interface GitHubRelease {
  tag_name: string;
  published_at: string;
  body?: string;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  currentVersion,
  devices,
  scenarios,
  onUpdateAvailabilityChange,
}) => {
  const [latestRelease, setLatestRelease] = useState<GitHubRelease | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasChecked, setHasChecked] = useState(false);
  const [checkOnStartup, setCheckOnStartup] = useState(getCheckUpdatesOnStartup);
  const [activeTab, setActiveTab] = useState<'updates' | 'shortcuts' | 'colorSchemes'>('updates');
  const [shortcuts, setShortcuts] = useState<DeviceShortcut[]>([]);
  const [recordingShortcutId, setRecordingShortcutId] = useState<string | null>(null);
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const [schemeFilter, setSchemeFilter] = useState<'all' | 'dark' | 'light'>('all');
  const { theme, setTheme } = useTheme();

  const availableDevices = devices.filter(device =>
    device.capabilities.some(capability => capability.type === 'devices.capabilities.on_off')
  );
  const availableScenarios = scenarios.filter(scenario => scenario.is_active);

  const checkForUpdates = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch(
        'https://api.github.com/repos/onegamerstory/Desktop-Yandex.Home-App/releases/latest'
      );
      if (!response.ok) {
        throw new Error('Не удалось получить информацию о последней версии');
      }
      const data: GitHubRelease = await response.json();
      setLatestRelease(data);
      onUpdateAvailabilityChange(
        typeof data.tag_name === 'string' &&
        compareVersions(data.tag_name, currentVersion) > 0
      );
      setHasChecked(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка при проверке обновлений');
      setHasChecked(true);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && !hasChecked) {
      checkForUpdates();
    }
  }, [isOpen, hasChecked]);

  useEffect(() => {
    if (isOpen) {
      setCheckOnStartup(getCheckUpdatesOnStartup());
      setShortcuts(getDeviceShortcuts());
      setRecordingShortcutId(null);
      setShortcutError(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const shortcutsToRegister = recordingShortcutId
      ? []
      : shortcuts.filter(shortcut => shortcut.keys).map(({ id, keys }) => ({ id, keys }));
    window.api.registerGlobalShortcuts(shortcutsToRegister).then(failedIds => {
      if (failedIds.length > 0) {
        const failed = shortcuts.filter(shortcut => failedIds.includes(shortcut.id));
        setShortcutError(`Не удалось зарегистрировать сочетания: ${failed.map(item => item.keys).join(', ')}. Возможно, они заняты системой или другим приложением.`);
      }
    }).catch(error => {
      console.error('Не удалось обновить глобальные сочетания клавиш', error);
      setShortcutError('Не удалось включить глобальные горячие клавиши.');
    });
  }, [isOpen, recordingShortcutId, shortcuts]);

  if (!isOpen) return null;

  const latestVersion = latestRelease?.tag_name || null;
  const isUpdateAvailable = latestVersion && compareVersions(latestVersion, currentVersion) > 0;

  const updateShortcuts = (nextShortcuts: DeviceShortcut[]) => {
    try {
      saveDeviceShortcuts(nextShortcuts);
      setShortcuts(nextShortcuts);
      setShortcutError(null);
    } catch (err) {
      console.error('Не удалось сохранить настройки горячих клавиш', err);
      setShortcutError('Не удалось сохранить настройки горячих клавиш.');
    }
  };

  const addShortcut = () => {
    const firstDevice = availableDevices[0];
    const firstScenario = availableScenarios[0];
    const targetType: ShortcutTargetType = firstDevice ? 'device' : 'scenario';
    const targetId = firstDevice?.id || firstScenario?.id || '';
    const newShortcut: DeviceShortcut = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
      keys: '',
      targetType,
      targetId,
    };
    updateShortcuts([...shortcuts, newShortcut]);
    setRecordingShortcutId(newShortcut.id);
  };

  const changeTarget = (shortcut: DeviceShortcut, value: string) => {
    const separatorIndex = value.indexOf(':');
    if (separatorIndex < 0) return;
    const targetType = value.slice(0, separatorIndex) as ShortcutTargetType;
    const targetId = value.slice(separatorIndex + 1);
    updateShortcuts(shortcuts.map(item =>
      item.id === shortcut.id ? { ...item, targetType, targetId } : item
    ));
  };

  const recordShortcut = (event: React.KeyboardEvent<HTMLInputElement>, shortcut: DeviceShortcut) => {
    event.preventDefault();
    const keys = formatKeyboardShortcut(event.nativeEvent);
    if (!keys) {
      setShortcutError('Добавьте к клавише Ctrl, Alt или Meta.');
      return;
    }
    if (shortcuts.some(item => item.id !== shortcut.id && item.keys === keys)) {
      setShortcutError(`Сочетание ${keys} уже назначено.`);
      return;
    }
    updateShortcuts(shortcuts.map(item =>
      item.id === shortcut.id ? { ...item, keys } : item
    ));
    setRecordingShortcutId(null);
  };

  const isStandardTheme = theme === 'light' || theme === 'dark';
  const schemeCards: SchemePreview[] = [
    {
      id: 'standard',
      name: 'Стандартная',
      mode: 'Светлая и тёмная · по кнопке темы',
      kind: 'both',
      colors: ['#17161C', '#24232B', '#8B5CF6', '#1A80A1', '#20AAC4', '#FFFFFF'],
      preview: {
        wall: 'linear-gradient(115deg, #17161C 0 50%, #176F91 50%, #20AAC4 100%)',
        panel: 'rgba(255, 255, 255, 0.16)',
        tile: 'rgba(255, 255, 255, 0.14)',
        tileOn: '#FFFFFF',
        accent: '#8B5CF6',
        text: 'rgba(255, 255, 255, 0.92)',
      },
      isSelected: isStandardTheme,
      onSelect: () => { if (!isStandardTheme) setTheme('dark'); },
    },
    ...COLOR_SCHEME_IDS.map((id): SchemePreview => {
      const scheme = COLOR_SCHEMES[id];
      const vars = scheme.variables as Record<string, string>;
      return {
        id,
        name: scheme.name,
        mode: scheme.mode === 'light' ? 'Светлая' : 'Тёмная',
        kind: scheme.mode,
        colors: [...scheme.colors],
        preview: {
          wall: vars['--app-bg'],
          panel: vars['--sidebar-bg'],
          tile: vars['--card-bg'],
          tileOn: vars['--card-bg-active'],
          accent: vars['--accent'],
          text: vars['--wall-fg'] ?? vars['--card-fg'],
        },
        isSelected: theme === id,
        onSelect: () => setTheme(id),
      };
    }),
  ];
  const visibleSchemes = schemeCards.filter(card => schemeFilter === 'all' || card.kind === 'both' || card.kind === schemeFilter);

  return (
    <Sheet
      title="Настройки"
      onClose={onClose}
      width={640}
      className="sheet-tall"
      footer={
        <>
          <button type="button" className="btn" onClick={onClose}>Закрыть</button>
          {activeTab === 'updates' && isUpdateAvailable && (
            <UpdateDownloadAction version={latestVersion} className="btn btn-primary" />
          )}
        </>
      }
    >
      <Segmented
        ariaLabel="Раздел настроек"
        value={activeTab}
        onChange={setActiveTab}
        options={[
          { value: 'updates', label: 'Обновления', icon: <Download /> },
          { value: 'shortcuts', label: 'Горячие клавиши', icon: <Keyboard /> },
          { value: 'colorSchemes', label: 'Цветовые схемы', icon: <Palette /> },
        ]}
      />

      {activeTab === 'updates' && (
        <>
          <div className="setting-row is-static">
            <span className="chip-icon chip-icon-xl" style={{ background: 'var(--accent)', color: 'var(--accent-on)' }}><Home /></span>
            <span className="setting-row-text">
              <span className="setting-row-title">Yandex Smart Home Control</span>
              <span className="setting-row-sub">Текущая версия v{currentVersion}</span>
            </span>
          </div>

          {error && <p className="sheet-error" role="alert">{error}</p>}

          {isLoading && (
            <div className="sheet-loading"><Loader2 className="animate-spin" /></div>
          )}

          {!isLoading && latestVersion && (
            <div className={`setting-row is-static ${isUpdateAvailable ? 'is-highlighted' : ''}`}>
              <span className="chip-icon chip-icon-lg" style={{ background: isUpdateAvailable ? '#30D158' : 'var(--icon-off)' }}>
                {isUpdateAvailable ? <Download /> : <Check />}
              </span>
              <span className="setting-row-text">
                <span className="setting-row-title">{isUpdateAvailable ? 'Доступно обновление!' : 'Вы используете последнюю версию'}</span>
                <span className="setting-row-sub">
                  {isUpdateAvailable ? <>Новая версия: <b>{latestVersion}</b> · Выпущено: </> : 'Обновлено: '}
                  {new Date(latestRelease!.published_at).toLocaleDateString('ru-RU')}
                </span>
              </span>
            </div>
          )}

          {!isLoading && !latestVersion && !error && (
            <button type="button" onClick={checkForUpdates} className="btn">
              <RefreshCw />
              Проверить обновление
            </button>
          )}

          <ToggleSwitch
            checked={checkOnStartup}
            onChange={(enabled) => {
              setCheckOnStartup(enabled);
              setCheckUpdatesOnStartup(enabled);
            }}
            label="Проверять наличие обновлений при запуске"
          />
        </>
      )}

      {activeTab === 'shortcuts' && (
        <>
          <div className="sheet-intro">
            <p className="sheet-text">Нажмите сочетание с Ctrl, Alt или Meta и выберите устройство или сценарий.</p>
            <button
              type="button"
              onClick={addShortcut}
              disabled={availableDevices.length === 0 && availableScenarios.length === 0}
              className="btn btn-primary btn-sm"
              title="Добавить сочетание"
            >
              <Plus />
              Добавить
            </button>
          </div>

          {shortcuts.length === 0 ? (
            <div className="sheet-empty">
              <Keyboard />
              Горячие клавиши ещё не настроены.
            </div>
          ) : (
            <div className="setting-list">
              {shortcuts.map(shortcut => {
                const targetValue = `${shortcut.targetType}:${shortcut.targetId}`;
                const targetExists = shortcut.targetType === 'device'
                  ? availableDevices.some(device => device.id === shortcut.targetId)
                  : availableScenarios.some(scenario => scenario.id === shortcut.targetId);
                const isRecording = recordingShortcutId === shortcut.id;

                return (
                  <div key={shortcut.id} className="setting-row is-static shortcut-row">
                    <input
                      type="text"
                      readOnly
                      autoFocus={isRecording}
                      onClick={() => {
                        setShortcutError(null);
                        setRecordingShortcutId(shortcut.id);
                      }}
                      onKeyDown={event => isRecording && recordShortcut(event, shortcut)}
                      onBlur={() => setRecordingShortcutId(current => current === shortcut.id ? null : current)}
                      value={isRecording ? 'Нажмите сочетание клавиш…' : shortcut.keys || 'Назначить сочетание'}
                      onFocus={() => setRecordingShortcutId(shortcut.id)}
                      className={`keycap ${isRecording ? 'is-recording' : ''} ${shortcut.keys ? 'has-keys' : ''}`}
                      aria-label="Сочетание клавиш"
                    />
                    <select
                      value={targetExists ? targetValue : ''}
                      onChange={event => changeTarget(shortcut, event.target.value)}
                      className="select"
                      aria-label="Цель сочетания клавиш"
                    >
                      <option value="" disabled>Выберите устройство или сценарий</option>
                      {availableDevices.length > 0 && (
                        <optgroup label="Устройства">
                          {availableDevices.map(device => (
                            <option key={device.id} value={`device:${device.id}`}>{device.name}</option>
                          ))}
                        </optgroup>
                      )}
                      {availableScenarios.length > 0 && (
                        <optgroup label="Сценарии">
                          {availableScenarios.map(scenario => (
                            <option key={scenario.id} value={`scenario:${scenario.id}`}>{scenario.name}</option>
                          ))}
                        </optgroup>
                      )}
                    </select>
                    <button
                      type="button"
                      onClick={() => updateShortcuts(shortcuts.filter(item => item.id !== shortcut.id))}
                      className="icon-btn icon-btn-danger"
                      aria-label="Удалить сочетание"
                      title="Удалить"
                    >
                      <Trash2 />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
          {shortcutError && <p className="sheet-error" role="alert">{shortcutError}</p>}
        </>
      )}

      {activeTab === 'colorSchemes' && (
        <>
          <div className="sheet-intro">
            <p className="sheet-text">Палитра меняет фон, панели и акцент. Светлая и тёмная темы стандартной схемы переключаются кнопкой в главном окне.</p>
            <Segmented
              ariaLabel="Фильтр схем"
              value={schemeFilter}
              onChange={setSchemeFilter}
              options={[
                { value: 'all', label: 'Все' },
                { value: 'dark', label: 'Тёмные' },
                { value: 'light', label: 'Светлые' },
              ]}
            />
          </div>
          <div className="scheme-grid" role="radiogroup" aria-label="Цветовая схема">
            {visibleSchemes.map(card => (
              <SchemeCard key={card.id} {...card} />
            ))}
          </div>
        </>
      )}
    </Sheet>
  );
};

interface SchemePreview {
  id: string;
  name: string;
  mode: string;
  kind: 'dark' | 'light' | 'both';
  colors: string[];
  preview: { wall: string; panel: string; tile: string; tileOn: string; accent: string; text: string };
  isSelected: boolean;
  onSelect: () => void;
}

/** Scheme card with a mini dashboard drawn in the scheme's own colors. */
const SchemeCard: React.FC<SchemePreview> = ({ name, mode, colors, preview, isSelected, onSelect }) => {
  const line = `color-mix(in oklab, ${preview.text} 30%, transparent)`;
  return (
    <button type="button" role="radio" aria-checked={isSelected} onClick={onSelect} className={`scheme-card ${isSelected ? 'is-selected' : ''}`}>
      <span className="scheme-preview" style={{ background: preview.wall }} aria-hidden="true">
        <span className="scheme-preview-side" style={{ background: preview.panel }}>
          <span className="scheme-bar scheme-bar-pill" style={{ background: preview.accent }} />
          <span className="scheme-bar" style={{ background: line, width: '80%' }} />
          <span className="scheme-bar" style={{ background: line, width: '65%' }} />
          <span className="scheme-bar" style={{ background: line, width: '75%' }} />
        </span>
        <span className="scheme-preview-main">
          <span className="scheme-bar scheme-bar-title" style={{ background: preview.text }} />
          <span className="scheme-bar" style={{ background: line, width: '30%' }} />
          <span className="scheme-preview-tiles">
            <span style={{ background: preview.tileOn }}><i style={{ background: '#FF9F0A' }} /></span>
            <span style={{ background: preview.tile }}><i style={{ background: line }} /></span>
            <span style={{ background: preview.tile }}><i style={{ background: line }} /></span>
            <span style={{ background: preview.tileOn }}><i style={{ background: preview.accent }} /></span>
          </span>
        </span>
        {isSelected && <span className="scheme-check"><Check /></span>}
      </span>
      <span className="scheme-card-footer">
        <span className="scheme-card-titles">
          <span className="scheme-card-name">{name}</span>
          <span className="scheme-card-mode">{mode}</span>
        </span>
        <span className="scheme-swatches" aria-hidden="true">
          {colors.map(color => <span key={color} style={{ background: color }} />)}
        </span>
      </span>
    </button>
  );
};
