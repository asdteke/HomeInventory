import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  ArrowLeft, ChevronDown, Download, ExternalLink, FolderOpen, Globe, Play, Power, RefreshCw, Settings, X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cleanLogMessage } from './LogConsole';
import { LANGUAGE_OPTIONS, LauncherI18nProvider, useLauncherI18n } from './i18n';
import {
  LAUNCHER_VERSION, UPDATE_ENDED, formatElapsed, hasTauriRuntime, loadSettings, localizedInstallState, localizedPortMessage,
  localizedUpdateState, mockSnapshot, overrides, parsePort, saveSettings, validatePortInputs,
  type BackupResult, type CommandResult, type HttpsStatus, type LauncherSettings, type LauncherSnapshot,
  type PanelView, type PortCheckResult, type ProfileStatus, type Progress, type SuggestedPorts,
  type UpdateCheckResult, type UpdateOffer,
} from './launcher';
import {
  LanAddress, LanguageSelect, PANEL_TITLES, PanelPages, emptyServerForm, serverFormEntries,
  type ServerForm,
} from './panels';
import { BusyIcon, HouseMark, MenuRow, Switch, Toast } from './ui';

/** Ana ekranın o anki hâli. Ev her hâlde aynı yerde durur, yalnız doluluğu değişir. */
type Stage = {
  level: number;
  lit?: boolean;
  working?: boolean;
  title: string;
  text?: ReactNode;
  /** Süren işin adı; verilirse doluluk yüzdesiyle birlikte gösterilir. */
  progress?: string;
  actions?: ReactNode;
  below?: ReactNode;
};

function LanguageQuickPicker() {
  const { locale, setLocale, t } = useLauncherI18n();
  return (
    <label className="language-quick-picker">
      <Globe aria-hidden="true" />
      <span>{LANGUAGE_OPTIONS.find(option => option.code === locale)?.label ?? locale}</span>
      <ChevronDown aria-hidden="true" />
      {/* Yerel menü bütün düğmeyi kaplar. */}
      <LanguageSelect className="" value={locale} onChange={setLocale} label={t('language.launcherLanguage')} />
    </label>
  );
}

export function App() {
  return <LauncherI18nProvider><AppContent /></LauncherI18nProvider>;
}

