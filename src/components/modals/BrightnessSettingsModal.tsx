import React, { useState, useEffect } from 'react';
import { YandexDevice, YandexCapability } from '../../types/index';
import { Lightbulb, Palette, Thermometer, Sun } from 'lucide-react';
import { hsvToRgb } from '../../utils/colorConverter';
import { loadModalPreferences, saveModalPreferences } from '../../utils/modalPreferences';
import { getTemperatureSliderColor } from '../../utils/temperatureColor';
import { Sheet, SheetActions, SheetLabel, Segmented } from '../ui/Sheet';

export interface LightSettings {
  brightness?: number;
  hsv?: { h: number; s: number; v: number };
  rgb?: number;
  temperature_k?: number;
}

interface ColorOption {
  name: string;
  hsv: { h: number; s: number; v: number };
  hex: string;
}

// Предопределенные цвета для выбора
const COLOR_OPTIONS: ColorOption[] = [
  { name: 'Красный', hsv: { h: 0, s: 100, v: 100 }, hex: '#FF0000' },
  { name: 'Розовый', hsv: { h: 330, s: 100, v: 100 }, hex: '#FF69B4' },
  { name: 'Малиновый', hsv: { h: 345, s: 100, v: 100 }, hex: '#C71585' },
  { name: 'Бордовый', hsv: { h: 350, s: 100, v: 70 }, hex: '#800000' },
  { name: 'Алый', hsv: { h: 0, s: 100, v: 85 }, hex: '#DC143C' },
  { name: 'Оранжевый', hsv: { h: 30, s: 100, v: 100 }, hex: '#FFA500' },
  { name: 'Коралл', hsv: { h: 16, s: 100, v: 100 }, hex: '#FF7F50' },
  { name: 'Золотой', hsv: { h: 45, s: 100, v: 100 }, hex: '#FFD700' },
  { name: 'Желтый', hsv: { h: 60, s: 100, v: 100 }, hex: '#FFFF00' },
  { name: 'Лимонный', hsv: { h: 75, s: 100, v: 100 }, hex: '#CDDC39' },
  { name: 'Лайм', hsv: { h: 90, s: 100, v: 100 }, hex: '#00FF00' },
  { name: 'Зеленый', hsv: { h: 120, s: 100, v: 100 }, hex: '#00FF00' },
  { name: 'Хвоя', hsv: { h: 120, s: 100, v: 70 }, hex: '#228B22' },
  { name: 'Морской', hsv: { h: 150, s: 100, v: 100 }, hex: '#20B2AA' },
  { name: 'Бирюзовый', hsv: { h: 160, s: 100, v: 100 }, hex: '#40E0D0' },
  { name: 'Голубой', hsv: { h: 180, s: 100, v: 100 }, hex: '#00FFFF' },
  { name: 'Аквамарин', hsv: { h: 160, s: 50, v: 100 }, hex: '#7FFFD4' },
  { name: 'Стальной', hsv: { h: 180, s: 25, v: 100 }, hex: '#B0E0E6' },
  { name: 'Синий', hsv: { h: 240, s: 100, v: 100 }, hex: '#0000FF' },
  { name: 'Королевский', hsv: { h: 225, s: 100, v: 100 }, hex: '#4169E1' },
  { name: 'Индиго', hsv: { h: 270, s: 100, v: 100 }, hex: '#4B0082' },
  { name: 'Фиолетовый', hsv: { h: 280, s: 100, v: 100 }, hex: '#9400D3' },
  { name: 'Магента', hsv: { h: 300, s: 100, v: 100 }, hex: '#FF00FF' },
  { name: 'Оливковый', hsv: { h: 60, s: 100, v: 50 }, hex: '#808000' },
  { name: 'Сливовый', hsv: { h: 270, s: 100, v: 65 }, hex: '#660066' },
  { name: 'Белый', hsv: { h: 0, s: 0, v: 100 }, hex: '#FFFFFF' },
  { name: 'Серый', hsv: { h: 0, s: 0, v: 50 }, hex: '#808080' },
];

type Range = { min: number; max: number; precision: number };

interface LightSettingsSheetProps {
  /** Device whose capabilities define the available controls (for groups — the first device). */
  device: YandexDevice | null;
  title: string;
  subtitle: string;
  preferencesKey: string;
  isOpen: boolean;
  onClose: () => void;
  onApply: (settings: LightSettings) => Promise<void>;
  /** Without saved preferences start from the middle of the range instead of the device state (groups). */
  defaultToMidpoint?: boolean;
}

