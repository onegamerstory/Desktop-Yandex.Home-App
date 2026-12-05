import React, { useEffect, useCallback } from 'react';
import { TokenInput } from './components/TokenInput';
import { Dashboard } from './components/Dashboard';
import { UpdateNotificationModal } from './components/modals/UpdateNotificationModal';
import { QrAuthModal } from './components/modals/QrAuthModal';
import { fetchUserInfo } from './services/yandexIoT';
import { AppState, YandexUserInfoResponse, TrayMenuItem, YandexHousehold } from './types/index';
import { areAllPoweredOn, formatSensorValueForTray, getOnOffCapability, TraySensorDisplayConfig } from './constants';
import { householdStorageKey, readStoredJson, SENSOR_DISPLAY_CONFIG_KEY } from './utils/storage';
import { stableSortData } from './utils/dataUtils';
import { cleanErrorMessage, isAuthError } from './utils/errors';
import { NotificationToast } from './components/NotificationToast';
import { ThemeProvider } from './contexts/ThemeContext';
import DashboardContext from './contexts/DashboardContext';
import { useNotification, useAuth, useFavorites, useNavigation, useUpdateNotification,
         useCameraAuth, useYandexData, useDeviceActions, useHousehold, useAutostart } from './hooks';
import packageJson from '../package.json';
import { debugLog, debugWarn, refreshDebugFlags } from './utils/debugLog';

const yandexApi = window.api;

const isDefined = <T,>(value: T | undefined): value is T => value !== undefined;

/** Favorites for the tray menu (devices with power state or sensor value, groups, scenarios). */
const buildTrayMenuItems = (
    data: YandexUserInfoResponse,
    favDevices: string[],
    favScenarios: string[],
    favGroups: string[],
    householdId: string | null,
): TrayMenuItem[] => {
    // Same per-household config the dashboard sensor tiles use
    const sensorDisplayConfig = readStoredJson<Record<string, TraySensorDisplayConfig>>(
        householdStorageKey(SENSOR_DISPLAY_CONFIG_KEY, householdId),
        {},
    );
    const deviceMap = new Map(data.devices.map(d => [d.id, d]));
    const groupMap = new Map(data.groups.map(g => [g.id, g]));
    const scenarioMap = new Map(data.scenarios.map(s => [s.id, s]));

    const deviceItems = favDevices.map(id => deviceMap.get(id)).filter(isDefined).map((device): TrayMenuItem => {
        const onOff = getOnOffCapability(device);
        const isToggleable = Boolean(onOff);
        // Sensors / meters (non-switchable) and thermostats / kettles show their reading
        const deviceType = device.type.toLowerCase();
        const isSensorOrMeter = deviceType.includes('sensor') || deviceType.includes('smart_meter');
        const isClimateDevice = deviceType.includes('thermostat') || deviceType.includes('kettle');
        const showsReading = (isSensorOrMeter && !isToggleable) || isClimateDevice;

        return {
            id: device.id,
            name: device.name,
            type: 'device',
            isToggleable,
            isOn: onOff?.state?.value === true,
            sensorValue: showsReading ? formatSensorValueForTray(device, sensorDisplayConfig[device.id] ?? null) : null,
        };
    });

    const groupItems = favGroups.map(id => groupMap.get(id)).filter(isDefined).map((group): TrayMenuItem => {
        const isToggleable = Boolean(getOnOffCapability(group));
        const groupDevices = group.devices.map(id => deviceMap.get(id)).filter(isDefined);
        return {
            id: group.id,
            name: group.name,
            type: 'group',
            isToggleable,
            isOn: isToggleable && areAllPoweredOn(groupDevices),
        };
    });

    const scenarioItems = favScenarios.map(id => scenarioMap.get(id)).filter(isDefined).map((scenario): TrayMenuItem => ({
        id: scenario.id,
        name: scenario.name,
        type: 'scenario',
    }));

    return [...deviceItems, ...groupItems, ...scenarioItems];
};

