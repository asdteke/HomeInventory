import launcherPackage from '../package.json';
import type { Translate } from './i18n';

/* Launcher penceresi ile uygulama penceresinin kenar çubuğunun ortak tipleri ve yardımcıları. */

/** Launcher penceresindeki sayfalar; 'menu' hepsinin listesidir. */
export type PanelView = 'menu' | 'logs' | 'network' | 'server' | 'backups' | 'settings' | 'updates';

export type ToolStatus = { name: string; path?: string | null; ok: boolean; detail: string };

export type SetupStatus = {
  node: boolean; npm: boolean;
  projectRootValid: boolean;
  projectRootInstallable: boolean;
  rootDependencies: boolean; clientDependencies: boolean; envFile: boolean;
};

export type ProfileStatus = {
  id: string; name: string; description: string; available: boolean; running: boolean;
  backendPort: number; frontendPort: number; frontendUrl: string; backendUrl: string;
  dataDir: string; dbPath: string; uploadsDir: string; brandAssets: boolean;
};

export type LogEntry = { timestamp: number; source: string; level: string; message: string };

export type LanAccessStatus = {
  ok: boolean;
  frontendOk: boolean;
  backendOk: boolean;
  frontendUrl?: string | null;
  backendUrl?: string | null;
  message: string;
};

export type HttpsStatus = {
  enabled: boolean;
  httpsPort: number;
  enrollmentPort: number;
  httpsUrl: string;
  iosEnrollmentUrl: string;
  androidEnrollmentUrl: string;
  caName: string;
  caFingerprint: string;
  enrollmentExpiresAt: number;
  certificateExpiresAt: number;
  localIp: string;
};

export type LauncherSnapshot = {
  projectRoot: string; appDataDir: string; localIp?: string | null;
  tools: ToolStatus[]; setup: SetupStatus; profiles: ProfileStatus[];
  activeProfileId?: string | null; lanStatus?: LanAccessStatus | null; logs: LogEntry[];
  launcherVersion: string;
  appVersion: string;
  appSource: 'managed' | 'custom' | 'store' | 'development' | 'missing';
  bundledSyncRequired: boolean;
  /** production: prebuilt client on one port; development: dev server on two ports. */
  runMode: 'production' | 'development';
  distribution: string;
  storeBuild: boolean;
  httpsStatus?: HttpsStatus | null;
};

export type UpdateCheckResult = {
  currentAppVersion: string;
  latestAppVersion: string;
  currentLauncherVersion: string;
  latestLauncherVersion: string;
  appReleaseNotes?: string | null;
  launcherReleaseNotes?: string | null;
  appUpdateAvailable: boolean;
  launcherUpdateAvailable: boolean;
  requiredActions: string[];
};

export type Progress = { state: string; message: string; progress: number; error?: string | null };

export type CommandResult = { ok: boolean; message: string };
export type BackupResult = CommandResult & { path: string };

export type PortCheckResult = {
  ok: boolean;
  backendPort: number;
  frontendPort: number;
  backendOk: boolean;
  frontendOk: boolean;
  suggestedBackendPort: number;
  suggestedFrontendPort: number;
  existingHomeInventory: boolean;
  existingFrontendUrl?: string | null;
  message: string;
};

export type SuggestedPorts = { backendPort: number; frontendPort: number };

export type LauncherSettings = {
  projectPath: string; nodePath: string; npmPath: string; autoOpen: boolean; mobileHttps: boolean;
  /** Update version the user chose to skip; newer versions are offered again. */
  skippedUpdateVersion: string;
  /** Optional app mode: open HomeInventory in the launcher's app window. */
  appMode: boolean;
};

export type UpdateOffer = { kind: 'online'; version: string; blockedByNode: boolean };

export type PathKind = 'project' | 'node' | 'npm';

export const LAUNCHER_VERSION = launcherPackage.version;

/** Güncellemenin bittiğini söyleyen durumlar. */
export const UPDATE_ENDED = ['Completed', 'RollbackComplete', 'RollbackFailed', 'Failed'];