/** Relative luminance (0–1) of "#rrggbb" or "rgb(r, g, b)". */
const getRelativeLuminance = (color: string): number => {
  const channels = color.startsWith('#')
    ? [1, 3, 5].map(i => parseInt(color.slice(i, i + 2), 16))
    : (color.match(/\d+/g) ?? ['255', '255', '255']).slice(0, 3).map(Number);
  const [r, g, b] = channels.map(c => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const clamp = (value: number, range: { min: number; max: number }) => Math.min(range.max, Math.max(range.min, value));

/** Light settings sheet shared by a single lamp and a group of lamps. */
export const LightSettingsSheet: React.FC<LightSettingsSheetProps> = ({
  device,
  title,
  subtitle,
  preferencesKey,
  isOpen,
  onClose,
  onApply,
  defaultToMidpoint = false,
}) => {
  const [brightness, setBrightness] = useState<number | null>(null);
  const [brightnessRange, setBrightnessRange] = useState<Range | null>(null);
  const [temperature_k, setTemperature_k] = useState<number | null>(null);
  const [temperatureKRange, setTemperatureKRange] = useState<Range | null>(null);
  const [selectedColor, setSelectedColor] = useState<ColorOption | null>(null);
  const [colorMode, setColorMode] = useState<'color' | 'temperature'>('color');
  const [isLoading, setIsLoading] = useState(false);
  const [preferencesReady, setPreferencesReady] = useState(false);

  const capabilities = device?.capabilities ?? [];

  const rangeCapability = capabilities.find(
    (cap) => cap.type === 'devices.capabilities.range' && (cap.parameters as any)?.instance === 'brightness'
  ) as YandexCapability | undefined;

  const hsvCapability = capabilities.find(
    (cap) => cap.type === 'devices.capabilities.color_setting' && (cap.parameters as any)?.color_model === 'hsv'
  );

  const rgbCapability = capabilities.find(
    (cap) => cap.type === 'devices.capabilities.color_setting' && (cap.parameters as any)?.color_model === 'rgb'
  );

  const temperatureCapability = capabilities.find(
    (cap) => cap.type === 'devices.capabilities.color_setting' && (cap.parameters as any)?.temperature_k
  ) as YandexCapability | undefined;

  useEffect(() => {
    if (!isOpen) {
      setPreferencesReady(false);
      return;
    }

    setPreferencesReady(false);
    const saved = loadModalPreferences<{
      brightness: number | null;
      temperature_k: number | null;
      selectedColor: ColorOption | null;
      colorMode: 'color' | 'temperature';
    }>(preferencesKey);

    const initial = (range: { min: number; max: number }, state: unknown, savedValue: number | null | undefined) => {
      if (typeof savedValue === 'number') return clamp(savedValue, range);
      if (defaultToMidpoint) return Math.round((range.min + range.max) / 2);
      return clamp(typeof state === 'number' ? state : range.min, range);
    };

    const range = (rangeCapability?.parameters as any)?.range;
    if (range) {
      setBrightnessRange(range);
      setBrightness(initial(range, rangeCapability?.state?.value, saved.brightness));
    } else {
      setBrightnessRange(null);
      setBrightness(null);
    }

    const tempData = (temperatureCapability?.parameters as any)?.temperature_k;
    if (tempData) {
      setTemperatureKRange({ min: tempData.min, max: tempData.max, precision: tempData.precision || 100 });
      setTemperature_k(initial(tempData, temperatureCapability?.state?.value, saved.temperature_k));
    } else {
      // Используем значения по умолчанию если capability не существует
      setTemperatureKRange({ min: 1500, max: 6500, precision: 100 });
      setTemperature_k(typeof saved.temperature_k === 'number' ? clamp(saved.temperature_k, { min: 1500, max: 6500 }) : 4000);
    }
    setSelectedColor(COLOR_OPTIONS.find(color => color.name === saved.selectedColor?.name) ?? null);
    setColorMode(saved.colorMode === 'temperature' ? 'temperature' : 'color');
    setPreferencesReady(true);
  }, [rangeCapability, temperatureCapability, isOpen, device, preferencesKey]);

  useEffect(() => {
    if (!isOpen || !preferencesReady) return;
    saveModalPreferences(preferencesKey, { brightness, temperature_k, selectedColor, colorMode });
  }, [isOpen, preferencesReady, preferencesKey, brightness, temperature_k, selectedColor, colorMode]);

  if (!isOpen) return null;

  const handleApply = async () => {
    const settings: LightSettings = {};

    if (brightness !== null && brightnessRange) {
      settings.brightness = brightness;
    }

    // Отправляем только выбранный режим: либо цвет, либо температуру
    if (colorMode === 'color' && selectedColor && (hsvCapability || rgbCapability)) {
      if (rgbCapability) {
        settings.rgb = hsvToRgb(selectedColor.hsv.h, selectedColor.hsv.s, selectedColor.hsv.v);
      } else {
        settings.hsv = selectedColor.hsv;
      }
    } else if (colorMode === 'temperature' && temperature_k !== null && temperatureKRange) {
      // Инвертируем температуру: левое положение (холодный) = высокое значение K, правое (теплый) = низкое значение K
      settings.temperature_k = temperatureKRange.min + temperatureKRange.max - temperature_k;
    }

    if (Object.keys(settings).length === 0) return;

    setIsLoading(true);
    try {
      await onApply(settings);
    } catch (error) {
      console.error('Ошибка при применении настроек освещения:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const temperatureColor = temperatureKRange && temperature_k !== null
    ? getTemperatureSliderColor(temperature_k, temperatureKRange.min, temperatureKRange.max)
    : '#FFFFFF';
  const lightColor = colorMode === 'color' ? (selectedColor?.hex ?? '#FFE3A0') : temperatureColor;
  // The sun icon sits on the light color: dark on white / pale light, white on any saturated color.
  const isPaleLight = colorMode === 'color'
    ? !selectedColor || selectedColor.hex.toUpperCase() === '#FFFFFF'
    : getRelativeLuminance(temperatureColor) > 0.6;
  const brightnessPercent = brightnessRange && brightness !== null && brightnessRange.max > brightnessRange.min
    ? ((brightness - brightnessRange.min) / (brightnessRange.max - brightnessRange.min)) * 100
    : 0;

  return (
    <Sheet
      title={title}
      subtitle={subtitle}
      icon={<Lightbulb />}
      iconColor="#FF9F0A"
      onClose={onClose}
      width={520}
      footer={<SheetActions onCancel={onClose} onConfirm={handleApply} loading={isLoading} />}
    >
      <div className="light-layout">
        {brightnessRange && (
          <div className="vpill-wrap">
            <div className="vpill">
              <div className="vpill-fill" style={{ height: `${brightnessPercent}%`, background: lightColor }} />
              <Sun className="vpill-icon" style={{ color: isPaleLight ? '#1D1D1F' : '#FFFFFF' }} aria-hidden="true" />
              <input
                className="vpill-input"
                type="range"
                min={brightnessRange.min}
                max={brightnessRange.max}
                step={brightnessRange.precision}
                value={brightness ?? brightnessRange.min}
                onChange={e => setBrightness(Number(e.target.value))}
                aria-label="Яркость"
              />
            </div>
            <span className="vpill-caption">Яркость {brightness}%</span>
          </div>
        )}

        <div className="light-controls">
          <Segmented
            ariaLabel="Режим света"
            value={colorMode}
            onChange={setColorMode}
            options={[
              { value: 'color', label: 'Цвет', icon: <Palette />, disabled: !hsvCapability && !rgbCapability },
              { value: 'temperature', label: 'Температура', icon: <Thermometer />, disabled: !temperatureCapability },
            ]}
          />

          {colorMode === 'color' && (
            <div>
              <SheetLabel>Цвет света</SheetLabel>
              <div className="swatch-grid">
                {COLOR_OPTIONS.map((color) => (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => setSelectedColor(color)}
                    className={`swatch ${selectedColor?.name === color.name ? 'is-selected' : ''}`}
                    style={{ backgroundColor: color.hex }}
                    title={color.name}
                    aria-label={color.name}
                    aria-pressed={selectedColor?.name === color.name}
                  />
                ))}
              </div>
            </div>
          )}

          {colorMode === 'temperature' && temperatureKRange && (
            <div>
              <SheetLabel hint={`${temperatureKRange.min + temperatureKRange.max - (temperature_k ?? temperatureKRange.min)} K`}>
                Температура света
              </SheetLabel>
              <input
                type="range"
                min={temperatureKRange.min}
                max={temperatureKRange.max}
                step={temperatureKRange.precision}
                value={temperature_k ?? temperatureKRange.min}
                onChange={e => setTemperature_k(Number(e.target.value))}
                className="range range-temperature"
                style={{ '--thumb-color': temperatureColor } as React.CSSProperties}
                aria-label="Температура света"
              />
              <div className="range-legend">
                <span>Холодно · {temperatureKRange.max} K</span>
                <span>Тепло · {temperatureKRange.min} K</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </Sheet>
  );
};

interface BrightnessSettingsModalProps {
  device: YandexDevice;
  isOpen: boolean;
  onClose: () => void;
  onApply: (settings: LightSettings, turnOn?: boolean) => Promise<void>;
}

export const BrightnessSettingsModal: React.FC<BrightnessSettingsModalProps> = ({ device, isOpen, onClose, onApply }) => (
  <LightSettingsSheet
    device={device}
    title={device.name}
    subtitle="Настройки освещения"
    preferencesKey={`dashboard:modal-preferences:light:${device.id}`}
    isOpen={isOpen}
    onClose={onClose}
    onApply={settings => onApply(settings, true)}
  />
);
