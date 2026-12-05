import { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { YandexDevice, YandexGroup, YandexModeAction } from '../types/index';
import { buildLightActionGroups, LightActionRequest, LightActionSettings } from '../utils/deviceActions';
import { isSensorDevice, isCameraDevice, isLightDevice, isLightGroup, isFanType, isThermostatType } from '../constants/deviceTypes';
import { SensorDisplayConfig } from '../constants/sensors';
import { householdStorageKey, readStoredJson, SENSOR_DISPLAY_CONFIG_KEY, writeStoredJson } from '../utils/storage';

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

// ---- Helpers ----

type Updater<T> = T | ((prev: T) => T);

/** State persisted in localStorage per household; reloaded when the household changes. */
function useHouseholdStorage<T>(baseKey: string, householdId: string | null, fallback: T) {
    const key = householdStorageKey(baseKey, householdId);
    const fallbackRef = useRef(fallback);
    const [value, setValue] = useState<T>(() => readStoredJson(key, fallback));

    useEffect(() => {
        setValue(readStoredJson(key, fallbackRef.current));
    }, [key]);

    const update = useCallback((next: Updater<T>) => {
        setValue(prev => {
            const resolved = typeof next === 'function' ? (next as (prev: T) => T)(prev) : next;
            writeStoredJson(key, resolved);
            return resolved;
        });
    }, [key]);

    return [value, update] as const;
}

/** A persisted collapse flag with its toggle. */
function useCollapseFlag(baseKey: string, householdId: string | null) {
    const [collapsed, setCollapsed] = useHouseholdStorage(baseKey, householdId, false);
    const toggle = useCallback(() => setCollapsed(prev => !prev), [setCollapsed]);
    return [collapsed, toggle] as const;
}

/** The entity a settings sheet is open for, with open/close callbacks. */
function useSelection<T>() {
    const [selected, setSelected] = useState<T | null>(null);
    const open = useCallback((item: T) => setSelected(item), []);
    const close = useCallback(() => setSelected(null), []);
    return [selected, open, close] as const;
}

const toggleInList = (list: string[], id: string) =>
    list.includes(id) ? list.filter(item => item !== id) : [...list, id];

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
    const [selectedThermostatDevice, openThermostatSettings, closeThermostatSettings] = useSelection<YandexDevice>();
    const [selectedLightDevice, openLightSettings, closeLightSettings] = useSelection<YandexDevice>();
    const [selectedFanDevice, openFanSettings, closeFanSettings] = useSelection<YandexDevice>();
    const [selectedLightGroup, openGroupLightSettings, closeLightGroupSettings] = useSelection<YandexGroup>();
    const [selectedThermostatGroup, openGroupThermostatSettings, closeThermostatGroupSettings] = useSelection<YandexGroup>();
    const [selectedFanGroup, openGroupFanSettings, closeFanGroupSettings] = useSelection<YandexGroup>();
    const [selectedCameraDevice, openCameraStream, closeCameraStream] = useSelection<YandexDevice>();
    const [selectedSensorDevice, openSensorSettings, closeSensorSettings] = useSelection<YandexDevice>();

    // --- SENSOR DISPLAY CONFIG ---
    const [sensorDisplayConfig, setSensorDisplayConfigState] =
        useHouseholdStorage<Record<string, SensorDisplayConfig>>(SENSOR_DISPLAY_CONFIG_KEY, activeHouseholdId, {});

    const setSensorDisplayConfig = useCallback((deviceId: string, config: SensorDisplayConfig) => {
        setSensorDisplayConfigState(prev => ({ ...prev, [deviceId]: config }));
    }, [setSensorDisplayConfigState]);

    // --- COLLAPSE STATE ---
    const [isScenariosCollapsed, toggleScenarios] = useCollapseFlag('dashboard:scenariosCollapsed', activeHouseholdId);
    const [isGroupsCollapsed, toggleGroups] = useCollapseFlag('dashboard:groupsCollapsed', activeHouseholdId);
    const [isDevicesCollapsed, toggleDevices] = useCollapseFlag('dashboard:devicesCollapsed', activeHouseholdId);
    const [isUnassignedDevicesCollapsed, toggleUnassignedDevices] =
        useCollapseFlag('dashboard:unassignedDevicesCollapsed', activeHouseholdId);
    const [collapsedRoomIds, setCollapsedRoomIds] = useHouseholdStorage<string[]>('dashboard:collapsedRooms', activeHouseholdId, []);
    const collapsedRooms = useMemo(() => new Set(collapsedRoomIds), [collapsedRoomIds]);

    const toggleRoom = useCallback((roomId: string) => {
        setCollapsedRoomIds(ids => toggleInList(ids, roomId));
    }, [setCollapsedRoomIds]);

    // --- EDIT STATE ---
    const [isEditMode, setIsEditMode] = useState(false);
    const [hiddenCardIdList, setHiddenCardIdList] = useHouseholdStorage<string[]>('dashboard:hiddenCardIds', activeHouseholdId, []);
    const hiddenCardIds = useMemo(() => new Set(hiddenCardIdList), [hiddenCardIdList]);
    /** Pending (unsaved) visibility edits: cardId → should be hidden. */
    const [visibilityChanges, setVisibilityChanges] = useState<Map<string, boolean>>(new Map());

    const getEffectiveWithChanges = useCallback((cardId: string): boolean =>
        visibilityChanges.get(cardId) ?? hiddenCardIds.has(cardId),
    [hiddenCardIds, visibilityChanges]);

    const toggleEditMode = useCallback(() => {
        if (isEditMode) {
            // Exiting edit mode — apply pending changes
            const nextHidden = new Set(hiddenCardIds);
            visibilityChanges.forEach((shouldHide, cardId) => {
                if (shouldHide) nextHidden.add(cardId);
                else nextHidden.delete(cardId);
            });
            setHiddenCardIdList(Array.from(nextHidden));
            setVisibilityChanges(new Map());
        }
        setIsEditMode(!isEditMode);
    }, [isEditMode, hiddenCardIds, visibilityChanges, setHiddenCardIdList]);

    const toggleCardVisibility = useCallback((cardId: string) => {
        setVisibilityChanges(prev => new Map(prev).set(cardId, !(prev.get(cardId) ?? hiddenCardIds.has(cardId))));
    }, [hiddenCardIds]);

    const getEffectiveHidden = useCallback((cardId: string): boolean =>
        !isEditMode && hiddenCardIds.has(cardId),
    [isEditMode, hiddenCardIds]);

    const getIconHiddenState = useCallback((cardId: string): boolean =>
        isEditMode ? getEffectiveWithChanges(cardId) : hiddenCardIds.has(cardId),
    [isEditMode, getEffectiveWithChanges, hiddenCardIds]);

    // --- EFFECT: сброс edit mode при смене вида ---
    useEffect(() => {
        if (activeSidebarView !== 'home') {
            setIsEditMode(false);
        }
    }, [activeSidebarView]);

    // --- EFFECT: несохранённые правки видимости не переносятся в другой дом ---
    useEffect(() => {
        setVisibilityChanges(new Map());
    }, [activeHouseholdId]);

    // --- Settings routing ---
    const handleOpenDeviceSettings = useCallback((device: YandexDevice) => {
        if (isCameraDevice(device)) openCameraStream(device);
        else if (isSensorDevice(device)) openSensorSettings(device);
        else if (isLightDevice(device.type)) openLightSettings(device);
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

    const getGroupDevices = useCallback((group: YandexGroup | null) =>
        group ? data.devices.filter(d => group.devices.includes(d.id)) : [],
    [data.devices]);

    /** Sends the same mode actions to every device of a group in parallel. */
    const setGroupMode = useCallback(async (group: YandexGroup | null, modeActions: YandexModeAction[], turnOn: boolean) => {
        if (modeActions.length === 0) return;
        await Promise.all(getGroupDevices(group).map(device => onSetDeviceMode(device.id, modeActions, turnOn)));
    }, [getGroupDevices, onSetDeviceMode]);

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
        const groupDevices = getGroupDevices(selectedLightGroup);
        const actionGroups = buildLightActionGroups(settings);
        if (groupDevices.length > 0 && actionGroups.length > 0) {
            await onSetLightSettings(groupDevices.map(device => ({ deviceId: device.id, actionGroups })), true);
        }
    }, [selectedLightGroup, getGroupDevices, onSetLightSettings]);

    const handleApplyGroupThermostatSettings = useCallback(async (modeActions: Array<{ instance: string; value: string }>) => {
        await setGroupMode(selectedThermostatGroup, modeActions as YandexModeAction[], true);
    }, [selectedThermostatGroup, setGroupMode]);

    const handleApplyFanSettings = useCallback(async (modeActions: Array<{ instance: string; value: any; type?: string }>, turnOn: boolean = false) => {
        if (!selectedFanDevice) return;
        await onSetDeviceMode(selectedFanDevice.id, modeActions as YandexModeAction[], turnOn);
    }, [selectedFanDevice, onSetDeviceMode]);

    const handleApplyGroupFanSettings = useCallback(async (modeActions: Array<{ instance: string; value: any; type?: string }>, turnOn: boolean = false) => {
        await setGroupMode(selectedFanGroup, modeActions as YandexModeAction[], turnOn);
    }, [selectedFanGroup, setGroupMode]);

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
