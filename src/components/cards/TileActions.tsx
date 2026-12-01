import React from 'react';
import { Star, Settings, Eye, EyeOff } from 'lucide-react';

interface TileActionsProps {
  isFavorite: boolean;
  onToggleFavorite: () => void;
  onOpenSettings?: () => void;
  settingsTitle?: string;
  /** Shown only in dashboard edit mode. */
  onToggleVisibility?: () => void;
  isHidden?: boolean;
}

/** Trailing buttons of a device / sensor tile: visibility (edit mode), settings and favorite. */
export const TileActions: React.FC<TileActionsProps> = ({
  isFavorite,
  onToggleFavorite,
  onOpenSettings,
  settingsTitle = 'Настройки',
  onToggleVisibility,
  isHidden = false,
}) => {
  const stop = (action: () => void) => (e: React.MouseEvent) => {
    e.stopPropagation();
    action();
  };
  return (
    <div className="tile-actions">
      {onToggleVisibility && (
        <button type="button" className="tile-act is-visible" onClick={stop(onToggleVisibility)} title={isHidden ? 'Показать' : 'Скрыть'} aria-label={isHidden ? 'Показать' : 'Скрыть'}>
          {isHidden ? <EyeOff /> : <Eye />}
        </button>
      )}
      {onOpenSettings && (
        <button type="button" className="tile-act" onClick={stop(onOpenSettings)} title={settingsTitle} aria-label={settingsTitle}>
          <Settings />
        </button>
      )}
      <button
        type="button"
        className={`tile-act ${isFavorite ? 'is-fav' : ''}`}
        onClick={stop(onToggleFavorite)}
        title={isFavorite ? 'Убрать из избранного' : 'В избранное'}
        aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
      >
        <Star fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
};
