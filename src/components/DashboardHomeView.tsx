import React from 'react';
import { YandexRoom, YandexDevice, YandexGroup, YandexScenario } from '../types/index';
import { ScenarioCard } from './cards/ScenarioCard';
import { GroupCard } from './cards/GroupCard';
import { DeviceCardAdapter } from './cards/DeviceCardAdapter';
import { DeviceGrid } from './cards/DeviceGrid';
import { useDashboardContext } from '../contexts/DashboardContext';
import { UseDashboardStateReturn } from '../hooks/useDashboardState';
import { Building2, SquareSquare, ScrollText, Lightbulb, Star, ChevronDown, Image as ImageIcon } from 'lucide-react';

interface DashboardHomeViewProps {
    state: UseDashboardStateReturn;
    roomsForHome: YandexRoom[];
    groupsForHome: YandexGroup[];
    devicesForHome: YandexDevice[];
    activeScenarios: YandexScenario[];
    favoriteScenarios: YandexScenario[];
    favoriteDevices: YandexDevice[];
    favoriteGroups: YandexGroup[];
    favoriteSensorDevices: YandexDevice[];
    favoriteNonSensorDevices: YandexDevice[];
    visibleFavoriteScenarios: YandexScenario[];
    visibleFavoriteDevices: YandexDevice[];
    visibleFavoriteSensorDevices: YandexDevice[];
    visibleFavoriteNonSensorDevices: YandexDevice[];
    visibleFavoriteGroups: YandexGroup[];
    hasFavorites: boolean;
    hasFavoriteSensors: boolean;
    onOpenBackgroundSettings: (roomId: string) => void;
}

const SubsectionHeader: React.FC<{ title: string; count: number }> = ({ title, count }) => (
    <div className="subsection-header">
        {title}
        <span className="section-count">{count}</span>
    </div>
);

