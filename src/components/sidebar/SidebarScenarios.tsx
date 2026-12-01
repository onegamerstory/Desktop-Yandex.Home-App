import React from 'react';
import { YandexScenario } from '../../types/index';
import { getIconForScenario } from '../../constants';
import { useDashboardContext } from '../../contexts/DashboardContext';
import { SidebarSection, SidebarActionItem, SIDEBAR_COLORS } from './SidebarSection';

interface SidebarScenariosProps {
    collapsed: boolean;
    onToggle: () => void;
    loadingItems: Record<string, boolean>;
    withLoading: (key: string, action: () => Promise<void>) => () => void;
    scenarios: YandexScenario[];
}

export const SidebarScenarios: React.FC<SidebarScenariosProps> = ({
    collapsed, onToggle, loadingItems, withLoading, scenarios,
}) => {
    const ctx = useDashboardContext();

    if (scenarios.length === 0) return null;

    return (
        <SidebarSection title="Сценарии" collapsed={collapsed} onToggle={onToggle}>
            {scenarios.map(s => (
                <SidebarActionItem
                    key={s.id}
                    label={s.name}
                    icon={getIconForScenario(s.icon, s.name)}
                    color={SIDEBAR_COLORS.scenario}
                    loading={loadingItems[`scenario:${s.id}`]}
                    onClick={withLoading(`scenario:${s.id}`, () => ctx.onExecuteScenario(s.id))}
                    isFavorite={ctx.favoriteScenarioIds.includes(s.id)}
                    onToggleFavorite={() => ctx.onToggleScenarioFavorite(s.id)}
                />
            ))}
        </SidebarSection>
    );
};