export const defaultSettings: LauncherSettings = {
  projectPath: '', nodePath: '', npmPath: '', autoOpen: true, mobileHttps: false,
  skippedUpdateVersion: '',
  appMode: false,
};

export const hasTauriRuntime = () =>
  Boolean((window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);

const THEME_KEY = 'homeinventory-launcher-theme';
export type Theme = 'light' | 'dark';

export const systemTheme = (): Theme => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

/** Uygulamanın en son bildirdiği tema; hiç bildirmediyse sistemin teması. */
export function lastTheme(): Theme {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'light' || stored === 'dark') return stored;
  } catch { /* localStorage kapalı olabilir */ }
  return systemTheme();
}

export function rememberTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch { /* tercih bellekte kalır */ }
}

export function loadSettings(): LauncherSettings {
  try {
    return { ...defaultSettings, ...JSON.parse(localStorage.getItem('hi-settings') || '{}') };
  } catch { return defaultSettings; }
}

export function saveSettings(s: LauncherSettings) {
  localStorage.setItem('hi-settings', JSON.stringify(s));
}

export function overrides(s: LauncherSettings) {
  return { projectPath: s.projectPath || null, nodePath: s.nodePath || null, npmPath: s.npmPath || null };
}

export function isCmd(v: unknown): v is CommandResult {
  return Boolean(v && typeof v === 'object' && 'message' in v);
}

export function sanitizePortInput(value: string) {
  return value.replace(/\D/g, '').slice(0, 5);
}