export const DashboardHomeView: React.FC<DashboardHomeViewProps> = ({
    state,
    roomsForHome,
    groupsForHome,
    devicesForHome,
    activeScenarios,
    favoriteScenarios,
    favoriteDevices,
    favoriteGroups,
    favoriteSensorDevices,
    favoriteNonSensorDevices,
    visibleFavoriteScenarios,
    visibleFavoriteDevices,
    visibleFavoriteSensorDevices,
    visibleFavoriteNonSensorDevices,
    visibleFavoriteGroups,
    hasFavorites,
    hasFavoriteSensors,
    onOpenBackgroundSettings,
}) => {
    const ctx = useDashboardContext();

    // ---- Render helpers ----
    const renderDevice = (dev: YandexDevice) => (
        <DeviceCardAdapter key={dev.id} device={dev} onToggle={ctx.onToggleDevice} isFavorite={ctx.favoriteDeviceIds.includes(dev.id)} onToggleFavorite={ctx.onToggleDeviceFavorite} onOpenSettings={state.handleOpenDeviceSettings} onOpenCameraStream={state.openCameraStream} isEditMode={state.edit.isEditMode} iconHiddenState={state.getIconHiddenState(`device_${dev.id}`)} onToggleVisibility={() => state.toggleCardVisibility(`device_${dev.id}`)} sensorDisplayConfig={state.sensorDisplayConfig} />
    );

    const stats = [
        { label: 'Домов', value: ctx.households.length, icon: <Building2 />, color: '#8E8E93' },
        { label: 'Комнат', value: roomsForHome.length, icon: <SquareSquare />, color: '#0A84FF' },
        { label: 'Сценариев', value: activeScenarios.length, icon: <ScrollText />, color: 'var(--accent)' },
        { label: 'Устройств', value: devicesForHome.length, icon: <Lightbulb />, color: '#FF9F0A' },
    ];

    const renderGroup = (group: YandexGroup) => (
        <GroupCard
            key={group.id}
            group={group}
            devices={devicesForHome}
            onToggleGroup={ctx.onToggleGroup}
            onToggleDevice={ctx.onToggleDevice}
            favoriteDeviceIds={ctx.favoriteDeviceIds}
            onToggleDeviceFavorite={ctx.onToggleDeviceFavorite}
            isFavorite={ctx.favoriteGroupIds.includes(group.id)}
            onToggleFavorite={ctx.onToggleGroupFavorite}
            onOpenSettings={state.handleOpenDeviceSettings}
            onOpenCameraStream={state.openCameraStream}
            sensorDisplayConfig={state.sensorDisplayConfig}
            onOpenGroupSettings={g => state.openGroupSettings(g, devicesForHome)}
            isEditMode={state.edit.isEditMode}
            getEffectiveHidden={state.getEffectiveHidden}
            getIconHiddenState={state.getIconHiddenState}
            onToggleDeviceVisibility={state.toggleCardVisibility}
        />
    );

    const renderStatsRow = () => (
        <div className="stats-row">
            {stats.map(stat => (
                <div key={stat.label} className="stat-chip">
                    <span className="stat-chip-icon" style={{ background: stat.color }}>{stat.icon}</span>
                    <span className="stat-chip-text">
                        <span className="stat-chip-label">{stat.label}</span>
                        <span className="stat-chip-value">{stat.value}</span>
                    </span>
                </div>
            ))}
        </div>
    );

    const renderFavoritesSection = () => {
        if (!hasFavorites) return null;
        return (
            <section className="favorites-section">
                <div className="favorites-title">
                    <Star />
                    <h2>Избранное</h2>
                </div>

                {/* Sensors — first at the top */}
                {visibleFavoriteSensorDevices.length > 0 && (
                    <>
                        <SubsectionHeader title="Датчики" count={visibleFavoriteSensorDevices.length} />
                        <div className="device-grid">
                            {visibleFavoriteSensorDevices.map(renderDevice)}
                        </div>
                    </>
                )}

                {visibleFavoriteScenarios.length > 0 && (
                    <>
                        <SubsectionHeader title="Сценарии" count={visibleFavoriteScenarios.length} />
                        <div className="scenario-grid">
                            {visibleFavoriteScenarios.map(scenario => (
                                <ScenarioCard
                                    key={scenario.id}
                                    scenario={scenario}
                                    onExecute={ctx.onExecuteScenario}
                                    isFavorite={true}
                                    onToggleFavorite={ctx.onToggleScenarioFavorite}
                                    isEditMode={state.edit.isEditMode}
                                    iconHiddenState={state.getIconHiddenState(`scenario_${scenario.id}`)}
                                    onToggleVisibility={() => state.toggleCardVisibility(`scenario_${scenario.id}`)}
                                />
                            ))}
                        </div>
                    </>
                )}

                {visibleFavoriteNonSensorDevices.length > 0 && (
                    <>
                        <SubsectionHeader title="Устройства" count={visibleFavoriteNonSensorDevices.length} />
                        <div className="device-grid">
                            {visibleFavoriteNonSensorDevices.map(renderDevice)}
                        </div>
                    </>
                )}

                {visibleFavoriteGroups.length > 0 && (
                    <>
                        <SubsectionHeader title="Группы" count={visibleFavoriteGroups.length} />
                        {visibleFavoriteGroups.map(renderGroup)}
                    </>
                )}
            </section>
        );
    };

    return (
        <>
            {renderStatsRow()}
            {renderFavoritesSection()}

            {roomsForHome.map(room => {
                const roomDevices = devicesForHome.filter(d => room.devices.includes(d.id));
                if (roomDevices.length === 0) return null;
                const isRoomCollapsed = state.collapse.collapsedRooms.has(room.id);

                // Separate standalone devices and devices that belong to groups
                const groupedDeviceIds = new Set(
                    groupsForHome
                        .filter(g => g.devices.some(deviceId => roomDevices.some(d => d.id === deviceId)))
                        .flatMap(g => g.devices)
                );
                const standaloneDevices = roomDevices.filter(d => !groupedDeviceIds.has(d.id));
                const roomGroups = groupsForHome.filter(g => g.devices.some(deviceId => roomDevices.some(d => d.id === deviceId)));

                return (
                    <div key={room.id} className="room-section">
                        <div className="room-header">
                            <button type="button" className="room-header-toggle" onClick={() => state.toggleRoom(room.id)} aria-expanded={!isRoomCollapsed}>
                                <h2>{room.name}</h2>
                                <ChevronDown className={`chevron ${isRoomCollapsed ? 'is-collapsed' : ''}`} />
                            </button>
                            <span className="room-count">{roomDevices.length}</span>
                            <button
                                type="button"
                                className="header-btn room-background-settings"
                                title={`Настроить фон: ${room.name}`}
                                aria-label={`Настроить фон: ${room.name}`}
                                onClick={event => {
                                    event.stopPropagation();
                                    onOpenBackgroundSettings(room.id);
                                }}
                            >
                                <ImageIcon className="w-4 h-4" />
                            </button>
                        </div>
                        {!isRoomCollapsed && (
                            <>
                                <DeviceGrid
                                    devices={standaloneDevices.filter(d => !state.getEffectiveHidden(`device_${d.id}`))}
                                    renderDevice={renderDevice}
                                />

                                {roomGroups.map(renderGroup)}
                            </>
                        )}
                    </div>
                );
            })}

            {/* Unassigned Devices */}
            {(() => {
                const assignedIds = new Set(roomsForHome.flatMap(r => r.devices));
                const unassignedDevices = devicesForHome.filter(d => !assignedIds.has(d.id));
                if (unassignedDevices.length === 0) return null;
                return (
                    <div className="room-section">
                        <div className="room-header">
                            <button type="button" className="room-header-toggle" onClick={state.toggleUnassignedDevices} aria-expanded={!state.collapse.isUnassignedDevicesCollapsed}>
                                <h2>Без комнаты</h2>
                                <ChevronDown className={`chevron ${state.collapse.isUnassignedDevicesCollapsed ? 'is-collapsed' : ''}`} />
                            </button>
                            <span className="room-count">{unassignedDevices.length}</span>
                        </div>
                        {!state.collapse.isUnassignedDevicesCollapsed && (
                            <DeviceGrid
                                devices={unassignedDevices.filter(d => !state.getEffectiveHidden(`device_${d.id}`))}
                                renderDevice={renderDevice}
                            />
                        )}
                    </div>
                );
            })()}

            {/* Scenarios Section */}
            {activeScenarios.length > 0 && (
                <section className="room-section">
                    <div className="room-header">
                        <button type="button" className="room-header-toggle" onClick={state.toggleScenarios} aria-expanded={!state.collapse.isScenariosCollapsed}>
                            <h2>Сценарии</h2>
                            <ChevronDown className={`chevron ${state.collapse.isScenariosCollapsed ? 'is-collapsed' : ''}`} />
                        </button>
                        <span className="room-count">{activeScenarios.filter(s => !state.getEffectiveHidden(`scenario_${s.id}`)).length}</span>
                    </div>
                    {!state.collapse.isScenariosCollapsed && (
                        <>
                            {activeScenarios.length === 0 ? (
                                <div className="empty-state"><p>У вас нет активных сценариев.</p></div>
                            ) : (
                                <div className="scenario-grid">
                                    {activeScenarios.map(scenario => {
                                        const cardId = `scenario_${scenario.id}`;
                                        const isHidden = state.getEffectiveHidden(cardId);
                                        if (!state.edit.isEditMode && isHidden) return null;
                                        return (
                                            <ScenarioCard
                                                key={scenario.id}
                                                scenario={scenario}
                                                onExecute={ctx.onExecuteScenario}
                                                isFavorite={ctx.favoriteScenarioIds.includes(scenario.id)}
                                                onToggleFavorite={ctx.onToggleScenarioFavorite}
                                                isEditMode={state.edit.isEditMode}
                                                iconHiddenState={state.getIconHiddenState(cardId)}
                                                onToggleVisibility={() => state.toggleCardVisibility(cardId)}
                                            />
                                        );
                                    })}
                                </div>
                            )}
                        </>
                    )}
                </section>
            )}
        </>
    );
};
