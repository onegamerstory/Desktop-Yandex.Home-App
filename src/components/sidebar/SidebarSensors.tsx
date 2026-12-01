import React, { useMemo } from 'react';
import { getIconForDevice, isSensorDevice } from '../../constants';
import { useDashboardContext } from '../../contexts/DashboardContext';
import { useHomeData } from '../../hooks/useHomeData';
import { SidebarSection, SidebarActionItem, SIDEBAR_COLORS } from './SidebarSection';

interface SidebarSensorsProps {
    collapsed: boolean;
    onToggle: () => void;
}

export const SidebarSensors: React.FC<SidebarSensorsProps> = ({ collapsed, onToggle }) => {
    const ctx = useDashboardContext();

    const { devicesForHome } = useHomeData();
    const allSensors = useMemo(() => devicesForHome.filter(isSensorDevice), [devicesForHome]);

    if (allSensors.length === 0) return null;

    return (
        <SidebarSection title="Датчики" count={allSensors.length} collapsed={collapsed} onToggle={onToggle}>
            {allSensors.map(d => (
                <SidebarActionItem
                    key={d.id}
                    label={d.name}
                    icon={getIconForDevice(d.type)}
                    color={SIDEBAR_COLORS.sensor}
                    isFavorite={ctx.favoriteDeviceIds.includes(d.id)}
                    onToggleFavorite={() => ctx.onToggleDeviceFavorite(d.id)}
                />
            ))}
        </SidebarSection>
    );
};
