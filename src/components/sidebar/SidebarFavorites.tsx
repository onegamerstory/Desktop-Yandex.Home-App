import React, { useMemo } from 'react';
import { YandexDevice } from '../../types/index';
import { LayoutGrid } from 'lucide-react';
import { getIconForScenario, getIconForDevice, getDeviceTint, isCameraDevice, isSensorDevice } from '../../constants';
import { SidebarSection, SidebarActionItem, SIDEBAR_COLORS } from './SidebarSection';
import { useDashboardContext } from '../../contexts/DashboardContext';
import { useHomeData } from '../../hooks/useHomeData';

interface SidebarFavoritesProps {
    collapsed: boolean;
    onToggle: () => void;
    loadingItems: Record<string, boolean>;
    withLoading: (key: string, action: () => Promise<void>) => () => void;
    onOpenCameraStream?: (device: YandexDevice) => void;
}

export const SidebarFavorites: React.FC<SidebarFavoritesProps> = ({
    collapsed, onToggle, loadingItems, withLoading, onOpenCameraStream,
}) => {
    const ctx = useDashboardContext();

    const { devicesForHome, groupsForHome } = useHomeData();

    const favoriteScenarios = useMemo(
        () => ctx.data.scenarios.filter(s => s.is_active && ctx.favoriteScenarioIds.includes(s.id)),
        [ctx.data.scenarios, ctx.favoriteScenarioIds]
    );

    const favoriteDevices = useMemo(
        () => devicesForHome.filter(d => ctx.favoriteDeviceIds.includes(d.id)),
        [devicesForHome, ctx.favoriteDeviceIds]
    );

    const favoriteGroups = useMemo(
        () => groupsForHome.filter(g => ctx.favoriteGroupIds.includes(g.id)),
        [groupsForHome, ctx.favoriteGroupIds]
    );

    const favoriteSensorDevices = useMemo(
        () => favoriteDevices.filter(d => isSensorDevice(d)).sort((a, b) => a.name.localeCompare(b.name)),
        [favoriteDevices]
    );

    const favoriteRegularDevices = useMemo(
        () => favoriteDevices.filter(d => !isSensorDevice(d)).sort((a, b) => a.name.localeCompare(b.name)),
        [favoriteDevices]
    );

    const hasFavorites = favoriteScenarios.length > 0 || favoriteDevices.length > 0 || favoriteGroups.length > 0;
    if (!hasFavorites) return null;

    const isDeviceOn = (capabilities: YandexDevice['capabilities']) =>
        capabilities?.find(c => c.type === 'devices.capabilities.on_off')?.state?.value === true;

    const deviceItem = (d: YandexDevice) => (
        <SidebarActionItem
            key={d.id}
            label={d.name}
            icon={getIconForDevice(d.type)}
            color={getDeviceTint(d.type)}
            loading={loadingItems[`device:${d.id}`]}
            onClick={withLoading(`device:${d.id}`, async () => {
                if (isCameraDevice(d) && onOpenCameraStream) {
                    onOpenCameraStream(d);
                    return;
                }
                await ctx.onToggleDevice(d.id, isDeviceOn(d.capabilities));
            })}
            isFavorite
            onToggleFavorite={() => ctx.onToggleDeviceFavorite(d.id)}
        />
    );

    return (
        <SidebarSection title="Избранное" collapsed={collapsed} onToggle={onToggle}>
            {favoriteScenarios.map(s => (
                <SidebarActionItem
                    key={s.id}
                    label={s.name}
                    icon={getIconForScenario(s.icon, s.name)}
                    color={SIDEBAR_COLORS.scenario}
                    loading={loadingItems[`scenario:${s.id}`]}
                    onClick={withLoading(`scenario:${s.id}`, () => ctx.onExecuteScenario(s.id))}
                    isFavorite
                    onToggleFavorite={() => ctx.onToggleScenarioFavorite(s.id)}
                />
            ))}
            {favoriteSensorDevices.slice(0, 5).map(deviceItem)}
            {favoriteRegularDevices.slice(0, 5).map(deviceItem)}
            {favoriteGroups.map(g => (
                <SidebarActionItem
                    key={g.id}
                    label={g.name}
                    icon={<LayoutGrid />}
                    color={SIDEBAR_COLORS.group}
                    loading={loadingItems[`group:${g.id}`]}
                    onClick={withLoading(`group:${g.id}`, () => ctx.onToggleGroup(g.id, isDeviceOn(g.capabilities)))}
                    isFavorite
                    onToggleFavorite={() => ctx.onToggleGroupFavorite(g.id)}
                />
            ))}
        </SidebarSection>
    );
};
