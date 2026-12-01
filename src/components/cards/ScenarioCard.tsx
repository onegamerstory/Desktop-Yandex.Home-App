import React, { useState } from 'react';
import { getIconForScenario } from '../../constants';
import { YandexScenario } from '../../types/index';
import { Loader2, Check, Star, Eye, EyeOff } from 'lucide-react';

interface ScenarioCardProps {
  scenario: YandexScenario;
  onExecute: (id: string) => Promise<void>;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  isEditMode?: boolean;
  iconHiddenState?: boolean;
  onToggleVisibility?: (id: string) => void;
}

export const ScenarioCard: React.FC<ScenarioCardProps> = ({ scenario, onExecute, isFavorite, onToggleFavorite, isEditMode = false, iconHiddenState = false, onToggleVisibility }) => {
  const [loading, setLoading] = useState(false);
  const [justExecuted, setJustExecuted] = useState(false);
  const showVisibilityToggle = isEditMode && !!onToggleVisibility;

  const handleClick = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await onExecute(scenario.id);
      setJustExecuted(true);
      setTimeout(() => setJustExecuted(false), 2000);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`scene ${justExecuted ? 'is-executed' : ''} ${isEditMode && iconHiddenState ? 'is-hidden' : ''}`}>
      <button type="button" className="scene-run" onClick={handleClick} disabled={loading} aria-label={`Запустить сценарий ${scenario.name}`}>
        <span className="scene-icon">
          {loading ? <Loader2 className="animate-spin" /> : justExecuted ? <Check /> : getIconForScenario(scenario.icon, scenario.name)}
        </span>
        <span className="scene-name">{scenario.name}</span>
      </button>
      <button
        type="button"
        className={`tile-act ${showVisibilityToggle ? 'is-visible' : isFavorite ? 'is-fav' : ''}`}
        onClick={() => (showVisibilityToggle ? onToggleVisibility!(`scenario_${scenario.id}`) : onToggleFavorite(scenario.id))}
        title={showVisibilityToggle ? (iconHiddenState ? 'Показать' : 'Скрыть') : isFavorite ? 'Убрать из избранного' : 'В избранное'}
        aria-label={showVisibilityToggle ? (iconHiddenState ? 'Показать' : 'Скрыть') : isFavorite ? 'Убрать из избранного' : 'В избранное'}
      >
        {showVisibilityToggle
          ? (iconHiddenState ? <EyeOff /> : <Eye />)
          : <Star fill={isFavorite ? 'currentColor' : 'none'} />}
      </button>
    </div>
  );
};
