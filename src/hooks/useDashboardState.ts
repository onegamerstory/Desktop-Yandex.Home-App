import { useState, useCallback, useEffect } from 'react';
import { YandexDevice, YandexGroup, YandexModeAction } from '../types/index';
import { buildLightActionGroups, LightActionRequest, LightActionSettings } from '../utils/deviceActions';
import { isSensorDevice, isCameraDevice, isLightDevice, isLightGroup, isFanType, isThermostatType } from '../constants/deviceTypes';
import { SensorDisplayConfig } from '../components/modals/SensorSettingsModal';

// ---- Types ----

interface ModalState {
    showConfirmModal: boolean;
    showSettingsModal: boolean;
    selectedThermostatDevice: YandexDevice | null;
    selectedLightDevice: YandexDevice | null;
    selectedFanDevice: YandexDevice | null;
    selectedLightGroup: YandexGroup | null;
    selectedThermostatGroup: YandexGroup | null;
    selectedFanGroup: YandexGroup | null;
    selectedCameraDevice: YandexDevice | null;
    selectedSensorDevice: YandexDevice | null;
}

interface CollapseState {
    isScenariosCollapsed: boolean;
    isGroupsCollapsed: boolean;
    isDevicesCollapsed: boolean;
    collapsedRooms: Set<string>;
    isUnassignedDevicesCollapsed: boolean;
}

interface EditState {
    isEditMode: boolean;
    hiddenCardIds: Set<string>;
    visibilityChanges: Map<string, boolean>;
}

export interface UseDashboardStateReturn {
    // Modal
    modal: ModalState;
    openThermostatSettings: (device: YandexDevice) => void;
    closeThermostatSettings: () => void;
    openLightSettings: (device: YandexDevice) => void;
    closeLightSettings: () => void;
    openFanSettings: (device: YandexDevice) => void;
    closeFanSettings: () => void;
    openGroupLightSettings: (group: YandexGroup) => void;
    closeLightGroupSettings: () => void;
    openGroupThermostatSettings: (group: YandexGroup) => void;
    closeThermostatGroupSettings: () => void;
    openGroupFanSettings: (group: YandexGroup) => void;
    closeFanGroupSettings: () => void;
    openCameraStream: (device: YandexDevice) => void;
    closeCameraStream: () => void;
    openSensorSettings: (device: YandexDevice) => void;
    closeSensorSettings: () => void;
    setShowConfirmModal: (show: boolean) => void;
    setShowSettingsModal: (show: boolean) => void;

    // Collapse
    collapse: CollapseState;
    toggleScenarios: () => void;
    toggleGroups: () => void;
    toggleDevices: () => void;
    toggleRoom: (roomId: string) => void;
    toggleUnassignedDevices: () => void;

    // Edit
    edit: EditState;
    toggleEditMode: () => void;
    toggleCardVisibility: (cardId: string) => void;
    getEffectiveHidden: (cardId: string) => boolean;
    getIconHiddenState: (cardId: string) => boolean;
    getEffectiveWithChanges: (cardId: string) => boolean;

    // Sensor display config
    sensorDisplayConfig: Record<string, SensorDisplayConfig>;
    setSensorDisplayConfig: (deviceId: string, config: SensorDisplayConfig) => void;

    // Apply handlers
    handleApplyThermostatSettings: (modeActions: YandexModeAction[]) => Promise<void>;
    handleApplyLightBrightness: (settings: LightActionSettings) => Promise<void>;
    handleApplyGroupLightBrightness: (settings: LightActionSettings) => Promise<void>;
    handleApplyGroupThermostatSettings: (modeActions: Array<{ instance: string; value: string }>) => Promise<void>;
    handleApplyFanSettings: (modeActions: Array<{ instance: string; value: any; type?: string }>, turnOn: boolean) => Promise<void>;
    handleApplyGroupFanSettings: (modeActions: Array<{ instance: string; value: any; type?: string }>, turnOn: boolean) => Promise<void>;
    handleOpenDeviceSettings: (device: YandexDevice) => void;
    openGroupSettings: (group: YandexGroup, devices: YandexDevice[]) => void;
}

// ---- Helpers (localStorage) ----

function getStorageKey(baseKey: string, householdId: string | null): string {
    if (!householdId) return baseKey;
    return `${baseKey}:household:${householdId}`;
}

function loadCollapseState(baseKey: string, householdId: string | null, defaultValue: boolean): boolean {
    try {
        const key = getStorageKey(baseKey, householdId);
        const stored = localStorage.getItem(key);
        return stored !== null ? JSON.parse(stored) : defaultValue;
    } catch { return defaultValue; }
}

