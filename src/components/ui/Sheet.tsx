import React, { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Shared building blocks for all modal windows (Apple Home–style sheets).
 * Styles live in index.css under the "Sheets" section.
 */

interface SheetProps {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  /** Icon shown in a colored circle next to the title. */
  icon?: React.ReactNode;
  /** Background of the icon circle (any CSS color). Defaults to the accent color. */
  iconColor?: string;
  onClose: () => void;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  /** Max width of the sheet in px. */
  width?: number;
  className?: string;
  role?: 'dialog' | 'alertdialog';
}

export const Sheet: React.FC<SheetProps> = ({
  title,
  subtitle,
  icon,
  iconColor,
  onClose,
  children,
  footer,
  width = 480,
  className = '',
  role = 'dialog',
}) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
  <div
    className="sheet-backdrop"
    onMouseDown={event => {
      if (event.target === event.currentTarget) onClose();
    }}
  >
    <section
      className={`sheet ${className}`}
      role={role}
      aria-modal="true"
      aria-label={typeof title === 'string' ? title : undefined}
      style={{ maxWidth: width }}
    >
      <header className="sheet-head">
        {icon && (
          <span className="sheet-icon" style={iconColor ? { background: iconColor } : undefined}>
            {icon}
          </span>
        )}
        <div className="sheet-titles">
          <h2 className="sheet-title">{title}</h2>
          {subtitle && <p className="sheet-subtitle">{subtitle}</p>}
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть" title="Закрыть">
          <X />
        </button>
      </header>
      <div className="sheet-body">{children}</div>
      {footer && <footer className="sheet-actions">{footer}</footer>}
    </section>
  </div>
  );
};

interface SheetActionsProps {
  onCancel: () => void;
  onConfirm: () => void;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  danger?: boolean;
}

/** Standard "Отмена / Применить" footer. */
export const SheetActions: React.FC<SheetActionsProps> = ({
  onCancel,
  onConfirm,
  confirmLabel = 'Применить',
  cancelLabel = 'Отмена',
  loading = false,
  disabled = false,
  danger = false,
}) => (
  <>
    <button type="button" className="btn" onClick={onCancel} disabled={loading}>
      {cancelLabel}
    </button>
    <button
      type="button"
      className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
      onClick={onConfirm}
      disabled={loading || disabled}
    >
      {loading ? 'Применение...' : confirmLabel}
    </button>
  </>
);

export const SheetLabel: React.FC<{ children: React.ReactNode; hint?: React.ReactNode }> = ({ children, hint }) => (
  <div className="sheet-label">
    <span>{children}</span>
    {hint !== undefined && <span className="sheet-label-hint">{hint}</span>}
  </div>
);

export interface ChoiceOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
  disabled?: boolean;
}

interface ChoiceProps<T extends string> {
  options: ChoiceOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}

/** iOS-like segmented control. */
export function Segmented<T extends string>({ options, value, onChange, ariaLabel }: ChoiceProps<T>) {
  return (
    <div className="segmented" role="radiogroup" aria-label={ariaLabel}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          role="radio"
          aria-checked={option.value === value}
          disabled={option.disabled}
          className={`segment ${option.value === value ? 'is-selected' : ''}`}
          onClick={() => onChange(option.value)}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Grid of large icon tiles (used for device modes). */
export function OptionGrid<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  columns = 3,
  selectedColor,
  className = '',
}: ChoiceProps<T> & { columns?: number; selectedColor?: (value: T) => string | undefined; className?: string }) {
  return (
    <div
      className={`option-grid ${className}`}
      role="radiogroup"
      aria-label={ariaLabel}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {options.map(option => {
        const isSelected = option.value === value;
        const color = isSelected ? selectedColor?.(option.value) : undefined;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={option.disabled}
            className={`option-tile ${isSelected ? 'is-selected' : ''}`}
            style={color ? ({ '--option-selected': color } as React.CSSProperties) : undefined}
            onClick={() => onChange(option.value)}
            title={option.label}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/** CSS variable that paints the filled part of a `.range` slider track. */
export const rangeFill = (value: number, min: number, max: number): React.CSSProperties =>
  ({ '--fill': `${max > min ? ((value - min) / (max - min)) * 100 : 0}%` } as React.CSSProperties);
