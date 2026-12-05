import { readStoredJson, writeStoredJson } from '../utils/storage';

export interface GitHubRelease {
    tag_name: string;
    published_at: string;
    body?: string;
}

const LATEST_RELEASE_URL = 'https://api.github.com/repos/onegamerstory/Desktop-Yandex.Home-App/releases/latest';
const CACHE_KEY = 'updates:latestRelease';
/** GitHub allows only 60 anonymous requests per hour per IP (shared with VPN / provider NAT). */
const CACHE_TTL_MS = 15 * 60 * 1000;

interface CachedRelease {
    release: GitHubRelease;
    fetchedAt: number;
}

let inflight: Promise<GitHubRelease> | null = null;

const formatTime = (date: Date) => date.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

/** Human-readable reason for a failed GitHub API response. */
const describeFailure = (response: Response): string => {
    const remaining = response.headers.get('x-ratelimit-remaining');
    const reset = Number(response.headers.get('x-ratelimit-reset'));
    if (response.status === 429 || (response.status === 403 && remaining === '0')) {
        const retryAt = Number.isFinite(reset) && reset > 0 ? ` Повторите после ${formatTime(new Date(reset * 1000))}.` : ' Повторите позже.';
        return `GitHub временно ограничил число запросов с вашего IP-адреса (лимит 60 в час).${retryAt}`;
    }
    if (response.status === 404) {
        return 'На GitHub пока нет опубликованных релизов.';
    }
    return `Не удалось получить информацию о последней версии (GitHub ответил ${response.status}).`;
};

const requestLatestRelease = async (): Promise<GitHubRelease> => {
    let response: Response;
    try {
        response = await fetch(LATEST_RELEASE_URL, { headers: { Accept: 'application/vnd.github+json' } });
    } catch {
        throw new Error('Нет соединения с GitHub. Проверьте подключение к интернету.');
    }
    if (!response.ok) throw new Error(describeFailure(response));

    const release = await response.json() as GitHubRelease;
    writeStoredJson(CACHE_KEY, { release, fetchedAt: Date.now() } satisfies CachedRelease);
    return release;
};

/**
 * Latest published release. Answers from a 15-minute cache (shared by the startup check and the
 * settings sheet) so opening settings doesn't spend the GitHub rate limit; `force` skips it.
 * If GitHub refuses, a previously fetched release is returned instead of an error.
 */
export const fetchLatestRelease = async ({ force = false } = {}): Promise<GitHubRelease> => {
    const cached = readStoredJson<CachedRelease | null>(CACHE_KEY, null);
    if (!force && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
        return cached.release;
    }

    inflight ??= requestLatestRelease().finally(() => { inflight = null; });
    try {
        return await inflight;
    } catch (error) {
        if (cached) return cached.release;
        throw error;
    }
};
