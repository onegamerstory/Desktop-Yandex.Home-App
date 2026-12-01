import React from 'react';
import { ChevronDown, Star, Loader2 } from 'lucide-react';

interface SidebarSectionProps {
    title: string;
    collapsed: boolean;
    onToggle: () => void;
    count?: number;
    children: React.ReactNode;
}

/** Collapsible sidebar section: title row + items. */
export const SidebarSection: React.FC<SidebarSectionProps> = ({ title, collapsed, onToggle, count, children }) => (
    <>
        <button type="button" className="sidebar-section-title" onClick={onToggle} aria-expanded={!collapsed}>
            {title}
            {count !== undefined && <span className="sidebar-item-badge">{count}</span>}
            <ChevronDown className={`chevron ${collapsed ? 'is-collapsed' : ''}`} />
        </button>
        {!collapsed && children}
    </>
);

interface SidebarIconProps {
    color: string;
    loading?: boolean;
    children: React.ReactNode;
}

/** Small colored rounded square with a white icon (macOS settings style). */
export const SidebarIcon: React.FC<SidebarIconProps> = ({ color, loading, children }) => (
    <span className="sidebar-item-icon" style={{ background: color }}>
        {loading ? <Loader2 className="animate-spin" /> : children}
    </span>
);

interface SidebarActionItemProps {
    label: string;
    icon: React.ReactNode;
    color: string;
    loading?: boolean;
    onClick?: () => void;
    isFavorite: boolean;
    onToggleFavorite: () => void;
    muted?: boolean;
}

/** Sidebar row that runs an action (scenario / toggle) and has a favorite star. */
export const SidebarActionItem: React.FC<SidebarActionItemProps> = ({
    label, icon, color, loading, onClick, isFavorite, onToggleFavorite, muted,
}) => (
    <div className={`sidebar-item ${muted ? 'is-muted' : ''}`}>
        <button type="button" className="sidebar-item-main" onClick={onClick} disabled={!onClick}>
            <SidebarIcon color={color} loading={loading}>{icon}</SidebarIcon>
            <span className="sidebar-item-label">{label}</span>
        </button>
        <button
            type="button"
            onClick={onToggleFavorite}
            className={`sidebar-star ${isFavorite ? 'is-fav' : ''}`}
            title={isFavorite ? 'Убрать из избранного' : 'В избранное'}
            aria-label={isFavorite ? 'Убрать из избранного' : 'В избранное'}
        >
            <Star fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
    </div>
);

export const SIDEBAR_COLORS = {
    home: '#636366',
    room: '#0A84FF',
    group: '#5E5CE6',
    sensor: '#32ADE6',
    scenario: 'var(--accent)',
} as const;