function saveCollapseState(baseKey: string, householdId: string | null, value: boolean): void {
    try {
        const key = getStorageKey(baseKey, householdId);
        localStorage.setItem(key, JSON.stringify(value));
    } catch (e) { console.error(e); }
}

function loadCollapsedRooms(householdId: string | null): Set<string> {
    try {
        const key = getStorageKey('dashboard:collapsedRooms', householdId);
        const stored = localStorage.getItem(key);
        return stored ? new Set(JSON.parse(stored)) : new Set();
    } catch { return new Set(); }
}

function saveCollapsedRooms(householdId: string | null, rooms: Set<string>): void {
    try {
        const key = getStorageKey('dashboard:collapsedRooms', householdId);
        localStorage.setItem(key, JSON.stringify(Array.from(rooms)));
    } catch (e) { console.error(e); }
}

// ---- Hook ----

export function useDashboardState(
    activeHouseholdId: string | null,
    activeSidebarView: 'home' | 'room' | 'group',
    onSetDeviceMode: (deviceId: string, modeActions: YandexModeAction[], turnOn?: boolean) => Promise<void>,
    onSetLightSettings: (requests: LightActionRequest[], turnOn?: boolean) => Promise<void>,
    data: { devices: YandexDevice[] },
): UseDashboardStateReturn {
    // --- MODAL STATE ---
    const [showConfirmModal, setShowConfirmModal] = useState(false);
    const [showSettingsModal, setShowSettingsModal] = useState(false);
    const [selectedThermostatDevice, setSelectedThermostatDevice] = useState<YandexDevice | null>(null);
    const [selectedLightDevice, setSelectedLightDevice] = useState<YandexDevice | null>(null);
    const [selectedFanDevice, setSelectedFanDevice] = useState<YandexDevice | null>(null);
    const [selectedLightGroup, setSelectedLightGroup] = useState<YandexGroup | null>(null);
    const [selectedThermostatGroup, setSelectedThermostatGroup] = useState<YandexGroup | null>(null);
    const [selectedFanGroup, setSelectedFanGroup] = useState<YandexGroup | null>(null);
    const [selectedCameraDevice, setSelectedCameraDevice] = useState<YandexDevice | null>(null);
    const [selectedSensorDevice, setSelectedSensorDevice] = useState<YandexDevice | null>(null);

    // --- SENSOR DISPLAY CONFIG ---
    const loadSensorDisplayConfig = (householdId: string | null): Record<string, SensorDisplayConfig> => {
        try {
            const key = getStorageKey('dashboard:sensorDisplayConfig', householdId);
            const stored = localStorage.getItem(key);
            return stored ? JSON.parse(stored) : {};
        } catch { return {}; }
    };

    const saveSensorDisplayConfig = (householdId: string | null, config: Record<string, SensorDisplayConfig>): void => {
        try {
            const key = getStorageKey('dashboard:sensorDisplayConfig', householdId);
            localStorage.setItem(key, JSON.stringify(config));
        } catch (e) { console.error(e); }
    };

    const [sensorDisplayConfig, setSensorDisplayConfigState] = useState<Record<string, SensorDisplayConfig>>(() =>
        loadSensorDisplayConfig(activeHouseholdId)
    );

    const setSensorDisplayConfig = useCallback((deviceId: string, config: SensorDisplayConfig) => {
        setSensorDisplayConfigState(prev => {
            const newConfig = { ...prev, [deviceId]: config };
            saveSensorDisplayConfig(activeHouseholdId, newConfig);
            return newConfig;
        });
    }, [activeHouseholdId]);

    // --- COLLAPSE STATE ---
    const [isScenariosCollapsed, setIsScenariosCollapsed] = useState(() =>
        loadCollapseState('dashboard:scenariosCollapsed', activeHouseholdId, false)
    );
    const [isGroupsCollapsed, setIsGroupsCollapsed] = useState(() =>
        loadCollapseState('dashboard:groupsCollapsed', activeHouseholdId, false)
    );
    const [isDevicesCollapsed, setIsDevicesCollapsed] = useState(() =>
        loadCollapseState('dashboard:devicesCollapsed', activeHouseholdId, false)
    );
    const [collapsedRooms, setCollapsedRooms] = useState<Set<string>>(() =>
        loadCollapsedRooms(activeHouseholdId)
    );
    const [isUnassignedDevicesCollapsed, setIsUnassignedDevicesCollapsed] = useState(() =>
        loadCollapseState('dashboard:unassignedDevicesCollapsed', activeHouseholdId, false)
    );

    // --- EDIT STATE ---
    const [isEditMode, setIsEditMode] = useState(false);

    const [hiddenCardIds, setHiddenCardIds] = useState<Set<string>>(() => {
        try {
            const key = getStorageKey('dashboard:hiddenCardIds', activeHouseholdId);
            const stored = localStorage.getItem(key);
            return stored ? new Set(JSON.parse(stored)) : new Set();
        } catch { return new Set(); }
    });

    const [visibilityChanges, setVisibilityChanges] = useState<Map<string, boolean>>(new Map());

    const saveHiddenCardIds = (householdId: string | null, ids: Set<string>) => {
        try {
            const key = getStorageKey('dashboard:hiddenCardIds', householdId);
            localStorage.setItem(key, JSON.stringify(Array.from(ids)));
        } catch (e) { console.error(e); }
    };

    const toggleEditMode = useCallback(() => {
        setIsEditMode(prev => {
            if (prev) {
                // Exiting edit mode — apply pending changes
                const newHidden: Set<string> = new Set(hiddenCardIds);
                visibilityChanges.forEach((shouldHide, cardId) => {
                    if (shouldHide) newHidden.add(cardId);
                    else newHidden.delete(cardId);
                });
                setHiddenCardIds(newHidden);
                saveHiddenCardIds(activeHouseholdId, newHidden);
                setVisibilityChanges(new Map());
            }
            return !prev;
        });
    }, [hiddenCardIds, visibilityChanges, activeHouseholdId]);

    const getEffectiveWithChanges = useCallback((cardId: string): boolean => {
        const baseHidden = hiddenCardIds.has(cardId);
        if (visibilityChanges.has(cardId)) return visibilityChanges.get(cardId)!;
        return baseHidden;
    }, [hiddenCardIds, visibilityChanges]);

    const toggleCardVisibility = useCallback((cardId: string) => {
        setVisibilityChanges(prev => {
            const newChanges = new Map(prev);
            const currentEffective = hiddenCardIds.has(cardId);
            const pending = prev.get(cardId);
            const effective = pending !== undefined ? pending : currentEffective;
            newChanges.set(cardId, !effective);
            return newChanges;
        });
    }, [hiddenCardIds]);

    const getEffectiveHidden = useCallback((cardId: string): boolean => {
        if (isEditMode) return false;
        return hiddenCardIds.has(cardId);
    }, [isEditMode, hiddenCardIds]);

    const getIconHiddenState = useCallback((cardId: string): boolean => {
        if (isEditMode) {
            const baseHidden = hiddenCardIds.has(cardId);
            if (visibilityChanges.has(cardId)) return visibilityChanges.get(cardId)!;
            return baseHidden;
        }
        return hiddenCardIds.has(cardId);
    }, [isEditMode, hiddenCardIds, visibilityChanges]);

    // --- EFFECT: сброс edit mode при смене вида ---
    useEffect(() => {
        if (activeSidebarView !== 'home') {
            setIsEditMode(false);
        }
    }, [activeSidebarView]);

    // --- EFFECT: загрузка collapse state при смене household ---
    useEffect(() => {
        setIsScenariosCollapsed(loadCollapseState('dashboard:scenariosCollapsed', activeHouseholdId, false));
        setIsGroupsCollapsed(loadCollapseState('dashboard:groupsCollapsed', activeHouseholdId, false));
        setIsDevicesCollapsed(loadCollapseState('dashboard:devicesCollapsed', activeHouseholdId, false));
        setCollapsedRooms(loadCollapsedRooms(activeHouseholdId));
        setIsUnassignedDevicesCollapsed(loadCollapseState('dashboard:unassignedDevicesCollapsed', activeHouseholdId, false));
        try {
            const key = getStorageKey('dashboard:hiddenCardIds', activeHouseholdId);
            const stored = localStorage.getItem(key);
            setHiddenCardIds(stored ? new Set(JSON.parse(stored)) : new Set());
        } catch { setHiddenCardIds(new Set()); }
        setVisibilityChanges(new Map());
        setSensorDisplayConfigState(loadSensorDisplayConfig(activeHouseholdId));
    }, [activeHouseholdId]);

    // --- Collapse toggle handlers ---
    const toggleScenarios = useCallback(() => {
        setIsScenariosCollapsed(prev => {
            const newValue = !prev;
            saveCollapseState('dashboard:scenariosCollapsed', activeHouseholdId, newValue);
            return newValue;
        });
    }, [activeHouseholdId]);

    const toggleGroups = useCallback(() => {
        setIsGroupsCollapsed(prev => {
            const newValue = !prev;
            saveCollapseState('dashboard:groupsCollapsed', activeHouseholdId, newValue);
            return newValue;
        });
    }, [activeHouseholdId]);

    const toggleDevices = useCallback(() => {
        setIsDevicesCollapsed(prev => {
            const newValue = !prev;
            saveCollapseState('dashboard:devicesCollapsed', activeHouseholdId, newValue);
            return newValue;
        });
    }, [activeHouseholdId]);

    const toggleRoom = useCallback((roomId: string) => {
        setCollapsedRooms(prev => {
            const newCollapsedRooms: Set<string> = new Set(prev);
            if (newCollapsedRooms.has(roomId)) newCollapsedRooms.delete(roomId);
            else newCollapsedRooms.add(roomId);
            saveCollapsedRooms(activeHouseholdId, newCollapsedRooms);
            return newCollapsedRooms;
        });
    }, [activeHouseholdId]);

    const toggleUnassignedDevices = useCallback(() => {
        setIsUnassignedDevicesCollapsed(prev => {
            const newValue = !prev;
            saveCollapseState('dashboard:unassignedDevicesCollapsed', activeHouseholdId, newValue);
            return newValue;
        });
    }, [activeHouseholdId]);

    // --- Modal open/close handlers ---
    const openThermostatSettings = useCallback((device: YandexDevice) => {
        setSelectedThermostatDevice(device);
    }, []);

    const closeThermostatSettings = useCallback(() => {
        setSelectedThermostatDevice(null);
    }, []);

    const openLightSettings = useCallback((device: YandexDevice) => {
        setSelectedLightDevice(device);
    }, []);

    const closeLightSettings = useCallback(() => {
        setSelectedLightDevice(null);
    }, []);

    const openFanSettings = useCallback((device: YandexDevice) => {
        setSelectedFanDevice(device);
    }, []);

    const closeFanSettings = useCallback(() => {
        setSelectedFanDevice(null);
    }, []);

    const openGroupLightSettings = useCallback((group: YandexGroup) => {
        setSelectedLightGroup(group);
    }, []);

    const closeLightGroupSettings = useCallback(() => {
        setSelectedLightGroup(null);
    }, []);

    const openGroupThermostatSettings = useCallback((group: YandexGroup) => {
        setSelectedThermostatGroup(group);
    }, []);

    const closeThermostatGroupSettings = useCallback(() => {
        setSelectedThermostatGroup(null);
    }, []);

    const openGroupFanSettings = useCallback((group: YandexGroup) => {
        setSelectedFanGroup(group);
    }, []);

    const closeFanGroupSettings = useCallback(() => {
        setSelectedFanGroup(null);
    }, []);

    const openCameraStream = useCallback((device: YandexDevice) => {
        setSelectedCameraDevice(device);
    }, []);

    const closeCameraStream = useCallback(() => {
        setSelectedCameraDevice(null);
    }, []);

    const openSensorSettings = useCallback((device: YandexDevice) => {
        setSelectedSensorDevice(device);
    }, []);

    const closeSensorSettings = useCallback(() => {
        setSelectedSensorDevice(null);
    }, []);

    const handleOpenDeviceSettings = useCallback((device: YandexDevice) => {
        if (isCameraDevice(device)) {
            openCameraStream(device);
            return;
        }
        if (isSensorDevice(device)) {
            openSensorSettings(device);
            return;
        }
        if (isLightDevice(device.type)) openLightSettings(device);
        else if (isFanType(device.type)) openFanSettings(device);
        else openThermostatSettings(device);
    }, [openCameraStream, openLightSettings, openFanSettings, openThermostatSettings, openSensorSettings]);

    /** Opens the settings sheet that matches the device types of a group (light / climate / fan). */
    const openGroupSettings = useCallback((group: YandexGroup, devices: YandexDevice[]) => {
        const groupDevices = devices.filter(d => group.devices.includes(d.id));
        if (groupDevices.length === 0) return;
        if (isLightGroup(groupDevices)) openGroupLightSettings(group);
        else if (groupDevices.every(d => isThermostatType(d.type))) openGroupThermostatSettings(group);
        else if (groupDevices.every(d => isFanType(d.type))) openGroupFanSettings(group);
    }, [openGroupLightSettings, openGroupThermostatSettings, openGroupFanSettings]);

    // --- Apply handlers ---

    const handleApplyThermostatSettings = useCallback(async (modeActions: YandexModeAction[]) => {
        if (!selectedThermostatDevice) return;
        await onSetDeviceMode(selectedThermostatDevice.id, modeActions, true);
    }, [selectedThermostatDevice, onSetDeviceMode]);

    const handleApplyLightBrightness = useCallback(async (settings: LightActionSettings) => {
        if (!selectedLightDevice) return;
        const actionGroups = buildLightActionGroups(settings);
        if (actionGroups.length > 0) {
            await onSetLightSettings([{ deviceId: selectedLightDevice.id, actionGroups }], true);
        }
    }, [selectedLightDevice, onSetLightSettings]);

    const handleApplyGroupLightBrightness = useCallback(async (settings: LightActionSettings) => {
        if (!selectedLightGroup) return;
        const groupDevices = data.devices.filter(d => selectedLightGroup.devices.includes(d.id));
        if (groupDevices.length === 0) return;
        const actionGroups = buildLightActionGroups(settings);
        if (actionGroups.length > 0) {
            const requests = groupDevices.map(device => ({ deviceId: device.id, actionGroups }));
            await onSetLightSettings(requests, true);
        }
    }, [selectedLightGroup, data.devices, onSetLightSettings]);

    const handleApplyGroupThermostatSettings = useCallback(async (modeActions: Array<{ instance: string; value: string }>) => {
        if (!selectedThermostatGroup) return;
        const groupDevices = data.devices.filter(d => selectedThermostatGroup.devices.includes(d.id));
        if (groupDevices.length === 0) return;
        const updatePromises = groupDevices.map(async (device) => {
            if (modeActions.length > 0) await onSetDeviceMode(device.id, modeActions as YandexModeAction[], true);
        });
        await Promise.all(updatePromises);
    }, [selectedThermostatGroup, data.devices, onSetDeviceMode]);

    const handleApplyFanSettings = useCallback(async (modeActions: Array<{ instance: string; value: any; type?: string }>, turnOn: boolean = false) => {
        if (!selectedFanDevice) return;
        await onSetDeviceMode(selectedFanDevice.id, modeActions as YandexModeAction[], turnOn);
    }, [selectedFanDevice, onSetDeviceMode]);

    const handleApplyGroupFanSettings = useCallback(async (modeActions: Array<{ instance: string; value: any; type?: string }>, turnOn: boolean = false) => {
        if (!selectedFanGroup) return;
        const groupDevices = data.devices.filter(d => selectedFanGroup.devices.includes(d.id));
        if (groupDevices.length === 0) return;
        const updatePromises = groupDevices.map(async (device) => {
            if (modeActions.length > 0) await onSetDeviceMode(device.id, modeActions as YandexModeAction[], turnOn);
        });
        await Promise.all(updatePromises);
    }, [selectedFanGroup, data.devices, onSetDeviceMode]);

    // --- EFFECT: авто-скрытие сценариев если их нет ---
    // Note: activeScenarios length check needs to be passed from Dashboard's computed data.
    // This is a placeholder that will be called from Dashboard with the right value.
    // The actual invocation will happen in Dashboard via a separate effect using this hook's
    // setIsScenariosCollapsed and saveCollapseState directly if needed.

    return {
        // Modal
        modal: {
            showConfirmModal,
            showSettingsModal,
            selectedThermostatDevice,
            selectedLightDevice,
            selectedFanDevice,
            selectedLightGroup,
            selectedThermostatGroup,
            selectedFanGroup,
            selectedCameraDevice,
            selectedSensorDevice,
        },
        openThermostatSettings,
        closeThermostatSettings,
        openLightSettings,
        closeLightSettings,
        openFanSettings,
        closeFanSettings,
        openGroupLightSettings,
        closeLightGroupSettings,
        openGroupThermostatSettings,
        closeThermostatGroupSettings,
        openGroupFanSettings,
        closeFanGroupSettings,
        openCameraStream,
        closeCameraStream,
        openSensorSettings,
        closeSensorSettings,
        setShowConfirmModal,
        setShowSettingsModal,

        // Collapse
        collapse: {
            isScenariosCollapsed,
            isGroupsCollapsed,
            isDevicesCollapsed,
            collapsedRooms,
            isUnassignedDevicesCollapsed,
        },
        toggleScenarios,
        toggleGroups,
        toggleDevices,
        toggleRoom,
        toggleUnassignedDevices,

        // Edit
        edit: {
            isEditMode,
            hiddenCardIds,
            visibilityChanges,
        },
        toggleEditMode,
        toggleCardVisibility,
        getEffectiveHidden,
        getIconHiddenState,
        getEffectiveWithChanges,

        // Sensor display config
        sensorDisplayConfig,
        setSensorDisplayConfig,

        // Apply handlers
        handleApplyThermostatSettings,
        handleApplyLightBrightness,
        handleApplyGroupLightBrightness,
        handleApplyGroupThermostatSettings,
        handleApplyFanSettings,
        handleApplyGroupFanSettings,
        handleOpenDeviceSettings,
        openGroupSettings,
    };
}
