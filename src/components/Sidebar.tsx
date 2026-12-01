import React, { useState, useEffect } from 'react';
import { YandexDevice } from '../types/index';
import { useHomeData } from '../hooks/useHomeData';
import { Home } from 'lucide-react';
import { useDashboardContext } from '../contexts/DashboardContext';
import { SidebarHeader } from './sidebar/SidebarHeader';
import { SidebarFavorites } from './sidebar/SidebarFavorites';
import { SidebarSensors } from './sidebar/SidebarSensors';
import { SidebarRooms } from './sidebar/SidebarRooms';
import { SidebarGroups } from './sidebar/SidebarGroups';
import { SidebarScenarios } from './sidebar/SidebarScenarios';
import { SidebarIcon, SIDEBAR_COLORS } from './sidebar/SidebarSection';

interface SidebarProps {
    onOpenCameraStream?: (device: YandexDevice) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ onOpenCameraStream }) => {
    const ctx = useDashboardContext();
    const [loadingItems, setLoadingItems] = useState<Record<string, boolean>>({});
    const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

    const getStorageKey = (baseKey: string): string => {
        if (!ctx.activeHouseholdId) return baseKey;
        return `${baseKey}:household:${ctx.activeHouseholdId}`;
    };

    const loadCollapsedSections = (): Record<string, boolean> => {
        try {
            const stored = localStorage.getItem(getStorageKey('sidebar:collapsedSections'));
            return stored ? JSON.parse(stored) : {};
        } catch { return {}; }
    };

    const saveCollapsedSections = (sections: Record<string, boolean>) => {
        try {
            localStorage.setItem(getStorageKey('sidebar:collapsedSections'), JSON.stringify(sections));
        } catch (e) { console.error(e); }
    };

    useEffect(() => {
        setCollapsedSections(loadCollapsedSections());
    }, [ctx.activeHouseholdId]);

    const toggleSection = (key: string) => {
        setCollapsedSections(prev => {
            const updated = { ...prev, [key]: !prev[key] };
            saveCollapsedSections(updated);
            return updated;
        });
    };

    const withLoading = (key: string, action: () => Promise<void>): (() => void) => {
        return () => {
            if (loadingItems[key]) return;
            setLoadingItems(prev => ({ ...prev, [key]: true }));
            action().finally(() => {
                setLoadingItems(prev => ({ ...prev, [key]: false }));
            });
        };
    };

    const { activeScenarios } = useHomeData();

    return (
        <aside className="sidebar">
            <SidebarHeader />
            <nav className="sidebar-nav">
                <button
                    type="button"
                    className={`sidebar-item sidebar-item-main ${ctx.activeSidebarView === 'home' ? 'active' : ''}`}
                    onClick={ctx.onSelectHome}
                >
                    <SidebarIcon color={SIDEBAR_COLORS.home}><Home /></SidebarIcon>
                    <span className="sidebar-item-label">Все устройства</span>
                </button>

                <SidebarFavorites
                    collapsed={!!collapsedSections['favorites']}
                    onToggle={() => toggleSection('favorites')}
                    loadingItems={loadingItems}
                    withLoading={withLoading}
                    onOpenCameraStream={onOpenCameraStream}
                />

                <SidebarSensors
                    collapsed={!!collapsedSections['sensors']}
                    onToggle={() => toggleSection('sensors')}
                />

                <SidebarRooms
                    collapsed={!!collapsedSections['rooms']}
                    onToggle={() => toggleSection('rooms')}
                />

                <SidebarGroups
                    collapsed={!!collapsedSections['groups']}
                    onToggle={() => toggleSection('groups')}
                />

                {activeScenarios.length > 0 && (
                    <SidebarScenarios
                        collapsed={!!collapsedSections['scenarios']}
                        onToggle={() => toggleSection('scenarios')}
                        loadingItems={loadingItems}
                        withLoading={withLoading}
                        scenarios={activeScenarios}
                    />
                )}
            </nav>
        </aside>
    );
};