function AppContent() {
  const { locale, setLocale, t } = useLauncherI18n();
  const [snapshot, setSnapshot] = useState<LauncherSnapshot | null>(null);
  const [settings, setSettings] = useState<LauncherSettings>(() => loadSettings());
  const [busy, setBusy] = useState<string | null>(null);
  // Hata, sıradaki denemeye kadar ekranda kalır; bilgi kısa süre görünür.
  const [failure, setFailure] = useState('');
  const [loadError, setLoadError] = useState('');
  const [toast, setToast] = useState('');
  const closeToast = useCallback(() => setToast(''), []);
  const say = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    if (tone === 'error') setFailure(message);
    else setToast(message);
  }, []);
  const fail = useCallback((error: unknown) => {
    setFailure(error instanceof Error ? error.message : String(error));
  }, []);

  const [panel, setPanel] = useState<PanelView | null>(null);
  /** Panelin açıldığı sayfa: geri düğmesi oradan ana ekrana döner. */
  const [panelRoot, setPanelRoot] = useState<PanelView>('menu');
  const [panelClosing, setPanelClosing] = useState(false);
  const openPanel = useCallback((view: PanelView) => {
    setPanelRoot(view);
    setPanel(view);
    setPanelClosing(false);
  }, []);

  const [serverReady, setServerReady] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [warmup, setWarmup] = useState(10);
  const [openedUrl, setOpenedUrl] = useState('');

  const [form, setForm] = useState<ServerForm>(emptyServerForm);
  const { portApi, portUi } = form;
  const changeForm = useCallback((patch: Partial<ServerForm>) => setForm(current => ({ ...current, ...patch })), []);
  const [portCheck, setPortCheck] = useState<PortCheckResult | null>(null);
  const [portCheckRevision, setPortCheckRevision] = useState(0);

  // User must click to start — no auto-boot
  const [userStarted, setUserStarted] = useState(false);
  const [autoStartPending, setAutoStartPending] = useState(false);
  const [setupAutoBlocked, setSetupAutoBlocked] = useState(false);
  const [installStartedAt, setInstallStartedAt] = useState<number | null>(null);
  const [elapsedNow, setElapsedNow] = useState(() => Date.now());

  // Updater state
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<Progress | null>(null);
  const [updateNotice, setUpdateNotice] = useState('');
  const [initialUpdateCheckStarted, setInitialUpdateCheckStarted] = useState(false);
  const [updateListenerReady, setUpdateListenerReady] = useState(false);
  const [bundledSyncRetryAvailable, setBundledSyncRetryAvailable] = useState(false);
  // "Later" hides an update offer for this session only.
  const [deferredUpdateVersion, setDeferredUpdateVersion] = useState('');
  const bundledSyncInFlightRef = useRef(false);
  const httpsActivationRef = useRef(false);

  // First install of the managed app (standard, non-Store launcher)
  const [firstInstall, setFirstInstall] = useState<Progress | null>(null);

  // Production installs (Store, or a managed install with the prebuilt UI)
  // serve the app and the API on one port.
  const singlePort = Boolean(snapshot?.storeBuild) || snapshot?.runMode === 'production';

  /* ── Refresh ── */
  const refresh = useCallback(async () => {
    if (!hasTauriRuntime()) {
      setSnapshot(prev => {
        const next = mockSnapshot(settings, t);
        if (!prev?.activeProfileId) return next;
        const activePreview = prev.profiles.find(profile => profile.id === prev.activeProfileId);
        if (!activePreview) return next;
        return {
          ...next,
          activeProfileId: prev.activeProfileId,
          profiles: next.profiles.map(profile => profile.id === prev.activeProfileId ? {
            ...profile,
            running: true,
            backendPort: activePreview.backendPort,
            frontendPort: activePreview.frontendPort,
            backendUrl: activePreview.backendUrl,
            frontendUrl: activePreview.frontendUrl,
          } : profile),
        };
      });
      return;
    }
    try {
      setSnapshot(await invoke<LauncherSnapshot>('detect_tools', { overrides: overrides(settings) }));
      setLoadError('');
    } catch (e) { setLoadError(String(e)); }
  }, [settings, t]);

  useEffect(() => { saveSettings(settings); refresh(); }, [settings, refresh]);
  useEffect(() => { const t = setInterval(refresh, 2000); return () => clearInterval(t); }, [refresh]);
  // The app window sidebar edits the same settings; keep both windows in sync.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'hi-settings') setSettings(loadSettings());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Listener for update-progress
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    let mounted = true;
    if (hasTauriRuntime()) {
      listen<Progress>('update-progress', (event) => {
        setUpdateProgress(event.payload);
        if (event.payload.error) {
          setUpdateNotice(event.payload.error);
        }
        const terminal = UPDATE_ENDED.includes(event.payload.state);
        if (terminal) {
          const bundledSyncTerminal = bundledSyncInFlightRef.current;
          if (bundledSyncTerminal) {
            bundledSyncInFlightRef.current = false;
            const canRetry = event.payload.state !== 'Completed';
            setBundledSyncRetryAvailable(canRetry);
            if (canRetry) {
              setUpdateNotice(event.payload.message);
            }
          } else if (event.payload.state !== 'Completed') {
            fail(event.payload.error || event.payload.message);
          }
          if (event.payload.state === 'Completed') {
            // A successful managed update becomes the active install. Clear a
            // legacy/custom project path so later launches keep using it.
            setSettings(current => current.projectPath
              ? { ...current, projectPath: '' }
              : current);
          }
          setTimeout(() => {
            setUpdateProgress(null);
            setUpdateResult(null);
            setBusy(null);
          }, 3000);
          refresh();
        }
      }).then((fn) => {
        if (!mounted) {
          fn();
          return;
        }
        unlisten = fn;
        setUpdateListenerReady(true);
      }).catch((err) => {
        if (mounted) {
          setUpdateNotice(err instanceof Error ? err.message : String(err));
        }
      });
    }
    return () => {
      mounted = false;
      if (unlisten) unlisten();
    };
  }, [refresh, fail]);

  // Listener for install-progress (first install)
  useEffect(() => {
    if (!hasTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    let mounted = true;
    listen<Progress>('install-progress', (event) => {
      setFirstInstall(event.payload);
    }).then((fn) => {
      if (!mounted) {
        fn();
        return;
      }
      unlisten = fn;
    }).catch(() => undefined);
    return () => {
      mounted = false;
      if (unlisten) unlisten();
    };
  }, []);

  // Events from the optional app window (app mode)
  useEffect(() => {
    if (!hasTauriRuntime()) return;
    let mounted = true;
    const unlisteners: Array<() => void> = [];
    const keep = (fn: () => void) => {
      if (mounted) unlisteners.push(fn);
      else fn();
    };
    listen<{ classic: boolean }>('app-window-closed', (event) => {
      if (!event.payload.classic) return;
      setSettings(current => ({ ...current, appMode: false }));
      say(t('appMode.classicNotice'));
    }).then(keep).catch(() => undefined);
    listen<{ tab: PanelView }>('launcher-open-tab', (event) => {
      openPanel(event.payload.tab);
    }).then(keep).catch(() => undefined);
    return () => {
      mounted = false;
      unlisteners.forEach(fn => fn());
    };
  }, [t, say, openPanel]);

  const checkForUpdates = async () => {
    setCheckingUpdates(true);
    setUpdateNotice('');
    setUpdateResult(null);
    try {
      if (!hasTauriRuntime()) {
        await new Promise((r) => setTimeout(r, 1000));
        setUpdateResult({
          currentAppVersion: snapshot?.appVersion || LAUNCHER_VERSION,
          latestAppVersion: LAUNCHER_VERSION,
          currentLauncherVersion: snapshot?.launcherVersion || LAUNCHER_VERSION,
          latestLauncherVersion: LAUNCHER_VERSION,
          appReleaseNotes: null,
          launcherReleaseNotes: null,
          appUpdateAvailable: false,
          launcherUpdateAvailable: false,
          requiredActions: [],
        });
        return;
      }
      const result = await invoke<UpdateCheckResult>('check_updates', { overrides: overrides(settings) });
      setUpdateResult(result);
      if (!result.appUpdateAvailable && !result.launcherUpdateAvailable) {
        setUpdateNotice(t('update.upToDateNotice'));
      }
    } catch (err) {
      setUpdateNotice(err instanceof Error ? err.message : String(err));
    } finally {
      setCheckingUpdates(false);
    }
  };

  useEffect(() => {
    if (
      initialUpdateCheckStarted
      || !updateListenerReady
      || !hasTauriRuntime()
      || !snapshot
      || snapshot.storeBuild
      || snapshot.appSource === 'missing'
      || snapshot.activeProfileId
      || busy === 'bundled-sync'
      || busy === 'first-install'
      || Boolean(updateProgress)
      || bundledSyncRetryAvailable
    ) {
      return;
    }

    // Only checks. Updates are offered, never installed automatically.
    setInitialUpdateCheckStarted(true);
    checkForUpdates();
  }, [
    bundledSyncRetryAvailable,
    busy,
    initialUpdateCheckStarted,
    snapshot?.activeProfileId,
    snapshot?.appSource,
    snapshot?.appVersion,
    snapshot?.bundledSyncRequired,
    snapshot?.launcherVersion,
    snapshot?.storeBuild,
    updateListenerReady,
    updateProgress,
  ]);

  const triggerUpdate = async () => {
    if (!updateResult) {
      setUpdateNotice(t('update.checkFirst'));
      setUpdateProgress(null);
      return;
    }

    if (!updateResult.appUpdateAvailable && !updateResult.launcherUpdateAvailable) {
      setUpdateNotice(t('update.noInstallAvailable'));
      setUpdateProgress(null);
      return;
    }

    setUpdateNotice('');
    setBusy('update');
    setUpdateProgress({ state: 'Starting', message: t('update.initializing'), progress: 0.01 });
    try {
      if (!hasTauriRuntime()) {
        setUpdateProgress({ state: 'Backing Up', message: t('update.backingUp'), progress: 0.2 });
        await new Promise((r) => setTimeout(r, 1000));
        setUpdateProgress({ state: 'Downloading', message: t('update.downloading'), progress: 0.4 });
        await new Promise((r) => setTimeout(r, 1000));
        setUpdateProgress({ state: 'Installing', message: t('update.installing'), progress: 0.7 });
        await new Promise((r) => setTimeout(r, 1500));
        setUpdateProgress({ state: 'Completed', message: t('update.complete'), progress: 1.0 });
        setTimeout(() => {
          setUpdateProgress(null);
          setUpdateResult(null);
          setBusy(null);
        }, 3000);
        return;
      }
      await invoke('update_all', { overrides: overrides(settings) });
    } catch (err) {
      setUpdateNotice(err instanceof Error ? err.message : String(err));
      fail(err);
      setUpdateProgress(null);
      setBusy(null);
    }
  };

  const profiles = snapshot?.profiles ?? [];
  const isStoreBuild = Boolean(snapshot?.storeBuild);
  const active = profiles.find(p => p.id === snapshot?.activeProfileId) ?? null;
  const [selId, setSelId] = useState('homeinventory');
  useEffect(() => { if (snapshot?.activeProfileId) setSelId(snapshot.activeProfileId); }, [snapshot?.activeProfileId]);
  const selProfile = profiles.find(p => p.id === selId) || profiles[0] || null;
  const selectedProfileId = selProfile?.id ?? null;
  const selectedBackendPort = selProfile ? parsePort(portApi, selProfile.backendPort) : 3001;
  const selectedFrontendPort = selProfile
    ? singlePort ? selectedBackendPort : parsePort(portUi, selProfile.frontendPort)
    : 5173;
  const portInputError = useMemo(() => {
    if (!singlePort) return validatePortInputs(portApi, portUi, selProfile, t);
    if (!selProfile) return t('status.noProfile');
    const backendPort = parsePort(portApi, selProfile.backendPort);
    if (backendPort < 1024 || backendPort > 65535) return t('status.localPortRange');
    return '';
  }, [singlePort, portApi, portUi, selProfile, t]);
  const existingHomeInventory = Boolean(portCheck?.existingHomeInventory && portCheck.existingFrontendUrl);
  const portBusy = Boolean(!portInputError && portCheck && !portCheck.ok && !existingHomeInventory);
  const checkingPorts = Boolean(selectedProfileId && !portInputError && !portCheck);
  const portBlocked = Boolean(portInputError);
  const portStatusBlocked = Boolean(portInputError || (portCheck && !portCheck.ok && !existingHomeInventory));
  const portMessage = portInputError || localizedPortMessage(portCheck, t, singlePort);
  const launchBackendPort = portBusy && portCheck ? portCheck.suggestedBackendPort : selectedBackendPort;
  const launchFrontendPort = singlePort
    ? launchBackendPort
    : portBusy && portCheck ? portCheck.suggestedFrontendPort : selectedFrontendPort;

  const ready = useMemo(() => {
    if (!snapshot) return false;
    const s = snapshot.setup;
    return s.node && s.npm && s.projectRootValid && s.rootDependencies && s.clientDependencies && s.envFile;
  }, [snapshot]);

  const updateAvailable = Boolean(updateResult?.appUpdateAvailable || updateResult?.launcherUpdateAvailable);
  const updateBlockedByNode = Boolean(updateResult?.requiredActions.includes('nodeMajorUpgrade'));

  // The app bundled with this launcher is not optional: the user already
  // chose this launcher version, and launcher and app are released together,
  // so it is installed automatically (see the effect after startBundledSync).
  // Only the verified online release is offered as an optional update.
  const bundledSyncPending = Boolean(
    !isStoreBuild
    && snapshot?.bundledSyncRequired
    && snapshot.appSource === 'managed'
    && !settings.projectPath.trim()
  );
  const updateOffer: UpdateOffer | null = isStoreBuild || !snapshot || bundledSyncPending
    ? null
    : updateResult && updateAvailable
        ? {
          kind: 'online',
          version: updateResult.appUpdateAvailable ? updateResult.latestAppVersion : updateResult.latestLauncherVersion,
          blockedByNode: updateBlockedByNode,
        }
        : null;
  const updateOfferSkipped = Boolean(updateOffer && settings.skippedUpdateVersion === updateOffer.version);
  const updateOfferHidden = Boolean(updateOffer && (updateOfferSkipped || deferredUpdateVersion === updateOffer.version));

  const deferUpdate = () => {
    if (updateOffer) setDeferredUpdateVersion(updateOffer.version);
    setUpdateNotice('');
  };

  const skipUpdate = () => {
    if (!updateOffer) return;
    const version = updateOffer.version;
    setSettings(current => ({ ...current, skippedUpdateVersion: version }));
    say(t('update.skippedNotice', { version }));
  };

  const reviewUpdateOffer = () => {
    setDeferredUpdateVersion('');
    setSettings(current => current.skippedUpdateVersion ? { ...current, skippedUpdateVersion: '' } : current);
  };

  // Installs the newer app bundled with this launcher. It only replaces the
  // app files and finishes stopped; the next Start runs the new version.
  const startBundledSync = () => {
    if (!hasTauriRuntime() || bundledSyncInFlightRef.current || busy) return;
    bundledSyncInFlightRef.current = true;
    setBundledSyncRetryAvailable(false);
    setUpdateNotice('');
    setBusy('bundled-sync');
    setUpdateProgress({
      state: 'Starting',
      message: t('update.bundledInstalling', { version: snapshot?.launcherVersion || '' }),
      progress: 0.01,
    });
    invoke<CommandResult>('sync_bundled_managed_app', {
      request: {
        overrides: overrides(settings),
        backendPort: launchBackendPort,
        frontendPort: launchFrontendPort,
      },
    }).catch((err) => {
      bundledSyncInFlightRef.current = false;
      setBundledSyncRetryAvailable(true);
      setUpdateNotice(err instanceof Error ? err.message : String(err));
      setUpdateProgress(null);
      setBusy(null);
      refresh();
    });
  };

  // Brings the managed app up to the version bundled with this launcher as
  // soon as nothing is running, once per launcher session. A failure leaves
  // the retry card (bundledSyncRetryAvailable) instead of looping.
  const bundledSyncAttemptedRef = useRef(false);
  useEffect(() => {
    if (
      !bundledSyncPending
      || bundledSyncAttemptedRef.current
      || !hasTauriRuntime()
      || snapshot?.activeProfileId
      || busy
      || bundledSyncRetryAvailable
    ) {
      return;
    }
    bundledSyncAttemptedRef.current = true;
    startBundledSync();
  });

  const applyUpdateOffer = () => {
    if (!updateOffer) return;
    triggerUpdate();
  };
  // A standard launcher with nothing installed yet offers the first install
  // of the app that ships with it instead of asking for a folder.
  const firstInstallAvailable = !isStoreBuild
    && snapshot?.appSource === 'missing'
    && !settings.projectPath.trim();
  const projectRootMissing = !isStoreBuild && Boolean(snapshot && !snapshot.projectRoot.trim());
  const projectRootInvalid = !isStoreBuild && Boolean(snapshot?.projectRoot.trim() && !snapshot.setup.projectRootValid);
  const projectRootInstallable = !isStoreBuild && Boolean(snapshot?.setup.projectRootInstallable);
  const projectRootBlocked = !isStoreBuild && (projectRootMissing || (projectRootInvalid && !projectRootInstallable));
  // Başlat düğmesinin üstünde duran, hata olmayan açıklama.
  const launchHint = existingHomeInventory || portStatusBlocked
    ? portMessage
    : isStoreBuild && !ready
      ? t('setup.storePreparation')
      : projectRootMissing
        ? t('setup.chooseFolderHelp')
        : projectRootInstallable
          ? t('setup.emptyFolderSelected')
          : projectRootInvalid ? t('setup.invalidFolder') : '';

  const chooseInstallFolder = async () => {
    if (!hasTauriRuntime()) {
      say(t('status.folderPickerDesktop'));
      return;
    }
    try {
      const selected = await invoke<string | null>('choose_path', { request: { kind: 'project' } });
      if (!selected) return;
      setSettings(current => ({ ...current, projectPath: selected }));
      setSetupAutoBlocked(false);
      setFailure('');
    } catch (err) {
      fail(err);
    }
  };

  const clearInstallFolder = () => {
    setSettings(current => ({ ...current, projectPath: '' }));
    setSetupAutoBlocked(false);
    setFailure('');
  };

  /* ── Server polling ── */
  useEffect(() => {
    if (!active) { setServerReady(false); return; }
    if (!hasTauriRuntime() && new URLSearchParams(window.location.search).get('preview') === 'running') {
      setServerReady(true);
      return;
    }
    let on = true;
    const poll = async () => {
      try {
        const ready = await invoke<boolean>('is_server_ready', { port: active.frontendPort });
        if (ready) {
          if (on) setServerReady(true);
        } else {
          if (on) setTimeout(poll, 500);
        }
      } catch {
        if (on) setTimeout(poll, 500);
      }
    };
    poll();
    return () => { on = false; };
  }, [active]);

  useEffect(() => {
    if (active && !serverReady) {
      // The first start of a fresh install can take up to two minutes, so the
      // bar slows down as it approaches the end instead of stalling early.
      const t = setInterval(() => setWarmup(p => p < 95 ? p + Math.max(1, Math.round((95 - p) / 12)) : p), 600);
      return () => clearInterval(t);
    }
    if (serverReady) setWarmup(100);
    else setWarmup(10);
  }, [active, serverReady]);

  useEffect(() => {
    if (!userStarted || busy || active || serverReady || stopped || !ready || !snapshot) return;
    const lastError = [...snapshot.logs].reverse().find(log => log.level === 'error');
    const nextNotice = lastError
      ? `${lastError.source}: ${lastError.message}`
      : t('status.setupStopped');
    setFailure(cleanLogMessage(nextNotice));
    setUserStarted(false);
  }, [active, busy, ready, serverReady, snapshot, stopped, userStarted]);

  useEffect(() => {
    if (
      busy === 'bundled-sync'
      || bundledSyncInFlightRef.current
      || !active
      || !serverReady
      || !settings.autoOpen
      || openedUrl === active.frontendUrl
      || !hasTauriRuntime()
    ) return;
    setOpenedUrl(active.frontendUrl);
    const opened = settings.appMode
      ? invoke('open_app_window', { url: active.frontendUrl, reload: true })
      : invoke('open_app', { url: active.frontendUrl });
    opened.catch(fail);
  }, [active, busy, serverReady, settings.autoOpen, settings.appMode, openedUrl]);

  const openActiveApp = (url: string) => run(
    'open-app',
    () => settings.appMode
      ? invoke('open_app_window', { url })
      : invoke('open_app', { url }),
  );

  useEffect(() => {
    const certificateNeedsRefresh = Boolean(
      snapshot?.httpsStatus
      && (
        (snapshot.localIp && snapshot.httpsStatus.localIp !== snapshot.localIp)
        || snapshot.httpsStatus.certificateExpiresAt <= Math.floor(Date.now() / 1000) + 24 * 60 * 60
      )
    );
    if (!active || !serverReady || !settings.mobileHttps || (snapshot?.httpsStatus && !certificateNeedsRefresh) || busy || !hasTauriRuntime()) {
      if (!active || !settings.mobileHttps) httpsActivationRef.current = false;
      return;
    }
    if (httpsActivationRef.current) return;
    httpsActivationRef.current = true;
    enableMobileHttps().finally(() => { httpsActivationRef.current = false; });
  }, [active, serverReady, settings.mobileHttps, snapshot?.httpsStatus, snapshot?.localIp, busy]);

  useEffect(() => {
    if (!selectedProfileId || portInputError) {
      setPortCheck(null);
      return;
    }

    setPortCheck(null);

    if (isStoreBuild) {
      setPortCheck({
        ok: true,
        backendPort: selectedBackendPort,
        frontendPort: selectedBackendPort,
        backendOk: true,
        frontendOk: true,
        suggestedBackendPort: selectedBackendPort,
        suggestedFrontendPort: selectedBackendPort,
        existingHomeInventory: false,
        existingFrontendUrl: null,
        message: t('status.localPortValid'),
      });
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      if (!hasTauriRuntime()) {
        setPortCheck({
          ok: true,
          backendPort: selectedBackendPort,
          frontendPort: selectedFrontendPort,
          backendOk: true,
          frontendOk: true,
          suggestedBackendPort: selectedBackendPort,
          suggestedFrontendPort: selectedFrontendPort,
          existingHomeInventory: false,
          existingFrontendUrl: null,
          message: t('status.previewPortsValid'),
        });
        return;
      }

      try {
        const result = await invoke<PortCheckResult>('check_ports', {
          request: { backendPort: selectedBackendPort, frontendPort: selectedFrontendPort, singlePort },
        });
        if (!cancelled) setPortCheck(result);
      } catch (e) {
        if (!cancelled) {
          setPortCheck({
            ok: false,
            backendPort: selectedBackendPort,
            frontendPort: selectedFrontendPort,
            backendOk: false,
            frontendOk: false,
            suggestedBackendPort: selectedBackendPort,
            suggestedFrontendPort: selectedFrontendPort,
            existingHomeInventory: false,
            existingFrontendUrl: null,
            message: String(e),
          });
        }
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isStoreBuild,
    portCheckRevision,
    singlePort,
    selectedProfileId,
    selectedBackendPort,
    selectedFrontendPort,
    portInputError,
  ]);

  /* ── Actions ── */
  // Başarıyı ekranın kendisi gösterir; yalnız hata söylenir.
  async function run(label: string, action: () => Promise<CommandResult | unknown>): Promise<boolean> {
    setBusy(label);
    setFailure('');
    try {
      if (!hasTauriRuntime()) {
        await new Promise(r => setTimeout(r, 1500));
        return true;
      }
      await action();
      await refresh();
      return true;
    } catch (e) {
      fail(e);
      return false;
    }
    finally { setBusy(null); }
  }

  async function chooseRandomPorts() {
    setBusy('random-ports');
    try {
      const suggested = hasTauriRuntime()
        ? await invoke<SuggestedPorts>('suggest_random_ports')
        : { backendPort: 43101, frontendPort: 43102 };
      changeForm({ portApi: String(suggested.backendPort), portUi: String(suggested.frontendPort) });
      setPortCheck(null);
      setPortCheckRevision(current => current + 1);
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  }

  const doStart = async (
    p: ProfileStatus,
    requestedBackendPort = launchBackendPort,
    requestedFrontendPort = launchFrontendPort,
  ) => {
    if (checkingPorts) {
      return;
    }
    if (existingHomeInventory && portCheck?.existingFrontendUrl) {
      setAutoStartPending(false);
      setUserStarted(false);
      await run('open-existing', () => invoke('open_app', { url: portCheck.existingFrontendUrl }));
      return;
    }
    if (portBlocked) {
      fail(portMessage);
      return;
    }
    const backendPort = requestedBackendPort;
    const frontendPort = requestedFrontendPort;
    if (portBusy && portCheck) {
      changeForm({ portApi: String(backendPort), portUi: String(frontendPort) });
    }
    setFailure('');
    setUserStarted(true);
    setStopped(false);
    setServerReady(false);
    if (!hasTauriRuntime()) {
      setSnapshot(prev => prev ? {
        ...prev,
        activeProfileId: p.id,
        profiles: prev.profiles.map(profile => profile.id === p.id ? {
          ...profile,
          running: true,
          backendPort,
          frontendPort,
          frontendUrl: `http://127.0.0.1:${frontendPort}`,
          backendUrl: `http://127.0.0.1:${backendPort}`,
        } : profile),
      } : prev);
      setServerReady(true);
      return;
    }
    const started = await run(`start-${p.id}`, () => invoke('start_profile', {
      request: { profileId: p.id, backendPort, frontendPort, overrides: overrides(settings) },
    }));
    if (!started) {
      setAutoStartPending(false);
      setUserStarted(false);
    }
  };

  const doStop = async () => {
    setStopped(true); setServerReady(false); setPanel(null);
    setAutoStartPending(false); setUserStarted(false);
    if (!hasTauriRuntime()) {
      setSnapshot(prev => prev ? {
        ...prev,
        activeProfileId: null,
        profiles: prev.profiles.map(profile => ({ ...profile, running: false })),
      } : prev);
      return;
    }
    await run('stop', () => invoke('stop_profile'));
  };

  const enableMobileHttps = async () => {
    if (!active) {
      fail(t('https.startFirst'));
      return;
    }
    setBusy('https');
    try {
      if (!hasTauriRuntime()) {
        setSettings(current => ({ ...current, mobileHttps: true }));
        say(t('https.previewEnabled'));
        return;
      }
      const status = await invoke<HttpsStatus>('enable_https', {
        request: {
          profileId: active.id,
          overrides: overrides(settings),
          httpsPort: 5443,
        },
      });
      setSettings(current => ({ ...current, mobileHttps: true }));
      say(t('https.readyNotice', { url: status.httpsUrl }));
      await refresh();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const disableMobileHttps = async () => {
    setBusy('https');
    try {
      if (hasTauriRuntime() && snapshot?.httpsStatus) {
        await invoke<CommandResult>('disable_https');
      }
      say(t('https.disabledNotice'));
      setSettings(current => ({ ...current, mobileHttps: false }));
      await refresh();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const rotateMobileCa = async () => {
    if (!active || !window.confirm(
      t('https.rotateConfirm')
    )) return;
    setBusy('https');
    try {
      if (hasTauriRuntime()) {
        if (snapshot?.httpsStatus) await invoke<CommandResult>('disable_https');
        const result = await invoke<CommandResult>('rotate_https_ca', {
          request: { profileId: active.id },
        });
        say(result.message);
      } else {
        say(t('https.rotatePreview'));
      }
      setSettings(current => ({ ...current, mobileHttps: false }));
      await refresh();
    } catch (error) {
      fail(error);
    } finally {
      setBusy(null);
    }
  };

  const doInstall = async (automatic = false) => {
    setInstallStartedAt(Date.now());
    const ok = await run('install', () => invoke('install_dependencies', { overrides: overrides(settings) }));
    setInstallStartedAt(null);
    if (!ok) {
      setSetupAutoBlocked(true);
      setAutoStartPending(false);
      setUserStarted(false);
      return false;
    }
    if (!automatic) setSetupAutoBlocked(false);
    return ok;
  };

  const doBackup = async (p: ProfileStatus): Promise<BackupResult> => {
    setBusy('backup');
    try {
      if (!hasTauriRuntime()) {
        return {
          ok: true,
          message: t('status.backupPreview', { name: p.name }),
          path: `${snapshot?.appDataDir || '/tmp'}/backups/${p.id}-preview`,
        };
      }
      const result = await invoke<BackupResult>('backup_now', { request: { profileId: p.id } });
      await refresh();
      return result;
    } finally {
      setBusy(null);
    }
  };

  const doLaunch = async (p: ProfileStatus) => {
    if (portBlocked) {
      fail(portMessage);
      return;
    }

    const entries = serverFormEntries(form);
    let envError: unknown = null;
    const backendPort = launchBackendPort;
    const frontendPort = launchFrontendPort;
    if (portApi.trim()) entries['PORT'] = String(backendPort);
    // The production server has no separate UI port.
    if (!singlePort && portUi.trim()) entries['FRONTEND_PORT'] = String(frontendPort);
    if (!singlePort && portUi.trim()) entries['VITE_PORT'] = String(frontendPort);

    if (Object.keys(entries).length > 0 && hasTauriRuntime()) {
      try { await invoke('write_env', { overrides: overrides(settings), request: { entries } }); }
      catch (e) { envError = e; }
    }

    await doStart(p, backendPort, frontendPort);
    if (envError) fail(envError);
  };

  /* ── Continue once after a user-requested first-time setup ── */
  useEffect(() => {
    if (autoStartPending && userStarted && hasTauriRuntime() && snapshot && ready && !snapshot.activeProfileId && !busy && !stopped && portCheck) {
      setAutoStartPending(false);
      const dp = snapshot.profiles.find(p => p.id === 'homeinventory');
      if (dp) doLaunch(dp);
    }
  }, [autoStartPending, snapshot, ready, busy, stopped, userStarted, portCheck]);

  useEffect(() => {
    if (busy !== 'install' && busy !== 'first-install') return;
    const timer = window.setInterval(() => setElapsedNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [busy]);

  /* ── First install of the app that ships with the launcher ── */
  const doFirstInstall = async () => {
    setSetupAutoBlocked(false);
    setFailure('');
    setInstallStartedAt(Date.now());
    setElapsedNow(Date.now());
    setFirstInstall({ state: 'Preparing', message: t('firstInstall.statePreparing'), progress: 0.02 });
    setBusy('first-install');
    try {
      if (!hasTauriRuntime()) {
        await new Promise(r => setTimeout(r, 1500));
        setFirstInstall({ state: 'Completed', message: t('firstInstall.stateCompleted'), progress: 1 });
        return;
      }
      await invoke<CommandResult>('install_managed_app', { overrides: overrides(settings) });
      // Start the freshly installed app once, exactly like pressing Start.
      setAutoStartPending(true);
      setUserStarted(true);
      setStopped(false);
      await refresh();
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setFirstInstall({ state: 'Failed', message, progress: 1, error: message });
      setSetupAutoBlocked(true);
      setAutoStartPending(false);
      setUserStarted(false);
    } finally {
      setInstallStartedAt(null);
      setBusy(null);
    }
  };

  const closePanel = useCallback(() => setPanelClosing(true), []);
  const backFromPanel = useCallback(() => {
    if (panel === panelRoot || panel === 'menu') closePanel();
    else setPanel('menu');
  }, [panel, panelRoot, closePanel]);
  useEffect(() => {
    if (!panel) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') backFromPanel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, backFromPanel]);

  // Odak, açılan panele ve kapanınca ana ekrana geçer.
  const homeRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const settingsRef = useRef<HTMLButtonElement>(null);
  const panelOpen = Boolean(panel) && !panelClosing;
  const hadPanel = useRef(false);
  useEffect(() => {
    homeRef.current?.toggleAttribute('inert', panelOpen);
    if (panelOpen) backRef.current?.focus({ preventScroll: true });
    else if (hadPanel.current) settingsRef.current?.focus({ preventScroll: true });
    hadPanel.current = panelOpen;
  }, [panelOpen, Boolean(snapshot)]);

  /* ── Render ── */
  if (!snapshot) {
    return (
      <div className="home">
        <section className="home-stage" role="status">
          <HouseMark level={0} working={!loadError} />
          <p className={loadError ? 'home-failure' : 'soft late'}>{loadError || t('status.loadingEnvironment')}</p>
          {loadError && <button type="button" className="btn-secondary" onClick={() => refresh()}><RefreshCw />{t('firstInstall.retry')}</button>}
        </section>
      </div>
    );
  }

  const elapsed = formatElapsed(installStartedAt ? Math.max(0, Math.floor((elapsedNow - installStartedAt) / 1000)) : 0);
  const portLabel = active
    ? singlePort ? t('running.port', { port: active.backendPort }) : t('running.ports', { backend: active.backendPort, frontend: active.frontendPort })
    : singlePort ? t('running.port', { port: launchBackendPort }) : t('running.ports', { backend: launchBackendPort, frontend: launchFrontendPort });
  const lanUrl = active
    ? snapshot.lanStatus?.frontendUrl || (snapshot.localIp ? `http://${snapshot.localIp}:${active.frontendPort}` : active.frontendUrl)
    : '';
  const portLaunchLabel = singlePort
    ? t('setup.launchOnPort', { port: launchBackendPort })
    : t('setup.launchOn', { backend: launchBackendPort, frontend: launchFrontendPort });

  const folderButton = (
    <button type="button" className="btn-ghost" onClick={chooseInstallFolder} disabled={Boolean(busy)}>
      <FolderOpen />{firstInstallAvailable ? t('firstInstall.customFolder') : t('setup.chooseInstallFolder')}
    </button>
  );
  const clearFolderButton = projectRootBlocked && settings.projectPath && (
    <button type="button" className="btn-ghost" onClick={clearInstallFolder}>{t('common.clear')}</button>
  );

  /** Ana ekranın altındaki güncelleme satırı ya da önerisi. */
  const updateSection = () => {
    if (isStoreBuild) return null;
    if (updateOffer && !updateOfferHidden) {
      return (
        <section className="offer">
          <strong>{t('update.offerTitle', { version: updateOffer.version })}</strong>
          <p>{updateOffer.blockedByNode ? t('update.nodeUpgradeBeforeInstall') : t('update.offerOnline')}</p>
          <div className="actions">
            <button type="button" className="btn-secondary btn-sm" onClick={applyUpdateOffer} disabled={Boolean(busy) || updateOffer.blockedByNode}>
              <Download />{t('update.updateNow')}
            </button>
            <button type="button" className="btn-ghost btn-sm" onClick={deferUpdate} disabled={Boolean(busy)}>{t('update.later')}</button>
            <button type="button" className="btn-ghost btn-sm" onClick={skipUpdate} disabled={Boolean(busy)}>{t('update.skipVersion')}</button>
          </div>
        </section>
      );
    }
    if (updateOffer) {
      return (
        <div className="row">
          <span className="row-copy">
            <span className="row-label">{updateOfferSkipped ? t('update.skippedTitle', { version: updateOffer.version }) : t('update.postponedTitle', { version: updateOffer.version })}</span>
          </span>
          <button type="button" className="btn-secondary btn-sm" onClick={reviewUpdateOffer} disabled={Boolean(busy)}>{t('update.review')}</button>
        </div>
      );
    }
    const detail = checkingUpdates
      ? t('update.checking')
      : updateResult ? t('update.noneAvailable') : updateNotice ? t('update.temporarilyUnavailable') : '';
    return (
      <div className="row">
        <span className="row-copy">
          <span className="row-label">{t('update.kicker')}</span>
          {detail && <span className="row-detail" role="status">{detail}</span>}
        </span>
        <button type="button" className="btn-secondary btn-sm" onClick={checkForUpdates} disabled={checkingUpdates || Boolean(busy)}>
          <BusyIcon busy={checkingUpdates} icon={RefreshCw} />
          {checkingUpdates ? t('common.checking') : updateResult || updateNotice ? t('common.checkAgain') : t('update.checkUpdates')}
        </button>
      </div>
    );
  };

  const launchRows = (
    <div className="rows">
      <div className="row" title={t('appMode.toggleHelp')}>
        <span className="row-copy"><span className="row-label">{t('appMode.quickLabel')} <span className="tag">{t('appMode.beta')}</span></span></span>
        <Switch checked={settings.appMode} onChange={appMode => setSettings({ ...settings, appMode })} label={t('appMode.title')} />
      </div>
      {updateSection()}
    </div>
  );

  const stage = (): Stage => {
    const installing = busy === 'install';
    const firstInstalling = busy === 'first-install';

    /* ─── Güncelleme sürüyor ─── */
    if (updateProgress) {
      const ended = UPDATE_ENDED.includes(updateProgress.state);
      return {
        level: ended && updateProgress.state !== 'Completed' ? 0 : updateProgress.progress,
        title: ended ? localizedUpdateState(updateProgress.state, t) : t('update.inProgress'),
        progress: ended ? undefined : localizedUpdateState(updateProgress.state, t),
        text: failure ? undefined : updateProgress.error,
      };
    }

    /* ─── Paketle gelen sürüm kurulamadı ─── */
    if (bundledSyncRetryAvailable && !active) {
      return {
        level: 0,
        title: t('update.syncPaused'),
        text: updateNotice ? <span className="home-failure">{updateNotice}</span> : t('update.previousAvailable'),
        actions: (
          <>
            <button type="button" className="btn-primary is-wide" onClick={startBundledSync} disabled={Boolean(busy)}><RefreshCw />{t('update.retrySync')}</button>
            <button type="button" className="btn-ghost" onClick={() => { setBundledSyncRetryAvailable(false); deferUpdate(); }} disabled={Boolean(busy)}>{t('update.later')}</button>
          </>
        ),
      };
    }

    if (!ready && !(active && serverReady)) {
      const setup = snapshot.setup;

      /* ─── İlk kurulum ─── */
      if (firstInstalling || firstInstallAvailable) {
        if (firstInstalling && firstInstall) {
          return {
            level: firstInstall.progress,
            title: t('firstInstall.installing'),
            progress: localizedInstallState(firstInstall.state, t),
            text: t('firstInstall.elapsed', { elapsed }),
          };
        }
        const failed = firstInstall?.state === 'Failed';
        return {
          level: 0,
          title: failed ? t('firstInstall.stateFailed') : t('firstInstall.title'),
          text: failed ? <span className="home-failure">{firstInstall?.message}</span> : t('firstInstall.body'),
          actions: (
            <>
              <button type="button" className="btn-primary is-wide" onClick={doFirstInstall} disabled={Boolean(busy)}>
                {failed ? <RefreshCw /> : <Download />}
                {failed ? t('firstInstall.retry') : t('firstInstall.button')}
              </button>
              {folderButton}
            </>
          ),
          below: <p className="home-note">{t('firstInstall.network')}</p>,
        };
      }

      /* ─── Bağımlılıklar kuruluyor ─── */
      if (installing) {
        return {
          level: 0,
          working: true,
          title: isStoreBuild ? t('setup.preparingFiles') : t('firstInstall.installing'),
          text: isStoreBuild ? t('setup.elapsedBundled', { elapsed }) : t('setup.elapsedInstall', { elapsed }),
        };
      }

      /* ─── Node.js yok ─── */
      if (!isStoreBuild && (!setup.node || !setup.npm)) {
        return {
          level: 0,
          title: t('setup.nodeNotFound'),
          text: <>{t('setup.nodeHelpPrefix')} <a href="https://nodejs.org" target="_blank" rel="noreferrer">nodejs.org</a> {t('setup.nodeHelpSuffix')}</>,
          actions: <button type="button" className="btn-secondary" onClick={() => openPanel('settings')}><Settings />{t('dev.nodePath')}</button>,
        };
      }

      /* ─── Kurulum bekliyor ─── */
      return {
        level: 0,
        title: failure ? t('firstInstall.stateFailed') : projectRootBlocked ? t('firstInstall.title') : t('setup.readyToLaunch'),
        text: launchHint,
        actions: (
          <>
            <button
              type="button"
              className="btn-primary is-wide"
              onClick={() => {
                if (projectRootBlocked) {
                  chooseInstallFolder();
                  return;
                }
                setSetupAutoBlocked(false);
                setAutoStartPending(true);
                setUserStarted(true);
                doInstall(false);
              }}
              disabled={Boolean(busy) || portBlocked || checkingPorts}
            >
              <BusyIcon busy={Boolean(busy) || checkingPorts} icon={projectRootBlocked ? FolderOpen : Play} />
              {checkingPorts ? t('setup.checkingLocalPorts') : isStoreBuild ? t('setup.launchLocal') : projectRootBlocked ? t('setup.chooseInstallFolder') : projectRootInstallable ? t('setup.installLaunch') : existingHomeInventory ? t('setup.openRunning') : portBusy ? portLaunchLabel : t('setup.initializeLaunch')}
            </button>
            {setupAutoBlocked && !projectRootBlocked && folderButton}
            {clearFolderButton}
          </>
        ),
        below: launchRows,
      };
    }

    /* ─── Açılıyor ─── */
    if (!stopped && (busy?.startsWith('start-') || (active && !serverReady))) {
      return {
        level: warmup / 100,
        title: t('appMode.statusStarting'),
        progress: active ? t('setup.connectingDatabase') : t('setup.startingServices'),
        text: active ? t('setup.warmupHint') : undefined,
        actions: active && (
          <button type="button" className="btn-ghost" onClick={doStop} disabled={Boolean(busy)}><Power />{t('appMode.stop')}</button>
        ),
      };
    }

    /* ─── Çalışıyor ─── */
    if (active && serverReady) {
      return {
        level: 1,
        lit: true,
        title: t('running.ready'),
        actions: (
          <>
            <button type="button" className="btn-primary is-wide" onClick={() => openActiveApp(active.frontendUrl)} disabled={busy === 'open-app'}>
              <ExternalLink />{settings.appMode ? t('appMode.open') : t('running.openApp')}
            </button>
            {settings.appMode && (
              <button type="button" className="btn-ghost" onClick={() => run('open-browser', () => invoke('open_app', { url: active.frontendUrl }))}>
                <Globe />{t('running.openBrowser')}
              </button>
            )}
          </>
        ),
        below: (
          <>
            <LanAddress snapshot={snapshot} lanUrl={lanUrl}>
              <button type="button" className="text-link" onClick={() => openPanel('network')}>{t('shell.network')}</button>
            </LanAddress>
            <div className="split">
              <button type="button" className="btn-ghost is-danger" onClick={doStop} disabled={Boolean(busy)}>
                <BusyIcon busy={busy === 'stop'} icon={Power} />{t('appMode.stop')}
              </button>
              <span className="versions">{portLabel}</span>
            </div>
          </>
        ),
      };
    }

    /* ─── STATE 4: Stopped ─── */
    const startLabel = stopped
      ? isStoreBuild ? t('setup.restartLocal') : t('setup.restart')
      : isStoreBuild ? t('setup.launchLocal') : t('setup.launch');
    return {
      level: 0,
      title: stopped || failure ? t('appMode.statusStopped') : t('setup.readyToLaunch'),
      text: launchHint,
      actions: (
        <>
          <button
            type="button"
            className="btn-primary is-wide"
            disabled={Boolean(busy) || checkingPorts || !selProfile || portBlocked}
            onClick={() => {
              if (projectRootBlocked) {
                chooseInstallFolder();
                return;
              }
              // Start always runs the installed version; updates are offered
              // separately and never replace this action.
              if (selProfile) doLaunch(selProfile);
            }}
          >
            <BusyIcon busy={checkingPorts} icon={Play} />
            {checkingPorts
              ? t('setup.checkingLocalPorts')
              : isStoreBuild
                ? startLabel
                : projectRootBlocked
                  ? t('setup.chooseInstallFolder')
                  : existingHomeInventory
                    ? t('setup.openRunning')
                    : portBusy ? portLaunchLabel : startLabel}
          </button>
          {portBlocked && <button type="button" className="btn-ghost" onClick={() => openPanel('server')}>{t(PANEL_TITLES.server)}</button>}
          {clearFolderButton}
        </>
      ),
      below: launchRows,
    };
  };

  const current = stage();

  return (
    <div className="window">
      <div className={`home ${panelOpen ? 'is-behind' : ''}`} ref={homeRef}>
        <header className="home-top" data-tauri-drag-region>
          <LanguageQuickPicker />
          <button ref={settingsRef} type="button" className="icon-btn" onClick={() => openPanel('menu')} title={t('running.settings')} aria-label={t('running.settings')}>
            <Settings />
          </button>
        </header>

        <section className="home-stage">
          <HouseMark level={current.level} lit={current.lit} working={current.working} small={current.lit} />
          <h1 role="status" aria-live="polite">{current.title}</h1>
          {current.progress && (
            <p className="home-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(current.level * 100)} aria-label={current.progress}>
              {current.progress} <strong>{Math.round(current.level * 100)}%</strong>
            </p>
          )}
          {current.text && <p className="home-text">{current.text}</p>}
          {(failure || loadError) && (
            <div className="notice is-danger" role="alert">
              <div>
                <p className="home-failure">{failure || loadError}</p>
                <button type="button" className="text-link" onClick={() => openPanel('logs')}>{t('dev.logs')}</button>
              </div>
              {failure && <button type="button" className="icon-btn" onClick={() => setFailure('')} aria-label={t('common.close')}><X /></button>}
            </div>
          )}
          {current.actions && <div className="home-actions">{current.actions}</div>}
        </section>

        {current.below && <footer className="home-below">{current.below}</footer>}
      </div>

      {panel && (
        <section
          className={`panel ${panelClosing ? 'is-closing' : ''}`}
          role="dialog"
          aria-label={t(PANEL_TITLES[panel])}
          onAnimationEnd={event => {
            if (!panelClosing || event.target !== event.currentTarget) return;
            setPanel(null);
            setPanelClosing(false);
          }}
        >
          <header className="panel-head" data-tauri-drag-region>
            <button ref={backRef} type="button" className="round glass" onClick={backFromPanel} aria-label={t('shell.back')} title={t('shell.back')}><ArrowLeft className="flip" /></button>
            <h2>{t(PANEL_TITLES[panel])}</h2>
          </header>
          <div className="panel-body">
            <PanelPages
              view={panel}
              setView={setPanel}
              snapshot={snapshot}
              settings={settings}
              setSettings={setSettings}
              busy={busy}
              say={(message, tone) => (tone === 'error' ? setToast(message) : say(message))}
              portLabel={portLabel}
              onBackup={doBackup}
              language={locale}
              onLanguage={setLocale}
              network={{ lanUrl, onEnable: enableMobileHttps, onDisable: disableMobileHttps, onRotate: rotateMobileCa }}
              server={active ? undefined : {
                form,
                onChange: changeForm,
                portCheck,
                portMessage,
                portBlocked: portStatusBlocked,
                singlePort,
                randomPortBusy: busy === 'random-ports',
                onChooseRandomPorts: chooseRandomPorts,
                onUseSuggestedPorts: () => {
                  if (portCheck) changeForm({ portApi: String(portCheck.suggestedBackendPort), portUi: String(portCheck.suggestedFrontendPort) });
                },
                apply: ready && selProfile ? {
                  label: t('shell.applyStart'),
                  restart: false,
                  busy: checkingPorts,
                  disabled: Boolean(busy) || checkingPorts || portBlocked || Boolean(updateProgress),
                  onApply: () => {
                    closePanel();
                    doLaunch(selProfile);
                  },
                } : undefined,
              }}
              updates={{
                result: updateResult,
                checking: checkingUpdates,
                progress: updateProgress,
                notice: updateNotice,
                busy: busy === 'update',
                onCheck: checkForUpdates,
                onInstall: triggerUpdate,
              }}
            />
          </div>
        </section>
      )}

      {toast && <Toast text={toast} onClose={closeToast} />}
    </div>
  );
}