function App() {
    // --- Хуки (порядок важен для зависимостей) ---
    // 1. Нет зависимостей
    const { notification, showNotification, clearNotification } = useNotification();
    const { token, setToken, appState, setAppState, errorMsg, retryInfo, setErrorMsg } = useAuth();
    const { favoriteDeviceIds, favoriteScenarioIds, favoriteGroupIds, toggleFavorite, isFavorite } = useFavorites();
    const { activeSidebarView, activeRoomId, activeGroupId, onSelectHome, onSelectRoom, onSelectGroup } = useNavigation();
    const { showUpdateNotification, setShowUpdateNotification, updateInfo } = useUpdateNotification();

    // 2. Зависит от showNotification
    const cameraAuth = useCameraAuth(showNotification);
    const { showQrAuth, promptXTokenIfNeeded, requestXTokenAuth, handleQrAuthSuccess, handleQrAuthClose } = cameraAuth;

    // 3. Зависит от (showNotification, token, appState, setAppState, setToken, promptXTokenIfNeeded)
    const yandexData = useYandexData(showNotification, token, appState, setAppState, setToken, promptXTokenIfNeeded);
    const { userData, isRefreshing, refreshDashboardData, setUserData } = yandexData;

    // 4. Зависит от userData, token, refreshDashboardData, requestXTokenAuth
    const actions = useDeviceActions(token, userData, showNotification, refreshDashboardData, requestXTokenAuth);
    const { handleToggleDevice, handleToggleGroup, handleExecuteScenario,
            handleSetDeviceMode, handleSetLightSettings, handleGetCameraStream, handleSetCameraPrivacy } = actions;
    const household = useHousehold(userData, token, refreshDashboardData);
    const { activeHouseholdId, handleSwitchHousehold } = household;

    // 5. Зависит от showNotification
    const { isAutostartEnabled, handleToggleAutostart } = useAutostart(showNotification);

    // Track AppState transitions — blank UI with only CSS background often means LOADING
    // (bg-transparent) or AUTH after an unexpected re-init / session wipe.
    const prevAppStateRef = React.useRef(appState);
    useEffect(() => {
        if (prevAppStateRef.current !== appState) {
            debugLog('app', 'appState', prevAppStateRef.current, '→', appState, {
                hasToken: Boolean(token),
                hasUserData: Boolean(userData),
            });
            prevAppStateRef.current = appState;
        }
    }, [appState, token, userData]);

    // --- Колбэки для связывания хуков ---

    const handleLoadData = useCallback(async (apiToken: string) => {
        debugLog('app', 'handleLoadData start');
        setAppState(AppState.LOADING);
        setErrorMsg(undefined);
        try {
            const data = await fetchUserInfo(apiToken);
            const sortedData = stableSortData(data);
            setUserData(sortedData);
            setAppState(AppState.DASHBOARD);
            await promptXTokenIfNeeded(sortedData);
            debugLog('app', 'handleLoadData ok', { devices: sortedData.devices?.length });
        } catch (err) {
            debugWarn('app', 'handleLoadData failed', err);
            setErrorMsg(cleanErrorMessage(err));
            setAppState(AppState.AUTH);
            if (isAuthError(err)) {
                await yandexApi.deleteSecureToken();
                setToken(null);
            }
        }
    }, [setUserData, setAppState, setErrorMsg, setToken, promptXTokenIfNeeded]);

    const handleLoadDataRef = React.useRef(handleLoadData);
    useEffect(() => {
        handleLoadDataRef.current = handleLoadData;
    }, [handleLoadData]);

    const handleTokenSubmit = useCallback(async (newToken: string) => {
        setToken(newToken);
        await yandexApi.setSecureToken(newToken);
        await handleLoadData(newToken);
    }, [setToken, handleLoadData]);

    /** Logout and "cancel retry" both drop the token and return to the auth screen. */
    const handleLogout = useCallback(async () => {
        debugLog('app', 'logout');
        await yandexApi.deleteSecureToken();
        setToken(null);
        setUserData(null);
        setErrorMsg(undefined);
        setAppState(AppState.AUTH);
    }, [setToken, setUserData, setErrorMsg, setAppState]);

    // --- 1. Init-эффект (проверка токена при запуске) ---
    // Intentionally empty deps: must run once. Re-running on handleLoadData identity
    // would set AppState.LOADING and wipe the dashboard (transparent bg = "only background").
    useEffect(() => {
        refreshDebugFlags();
        debugLog('app', 'init: checkToken');
        const checkToken = async () => {
            setAppState(AppState.LOADING);
            const storedToken = await yandexApi.getSecureToken();
            if (storedToken) {
                setToken(storedToken);
                await handleLoadDataRef.current(storedToken);
            } else {
                setErrorMsg(undefined);
                setAppState(AppState.AUTH);
            }
        };
        void checkToken();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // --- 3. Tray-эффект (отправка избранного в трей) ---
    useEffect(() => {
        if (appState === AppState.DASHBOARD && userData) {
            yandexApi.sendFavoritesToTray(
                buildTrayMenuItems(userData, favoriteDeviceIds, favoriteScenarioIds, favoriteGroupIds, activeHouseholdId),
            );
        }
    }, [appState, userData, favoriteDeviceIds, favoriteScenarioIds, favoriteGroupIds, activeHouseholdId]);

    // --- 4. Tray-эффект (обработка команд из трея) ---
    useEffect(() => {
        yandexApi.onTrayCommand((command: string, id: string, currentState: boolean | undefined) => {
            if (command === 'TOGGLE_DEVICE' && typeof currentState === 'boolean') {
                handleToggleDevice(id, currentState).catch(() => {});
            } else if (command === 'TOGGLE_GROUP' && typeof currentState === 'boolean') {
                handleToggleGroup(id, currentState).catch(() => {});
            } else if (command === 'EXECUTE_SCENARIO') {
                handleExecuteScenario(id).catch(() => {});
            }
        });
        return () => { yandexApi.removeTrayCommandListener(); };
    }, [handleToggleDevice, handleToggleGroup, handleExecuteScenario]);

    // --- 5. Polling-эффект (автосинхронизация) ---
    useEffect(() => {
        if (appState !== AppState.DASHBOARD || !token) return;
        const POLLING_INTERVAL = 120000;
        const pollingInterval = setInterval(() => {
            refreshDashboardData(token, true).catch(err => {
                console.error('Polling sync error:', err);
            });
        }, POLLING_INTERVAL);
        return () => { clearInterval(pollingInterval); };
    }, [appState, token, refreshDashboardData]);

    // --- Рендеринг ---

    let screen: React.ReactNode;
    if (appState === AppState.LOADING) {
        // Экран загрузки
        screen = (
            <div className="min-h-screen flex items-center justify-center bg-transparent">
                <div className="flex flex-col items-center gap-6">
                    <div className="w-12 h-12 border-4 border-cyan-500 border-t-transparent rounded-full animate-spin"></div>
                    <p className="text-white/70 animate-pulse">
                        {retryInfo ? retryInfo.message : 'Загрузка данных...'}
                    </p>
                    {retryInfo && (
                        <>
                            <p className="text-sm text-amber-600 dark:text-amber-400 text-center">
                                Нет соединения. Приложение пытается подключиться...<br/>
                                Попытка {retryInfo.attempt} из {retryInfo.maxAttempts}
                            </p>
                            <button
                                onClick={handleLogout}
                                className="px-6 py-2 bg-red-600 hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-800 text-white rounded-lg transition-colors font-medium text-sm"
                            >
                                Отменить
                            </button>
                        </>
                    )}
                </div>
            </div>
        );
    } else if (appState === AppState.DASHBOARD && userData) {
        // Основная панель
        screen = (
            <>
                <DashboardContext.Provider value={{
                    data: userData,
                    households: userData.households as YandexHousehold[],
                    activeHouseholdId,
                    favoriteDeviceIds,
                    favoriteScenarioIds,
                    favoriteGroupIds,
                    onToggleDeviceFavorite: (id: string) => toggleFavorite('device', id),
                    onToggleScenarioFavorite: (id: string) => toggleFavorite('scenario', id),
                    onToggleGroupFavorite: (id: string) => toggleFavorite('group', id),
                    onToggleDevice: handleToggleDevice,
                    onToggleGroup: handleToggleGroup,
                    onExecuteScenario: handleExecuteScenario,
                    onSetDeviceMode: handleSetDeviceMode,
                    onSetLightSettings: handleSetLightSettings,
                    onGetCameraStream: handleGetCameraStream,
                    onSetCameraPrivacy: handleSetCameraPrivacy,
                    onRefresh: () => token && refreshDashboardData(token),
                    activeSidebarView,
                    activeRoomId,
                    activeGroupId,
                    onSelectHome,
                    onSelectRoom,
                    onSelectGroup,
                    isRefreshing,
                    isAutostartEnabled,
                    onToggleAutostart: handleToggleAutostart,
                    onSwitchHousehold: handleSwitchHousehold,
                    onLogout: handleLogout,
                }}>
                    <Dashboard hasUpdateAvailable={!!updateInfo} />
                </DashboardContext.Provider>
                {updateInfo && (
                    <UpdateNotificationModal
                        isOpen={showUpdateNotification}
                        onClose={() => setShowUpdateNotification(false)}
                        currentVersion={packageJson.version}
                        latestVersion={updateInfo.latestVersion}
                        releaseDate={updateInfo.releaseDate}
                    />
                )}
                <QrAuthModal
                    isOpen={showQrAuth}
                    onClose={handleQrAuthClose}
                    onSuccess={handleQrAuthSuccess}
                />
            </>
        );
    } else {
        // Экран авторизации (по умолчанию)
        screen = <TokenInput onTokenSubmit={handleTokenSubmit} isLoading={false} error={errorMsg} />;
    }

    return (
        <ThemeProvider>
            {screen}
            <NotificationToast notification={notification} onClose={clearNotification} />
        </ThemeProvider>
    );
}

export default App;
