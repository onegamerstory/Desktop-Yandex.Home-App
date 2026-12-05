import { useState, useEffect } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { compareVersions } from '../utils/dataUtils';
import { getCheckUpdatesOnStartup } from '../utils/updateSettings';
import packageJson from '../../package.json';
import { fetchLatestRelease } from '../services/githubReleases';

interface UpdateInfo {
    latestVersion: string;
    releaseDate: string;
}

interface UseUpdateNotificationReturn {
    showUpdateNotification: boolean;
    setShowUpdateNotification: Dispatch<SetStateAction<boolean>>;
    updateInfo: UpdateInfo | null;
}

const checkForUpdates = async (): Promise<UpdateInfo | null> => {
    try {
        const release = await fetchLatestRelease();
        const latestVersion = release.tag_name || null;
        if (latestVersion && compareVersions(latestVersion, packageJson.version) > 0) {
            return {
                latestVersion,
                releaseDate: new Date(release.published_at).toLocaleDateString('ru-RU'),
            };
        }
        return null;
    } catch (err) {
        console.error('Ошибка при проверке обновлений:', err);
        return null;
    }
};

export function useUpdateNotification(): UseUpdateNotificationReturn {
    const [showUpdateNotification, setShowUpdateNotification] = useState<boolean>(false);
    const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);

    useEffect(() => {
        void checkForUpdates().then(newUpdateInfo => {
            if (newUpdateInfo) {
                setUpdateInfo(newUpdateInfo);
                if (getCheckUpdatesOnStartup()) {
                    setShowUpdateNotification(true);
                }
            }
        });
    }, []);

    return { showUpdateNotification, setShowUpdateNotification, updateInfo };
}