export function parsePort(value: string, fallback: number) {
  const normalized = sanitizePortInput(value);
  if (!normalized) return fallback;
  const parsed = Number.parseInt(normalized, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function validatePortInputs(apiPort: string, uiPort: string, profile: ProfileStatus | null, t: Translate) {
  if (!profile) return t('status.noProfile');
  const backendPort = parsePort(apiPort, profile.backendPort);
  const frontendPort = parsePort(uiPort, profile.frontendPort);
  if (backendPort < 1024 || backendPort > 65535) return t('status.apiPortRange');
  if (frontendPort < 1024 || frontendPort > 65535) return t('status.uiPortRange');
  if (backendPort === frontendPort) return t('status.portsDifferent');
  return '';
}

export function localizedPortMessage(status: PortCheckResult | null, t: Translate, singlePort = false) {
  if (!status) return t('status.portsAvailable');
  if (status.existingHomeInventory) return t('status.existingInstance');
  if (status.ok) return t('status.portsAvailable');
  if (singlePort) {
    return t('status.localPortBusy', { port: status.backendPort, suggested: status.suggestedBackendPort });
  }
  if (!status.backendOk && status.frontendOk) {
    return t('status.apiPortBusy', { port: status.backendPort, suggested: status.suggestedBackendPort });
  }
  if (status.backendOk && !status.frontendOk) {
    return t('status.uiPortBusy', { port: status.frontendPort, suggested: status.suggestedFrontendPort });
  }
  return t('status.bothPortsBusy', {
    backend: status.backendPort,
    frontend: status.frontendPort,
    suggestedBackend: status.suggestedBackendPort,
    suggestedFrontend: status.suggestedFrontendPort,
  });
}

export function localizedLanMessage(status: LanAccessStatus, t: Translate) {
  if (status.frontendOk && status.backendOk) return t('status.networkReady');
  if (!status.frontendOk && status.backendOk) return t('status.lanUiBlocked');
  if (status.frontendOk && !status.backendOk) return t('status.lanApiBlocked');
  return t('status.lanBlocked');
}

export function localizedUpdateState(state: string, t: Translate) {
  const keys: Record<string, Parameters<Translate>[0]> = {
    Starting: 'update.stateStarting',
    'Backing Up': 'update.stateBackingUp',
    Downloading: 'update.stateDownloading',
    Installing: 'update.stateInstalling',
    Completed: 'update.stateCompleted',
    RollingBack: 'update.stateRollback',
    RollbackComplete: 'update.stateRollbackComplete',
    RollbackFailed: 'update.stateFailed',
    Failed: 'update.stateFailed',
  };
  return keys[state] ? t(keys[state]) : state;
}

export function localizedInstallState(state: string, t: Translate) {
  const keys: Record<string, Parameters<Translate>[0]> = {
    Preparing: 'firstInstall.statePreparing',
    Extracting: 'firstInstall.stateExtracting',
    Installing: 'firstInstall.stateInstalling',
    Finalizing: 'firstInstall.stateFinalizing',
    Completed: 'firstInstall.stateCompleted',
    Failed: 'firstInstall.stateFailed',
  };
  return keys[state] ? t(keys[state]) : state;
}

export function formatElapsed(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/* Tarayıcı önizlemesi için örnek veri. */
export function mockSnapshot(settings: LauncherSettings, t: Translate): LauncherSnapshot {
  const root = settings.projectPath || '/Users/demo/HomeInventory';
  const data = '/Users/demo/Library/Application Support/net.homeinventory.launcher';
  const runningPreview = new URLSearchParams(window.location.search).get('preview') === 'running';
  return {
    launcherVersion: LAUNCHER_VERSION,
    appVersion: LAUNCHER_VERSION,
    appSource: settings.projectPath ? 'custom' : 'development',
    bundledSyncRequired: false,
    runMode: 'development',
    distribution: 'standard',
    storeBuild: false,
    projectRoot: root, appDataDir: data, activeProfileId: runningPreview ? 'homeinventory' : null,
    httpsStatus: runningPreview && settings.mobileHttps ? {
      enabled: true,
      httpsPort: 5443,
      enrollmentPort: 5444,
      httpsUrl: 'https://192.168.1.42:5443',
      iosEnrollmentUrl: 'http://192.168.1.42:5444/enroll/preview/ios.mobileconfig',
      androidEnrollmentUrl: 'http://192.168.1.42:5444/enroll/preview/android.crt',
      caName: 'HomeInventory Local CA PREVIEW',
      caFingerprint: 'AA:BB:CC:DD:EE:FF',
      enrollmentExpiresAt: Math.floor(Date.now() / 1000) + 600,
      certificateExpiresAt: Math.floor(Date.now() / 1000) + 89 * 24 * 60 * 60,
      localIp: '192.168.1.42',
    } : null,
    lanStatus: runningPreview ? {
      ok: true,
      frontendOk: true,
      backendOk: true,
      frontendUrl: 'http://192.168.1.42:5173',
      backendUrl: 'http://192.168.1.42:3001',
      message: t('status.networkReady'),
    } : null,
    tools: [
      { name: 'Node.js', path: '/usr/local/bin/node', ok: true, detail: 'Ready' },
      { name: 'npm', path: '/usr/local/bin/npm', ok: true, detail: 'Ready' },
    ],
    setup: {
      node: true,
      npm: true,
      projectRootValid: true,
      projectRootInstallable: false,
      rootDependencies: runningPreview,
      clientDependencies: runningPreview,
      envFile: runningPreview,
    },
    localIp: '192.168.1.42',
    profiles: [{
      id: 'homeinventory', name: 'HomeInventory', description: 'Default', available: true, running: runningPreview,
      backendPort: 3001, frontendPort: 5173,
      frontendUrl: 'http://localhost:5173', backendUrl: 'http://localhost:3001',
      dataDir: `${data}/profiles/homeinventory/data`, dbPath: `${data}/profiles/homeinventory/data/inventory.db`,
      uploadsDir: `${data}/profiles/homeinventory/uploads`, brandAssets: false,
    }],
    logs: [
      { timestamp: 1, source: 'system', level: 'success', message: 'Client loaded.' },
      { timestamp: 2, source: 'system', level: 'info', message: 'Environment checked.' },
    ],
  };
}
