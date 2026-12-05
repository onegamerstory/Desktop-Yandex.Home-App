import { useState, useEffect, useRef } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { AppState } from '../types/index';

interface RetryInfo {
    action: string;
    attempt: number;
    maxAttempts: number;
    message: string;
}

interface UseAuthReturn {
    token: string | null;
    setToken: Dispatch<SetStateAction<string | null>>;
    appState: AppState;
    setAppState: Dispatch<SetStateAction<AppState>>;
    errorMsg: string | undefined;
    retryInfo: RetryInfo | null;
    setErrorMsg: Dispatch<SetStateAction<string | undefined>>;
}

/** Auth/session state. Loading, logout and token submit live in App (they also need the dashboard data). */
export function useAuth(): UseAuthReturn {
    const [token, setToken] = useState<string | null>(null);
    const [appState, setAppState] = useState<AppState>(AppState.LOADING);
    const [errorMsg, setErrorMsg] = useState<string | undefined>(undefined);
    const [retryInfo, setRetryInfo] = useState<RetryInfo | null>(null);
    const appStateRef = useRef(appState);

    useEffect(() => {
        appStateRef.current = appState;
        // Retry progress belongs to one loading screen; don't show a stale one next time
        if (appState !== AppState.LOADING) setRetryInfo(null);
    }, [appState]);

    // Effect: listen for retry attempts of the initial data load
    useEffect(() => {
        if (!window.api?.onRetryAttempt) return;
        return window.api.onRetryAttempt((data: RetryInfo) => {
            if (appStateRef.current === AppState.LOADING && data.action === 'fetchUserInfo') {
                setRetryInfo(data);
            }
        });
    }, []);

    return { token, setToken, appState, setAppState, errorMsg, retryInfo, setErrorMsg };
}
