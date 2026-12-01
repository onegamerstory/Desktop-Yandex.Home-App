import React from 'react';

interface ToggleSwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    label: React.ReactNode;
    description?: React.ReactNode;
}

/** A settings row with an iOS-style switch. */
export const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange, label, description }) => (
    <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="setting-row"
    >
        <span className="setting-row-text">
            <span className="setting-row-title">{label}</span>
            {description && <span className="setting-row-sub">{description}</span>}
        </span>
        <span className={`switch ${checked ? 'is-on' : ''}`} aria-hidden="true" />
    </button>
);
