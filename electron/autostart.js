import { app } from 'electron';
import fs from 'fs';
import os from 'os';
import path from 'path';

/**
 * Autostart that survives reinstalling the app.
 *
 * Why the setting used to disappear: `app.setLoginItemSettings` on macOS registers a login item
 * bound to the app's code signature. The app is unsigned (ad-hoc), so every new build is
 * "another app" for macOS and the login item is lost. On Linux that API does nothing at all.
 *
 * Now the user's choice is stored in userData (it survives updates) and re-applied on every
 * launch, and each OS gets a mechanism that can pass the `--hidden` flag:
 *  - macOS:   LaunchAgent plist in ~/Library/LaunchAgents
 *  - Windows: login item (registry Run key) with `--hidden`
 *  - Linux:   XDG autostart .desktop file
 */

export const HIDDEN_ARG = '--hidden';

const PREF_FILE = 'autostart.json';
const MAC_LABEL = 'com.onegamerstory.smarthomecontrol.autostart';
const LINUX_DESKTOP_FILE = 'yandex-smart-home-control.desktop';

const prefPath = () => path.join(app.getPath('userData'), PREF_FILE);
const macPlistPath = () => path.join(os.homedir(), 'Library', 'LaunchAgents', `${MAC_LABEL}.plist`);
const linuxDesktopPath = () =>
    path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', LINUX_DESKTOP_FILE);

/** Executable to start: the AppImage itself on Linux AppImage builds, otherwise the app binary. */
const launchPath = () => process.env.APPIMAGE || process.execPath;

/** macOS: "/Applications/Name.app" from ".../Name.app/Contents/MacOS/Name". */
const macBundlePath = () => {
    const index = process.execPath.indexOf('.app/');
    return index === -1 ? process.execPath : process.execPath.slice(0, index + 4);
};

/**
 * A location that will not exist after a restart: the app launched straight from the DMG
 * (/Volumes/...) or from a quarantine "App Translocation" copy, or an AppImage mount point.
 * Registering such a path would break autostart, so it is skipped until the app is started
 * from its real place (it is re-registered on every launch).
 */
const isTemporaryLocation = () => {
    const location = process.platform === 'darwin' ? macBundlePath() : launchPath();
    return location.startsWith('/Volumes/')
        || location.includes('/AppTranslocation/')
        || location.startsWith('/tmp/.mount_');
};

const readPreference = () => {
    try {
        const { enabled } = JSON.parse(fs.readFileSync(prefPath(), 'utf8'));
        return typeof enabled === 'boolean' ? enabled : null;
    } catch {
        return null;
    }
};

const writePreference = (enabled) => {
    fs.writeFileSync(prefPath(), JSON.stringify({ enabled }));
};

const writeFile = (filePath, content) => {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, content);
};

const removeFile = (filePath) => {
    fs.rmSync(filePath, { force: true });
};

const escapeXml = (value) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const macPlist = () => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
    <key>Label</key>
    <string>${MAC_LABEL}</string>
    <key>ProgramArguments</key>
    <array>
        <string>/usr/bin/open</string>
        <string>-a</string>
        <string>${escapeXml(macBundlePath())}</string>
        <string>--args</string>
        <string>${HIDDEN_ARG}</string>
    </array>
    <key>RunAtLoad</key>
    <true/>
    <key>ProcessType</key>
    <string>Interactive</string>
</dict>
</plist>
`;

/** Quoting rules of the Desktop Entry spec for the Exec key. */
const quoteExecArg = (value) => `"${value.replace(/(["`$\\])/g, '\\$1')}"`;

const linuxDesktopEntry = () => `[Desktop Entry]
Type=Application
Name=Yandex Smart Home Control
Exec=${quoteExecArg(launchPath())} ${HIDDEN_ARG}
Terminal=false
X-GNOME-Autostart-enabled=true
`;

/** Registers or removes the OS autostart entry. Development builds never touch the OS settings. */
const applyToOs = (enabled) => {
    if (!app.isPackaged) return;
    if (enabled && isTemporaryLocation()) {
        console.warn('Автозапуск не зарегистрирован: приложение запущено не из постоянной папки', launchPath());
        return;
    }
    if (process.platform === 'darwin') {
        // Drop the signature-bound login item of older versions so the app does not start twice.
        app.setLoginItemSettings({ openAtLogin: false });
        if (enabled) writeFile(macPlistPath(), macPlist());
        else removeFile(macPlistPath());
    } else if (process.platform === 'win32') {
        app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath, args: [HIDDEN_ARG] });
    } else if (enabled) {
        writeFile(linuxDesktopPath(), linuxDesktopEntry());
    } else {
        removeFile(linuxDesktopPath());
    }
};

/** Autostart state of versions that did not store the preference yet. */
const detectLegacyState = () => {
    if (process.platform === 'linux') return fs.existsSync(linuxDesktopPath());
    if (process.platform === 'darwin' && fs.existsSync(macPlistPath())) return true;
    return app.getLoginItemSettings().openAtLogin === true;
};

export const isAutostartEnabled = () => readPreference() ?? detectLegacyState();

export const setAutostartEnabled = (enabled) => {
    writePreference(enabled);
    applyToOs(enabled);
    return enabled;
};

/**
 * Called once on startup: re-registers autostart with the path of the current build,
 * so the setting survives reinstalling / updating the app. Skipped in development.
 */
export const syncAutostart = () => {
    if (!app.isPackaged) return;
    try {
        const enabled = isAutostartEnabled();
        writePreference(enabled);
        if (enabled) applyToOs(true);
    } catch (error) {
        console.error('Не удалось синхронизировать автозапуск', error);
    }
};

/** True when the app was started by autostart and should stay in the tray. */
export const wasLaunchedHidden = () =>
    process.argv.includes(HIDDEN_ARG)
    || (process.platform === 'darwin' && app.getLoginItemSettings().wasOpenedAtLogin === true);
