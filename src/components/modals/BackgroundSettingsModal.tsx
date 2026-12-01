import React, { useState } from 'react';
import { ImagePlus, Trash2, Image as ImageIcon } from 'lucide-react';
import { Sheet, SheetActions, rangeFill } from '../ui/Sheet';

export interface BackgroundSettings {
    image: string;
    positionX: number;
    positionY: number;
    zoom: number;
    blur: number;
    dim: number;
}

export const DEFAULT_BACKGROUND_SETTINGS: BackgroundSettings = {
    image: '',
    positionX: 50,
    positionY: 50,
    zoom: 100,
    blur: 0,
    dim: 20,
};

/**
 * Style of the wallpaper <img>. A CSS blur fades the picture out near its own edges, which looked like
 * a glow around the window — so a blurred image is enlarged beyond the frame by twice the blur radius.
 */
export const backgroundImageStyle = (settings: BackgroundSettings): React.CSSProperties => {
    const bleed = settings.blur * 2;
    return {
        objectPosition: `${settings.positionX}% ${settings.positionY}%`,
        transform: `scale(${settings.zoom / 100})`,
        filter: settings.blur ? `blur(${settings.blur}px)` : undefined,
        inset: -bleed,
        width: `calc(100% + ${bleed * 2}px)`,
        height: `calc(100% + ${bleed * 2}px)`,
        // Tailwind's preflight sets `img { max-width: 100% }`, which would cut the bleed on the right.
        maxWidth: 'none',
        maxHeight: 'none',
    };
};

interface BackgroundSettingsModalProps {
    title: string;
    initialSettings: BackgroundSettings;
    onClose: () => void;
    onSave: (settings: BackgroundSettings) => void;
}

const readAndCompressImage = async (file: File): Promise<string> => {
    const objectUrl = URL.createObjectURL(file);
    try {
        const image = new Image();
        image.src = objectUrl;
        await image.decode();

        const maxDimension = 1920;
        const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(image.naturalWidth * scale);
        canvas.height = Math.round(image.naturalHeight * scale);
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Не удалось обработать изображение');

        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        return canvas.toDataURL('image/jpeg', 0.85);
    } finally {
        URL.revokeObjectURL(objectUrl);
    }
};

export const BackgroundSettingsModal: React.FC<BackgroundSettingsModalProps> = ({
    title,
    initialSettings,
    onClose,
    onSave,
}) => {
    const [settings, setSettings] = useState(initialSettings);
    const [error, setError] = useState('');

    const updateSetting = <K extends keyof BackgroundSettings>(key: K, value: BackgroundSettings[K]) => {
        setSettings(current => ({ ...current, [key]: value }));
    };

    const handleImageChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            setError('Выберите файл изображения.');
            return;
        }

        try {
            const image = await readAndCompressImage(file);
            setSettings(current => ({ ...current, image }));
            setError('');
        } catch (cause) {
            console.error('Failed to load background image', cause);
            setError('Не удалось загрузить изображение. Попробуйте выбрать другой файл.');
        }
    };

    const handleSave = () => {
        try {
            onSave(settings);
            onClose();
        } catch (cause) {
            console.error('Failed to save background settings', cause);
            setError('Не удалось сохранить настройки. Проверьте свободное место в хранилище приложения.');
        }
    };

    const renderSlider = (
        label: string,
        key: 'positionX' | 'positionY' | 'zoom' | 'blur' | 'dim',
        min: number,
        max: number,
        suffix: string,
    ) => (
        <label className="background-setting">
            <span>
                {label}
                <strong>{settings[key]}{suffix}</strong>
            </span>
            <input
                type="range"
                className="range"
                min={min}
                max={max}
                value={settings[key]}
                style={rangeFill(settings[key], min, max)}
                onChange={event => updateSetting(key, Number(event.target.value))}
            />
        </label>
    );

    return (
        <Sheet
            title={`Фон · ${title}`}
            subtitle="Выберите изображение и настройте его отображение"
            icon={<ImageIcon />}
            iconColor="#FF375F"
            onClose={onClose}
            width={640}
            footer={<SheetActions onCancel={onClose} onConfirm={handleSave} confirmLabel="Сохранить" />}
        >
            <div className="background-preview" aria-label="Предпросмотр фона">
                {settings.image ? (
                    <img src={settings.image} alt="" style={backgroundImageStyle(settings)} />
                ) : (
                    <div className="background-preview-empty">
                        <ImagePlus />
                        <span>Предпросмотр появится здесь</span>
                    </div>
                )}
                <div style={{ backgroundColor: `rgba(0, 0, 0, ${settings.dim / 100})` }} />
                <span className="background-preview-title">{title}</span>
            </div>

            <div className="btn-row">
                <label className="btn">
                    <ImagePlus />
                    {settings.image ? 'Заменить фото' : 'Загрузить фото'}
                    <input type="file" accept="image/*" hidden onChange={handleImageChange} />
                </label>
                {settings.image && (
                    <button
                        type="button"
                        className="btn btn-ghost-danger"
                        onClick={() => {
                            setSettings({ ...DEFAULT_BACKGROUND_SETTINGS });
                            setError('');
                        }}
                    >
                        <Trash2 />
                        Удалить фото
                    </button>
                )}
            </div>

            <div className="background-controls">
                {renderSlider('Кадрирование по горизонтали', 'positionX', 0, 100, '%')}
                {renderSlider('Кадрирование по вертикали', 'positionY', 0, 100, '%')}
                {renderSlider('Масштаб', 'zoom', 100, 200, '%')}
                {renderSlider('Размытие', 'blur', 0, 20, ' px')}
                {renderSlider('Затемнение', 'dim', 0, 80, '%')}
            </div>

            {error && <p className="sheet-error" role="alert">{error}</p>}
        </Sheet>
    );
};
