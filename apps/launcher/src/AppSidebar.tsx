import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import {
  AlertCircle, ArrowLeft, ArrowRight, ArrowRightLeft, Box, ChevronDown, ChevronRight, ExternalLink, Home, KeyRound,
  Package, PanelLeft, Play, Power, RefreshCw, RotateCcw, Settings, Shield, ShoppingCart, SquareArrowOutUpLeft,
  UserRound, Wrench, X, type LucideIcon,
} from 'lucide-react';
import { Fragment, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import logoFull from './logo-full.svg';
import logoFullLight from './logo-full-light.svg';
import logoSymbol from './logo.svg';
import logoSymbolLight from './logo-symbol-light.svg';
import appLabels from './generated/appLabels.json';
import { APP_LANGUAGE_KEY, LauncherI18nProvider, useLauncherI18n } from './i18n';
import {
  UPDATE_ENDED, hasTauriRuntime, lastTheme, loadSettings, localizedPortMessage, mockSnapshot, overrides, parsePort, rememberTheme,
  saveSettings, validatePortInputs,
  type BackupResult, type CommandResult, type HttpsStatus, type LauncherSettings, type LauncherSnapshot,
  type PanelView, type PortCheckResult, type ProfileStatus, type Progress, type SuggestedPorts, type UpdateCheckResult,
} from './launcher';
import { PANEL_TITLES, PanelPages, emptyServerForm, serverFormEntries, type ServerForm } from './panels';
import { BusyIcon, Toast } from './ui';

/*
 * Sidebar of the optional app window ("app mode"). It runs in its own webview
 * next to the HomeInventory content webview and replaces the app's own
 * sidebar there: the app's pages first, the launcher folded into one small
 * server row that opens a launcher panel. It only talks to the launcher's
 * validated Rust commands. The page gets plain DOM events (page, language,
 * account menu) and publishes its language, theme and account on a window
 * object the launcher reads; it has no IPC.
 */

type SidebarMode = 'collapsed' | 'expanded' | 'panel';
type Ports = { backendPort: number; frontendPort: number };
type AppLabelName = keyof typeof appLabels.labels.en;
type ContentState = {
  path: string;
  /** False for app builds that do not publish their state yet. */
  published?: boolean;
  language?: string | null;
  theme?: 'light' | 'dark' | null;
  signedIn: boolean;
  isAdmin: boolean;
  userName?: string | null;
};

/** Web uygulamasının kenar çubuğuyla aynı sıra. */
const APP_PAGES: { route: string; label: AppLabelName; icon: LucideIcon; also?: string[]; divider?: boolean }[] = [
  { route: '/', label: 'home', icon: Home },
  { route: '/items', label: 'inventory', icon: Package, also: ['/organize/rooms', '/organize/categories', '/qr-labels', '/storage-labels'] },
  { route: '/organize/boxes', label: 'boxes', icon: Box, also: ['/box-labels'] },
  { route: '/shopping', label: 'shopping', icon: ShoppingCart, divider: true },
  { route: '/maintenance', label: 'maintenance', icon: Wrench },
  { route: '/borrow-requests', label: 'borrow', icon: ArrowRightLeft },
  { route: '/vault', label: 'vault', icon: KeyRound },
  { route: '/settings', label: 'settings', icon: Settings, divider: true },
];

const SIGNED_OUT_PATHS = [
  '/landing', '/login', '/register', '/forgot-password', '/reset-password',
  '/google-house-select', '/recovery-key-setup', '/house-access', '/legal-consent',
  '/privacy-policy', '/terms-of-service',
];

// HomeInventory hides its own sidebar and follows this one from 2.8.0 on.
const SHELL_SUPPORT_VERSION = [2, 8, 0];

export function supportsLauncherShell(version: string | undefined) {
  const parts = (version ?? '').split(/[.-]/).slice(0, 3).map(part => Number.parseInt(part, 10));
  if (parts.length < 3 || parts.some(Number.isNaN)) return false;
  for (let index = 0; index < 3; index += 1) {
    if (parts[index] !== SHELL_SUPPORT_VERSION[index]) return parts[index] > SHELL_SUPPORT_VERSION[index];
  }
  return true;
}

function pageIsActive(path: string, route: string, also: string[] = []) {
  if (route === '/') return path === '/';
  return [route, ...also].some(prefix => path === prefix || path.startsWith(`${prefix}/`));
}

function appLabelsFor(language: string) {
  const labels = appLabels.labels as Record<string, Record<AppLabelName, string>>;
  return labels[language] ?? labels[language.split('-')[0]] ?? labels.en;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function AppSidebar() {
  return <LauncherI18nProvider><SidebarContent /></LauncherI18nProvider>;
}

function SidebarContent() {
  const { appLanguage, setAppLanguage, t } = useLauncherI18n();
  const [snapshot, setSnapshot] = useState<LauncherSnapshot | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [panel, setPanel] = useState<PanelView | null>(null);
  // The panel stays mounted while the sidebar narrows back, so the rail
  // keeps its width instead of stretching over the app for a moment.
  const [panelClosing, setPanelClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Hata şeritte kalır, bilgi kendiliğinden kapanır.
  const [notice, setNotice] = useState('');
  const [toast, setToast] = useState('');
  const closeToast = useCallback(() => setToast(''), []);
  const say = (message: string, tone: 'info' | 'error' = 'info') => (tone === 'error' ? setNotice(message) : setToast(message));
  const [serverReady, setServerReady] = useState(false);
  const [page, setPage] = useState<ContentState | null>(null);
  const [settings, setSettingsState] = useState<LauncherSettings>(() => loadSettings());
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [checkingUpdates, setCheckingUpdates] = useState(false);
  const [updateProgress, setUpdateProgress] = useState<Progress | null>(null);
  const [updateNotice, setUpdateNotice] = useState('');
  const lastPortsRef = useRef<Ports | null>(null);
  const reloadPendingRef = useRef(false);

  const [form, setForm] = useState<ServerForm>(emptyServerForm);
  const { portApi, portUi } = form;
  const changeForm = useCallback((patch: Partial<ServerForm>) => setForm(current => ({ ...current, ...patch })), []);
  const [portCheck, setPortCheck] = useState<PortCheckResult | null>(null);

  const refresh = useCallback(async () => {
    if (!hasTauriRuntime()) {
      // Browser preview (?view=sidebar): a running app on the home page.
      const preview = mockSnapshot(settings, t);
      const first = preview.profiles[0];
      setSnapshot(first ? { ...preview, activeProfileId: first.id, profiles: [{ ...first, running: true }, ...preview.profiles.slice(1)] } : preview);
      setServerReady(true);
      setPage(current => current ?? { path: '/', signedIn: true, isAdmin: true, userName: 'Preview', theme: lastTheme(), language: appLanguage });
      return;
    }
    try {
      setSnapshot(await invoke<LauncherSnapshot>('detect_tools', { overrides: overrides(settings) }));
    } catch (error) {
      setNotice(String(error));
    }
  }, [settings, t, appLanguage]);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 2000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  // Settings are shared with the launcher window through localStorage.
  const setSettings = useCallback((next: LauncherSettings) => {
    saveSettings(next);
    setSettingsState(next);
  }, []);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'hi-settings') setSettingsState(loadSettings());
      // A language picked in the classic launcher window also switches the
      // app. (Storage events only arrive from the other window.)
      if (event.key === APP_LANGUAGE_KEY && event.newValue && hasTauriRuntime()) {
        invoke('set_app_content_language', { language: event.newValue }).catch(error => setNotice(String(error)));
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!hasTauriRuntime()) return;
    let unlisten: (() => void) | null = null;
    let mounted = true;
    listen<Progress>('update-progress', event => {
      setUpdateProgress(event.payload);
      if (event.payload.error) setUpdateNotice(event.payload.error);
      if (UPDATE_ENDED.includes(event.payload.state)) {
        window.setTimeout(() => {
          setUpdateProgress(null);
          setUpdateResult(null);
        }, 3000);
      }
    }).then(fn => {
      if (mounted) unlisten = fn;
      else fn();
    }).catch(error => setUpdateNotice(String(error)));
    return () => {
      mounted = false;
      if (unlisten) unlisten();
    };
  }, []);

  const profile: ProfileStatus | null = snapshot?.profiles.find(p => p.id === 'homeinventory')
    ?? snapshot?.profiles[0]
    ?? null;
  const active = snapshot?.profiles.find(p => p.id === snapshot.activeProfileId) ?? null;
  const activeId = active?.id;
  const activePort = active?.frontendPort;
  const activeUrl = active?.frontendUrl;
  const singlePort = Boolean(snapshot?.storeBuild) || snapshot?.runMode === 'production';

  useEffect(() => {
    if (active) lastPortsRef.current = { backendPort: active.backendPort, frontendPort: active.frontendPort };
  }, [active?.backendPort, active?.frontendPort]);

  // Wait until the app is actually served, then (re)load the content view.
  useEffect(() => {
    if (!hasTauriRuntime()) return;
    if (!activeId || !activePort || !activeUrl) {
      setServerReady(false);
      return;
    }
    let on = true;
    const poll = async () => {
      try {
        const ready = await invoke<boolean>('is_server_ready', { port: activePort });
        if (!on) return;
        if (!ready) {
          window.setTimeout(poll, 1000);
          return;
        }
        setServerReady(true);
        if (reloadPendingRef.current) {
          reloadPendingRef.current = false;
          invoke('open_app_window', { url: activeUrl, reload: true }).catch(error => setNotice(String(error)));
        }
      } catch {
        if (on) window.setTimeout(poll, 1000);
      }
    };
    setServerReady(false);
    poll();
    return () => { on = false; };
  }, [activeId, activePort, activeUrl]);

  // Mirror the page: which page is open, its language, theme and account.
  useEffect(() => {
    if (!hasTauriRuntime()) return;
    if (!serverReady) {
      setPage(null);
      return;
    }
    let on = true;
    const read = async () => {
      try {
        const state = await invoke<ContentState | null>('app_content_state');
        if (on) setPage(state);
      } catch { /* the window may be closing */ }
    };
    read();
    const timer = window.setInterval(read, 300);
    return () => {
      on = false;
      window.clearInterval(timer);
    };
  }, [serverReady]);

  // The app owns the language; the launcher follows it (and falls back to
  // English for languages it does not ship).
  useEffect(() => {
    if (page?.language && page.language !== appLanguage) setAppLanguage(page.language);
  }, [page?.language]);

  // Uygulama temasını bildirene kadar son bilinen tema geçerli.
  const [knownTheme, setKnownTheme] = useState(lastTheme);
  const theme = page?.theme ?? knownTheme;
  useEffect(() => {
    if (!page?.theme) return;
    setKnownTheme(page.theme);
    rememberTheme(page.theme);
  }, [page?.theme]);
  // Cross-fade with the app when it switches between light and dark.
  useEffect(() => {
    const apply = () => { document.body.dataset.theme = theme; };
    if (document.body.dataset.theme === theme) return;
    const doc = document as Document & { startViewTransition?: (update: () => void) => { ready: Promise<void> } };
    if (!doc.startViewTransition || reducedMotion()) apply();
    // Yenisi başlayınca yarım kalan geçiş reddedilir; tema yine uygulanmıştır.
    else doc.startViewTransition(apply).ready.catch(() => undefined);
  }, [theme]);

  // Port inputs start from the ports in use.
  useEffect(() => {
    if (!profile || portApi) return;
    const ports = lastPortsRef.current ?? { backendPort: profile.backendPort, frontendPort: profile.frontendPort };
    changeForm({ portApi: String(ports.backendPort), portUi: String(ports.frontendPort) });
  }, [profile?.id, profile?.backendPort, profile?.frontendPort]);

  const backendPort = profile ? parsePort(portApi, profile.backendPort) : 0;
  const frontendPort = profile ? (singlePort ? backendPort : parsePort(portUi, profile.frontendPort)) : 0;
  const portInputError = !profile
    ? ''
    : singlePort
      ? (backendPort < 1024 || backendPort > 65535 ? t('status.localPortRange') : '')
      : validatePortInputs(portApi, portUi, profile, t);
  const portsInUse = Boolean(active && active.backendPort === backendPort && active.frontendPort === frontendPort);

  useEffect(() => {
    setPortCheck(null);
    if (!profile || portInputError || portsInUse || !hasTauriRuntime()) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const result = await invoke<PortCheckResult>('check_ports', {
          request: { backendPort, frontendPort, singlePort },
        });
        if (!cancelled) setPortCheck(result);
      } catch (error) {
        if (!cancelled) setNotice(String(error));
      }
    }, 350);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [backendPort, frontendPort, singlePort, portInputError, portsInUse, profile?.id]);

  const portBlocked = Boolean(portInputError) || Boolean(portCheck && !portCheck.ok);
  const portMessage = portInputError
    || (portsInUse ? t('running.port', { port: backendPort }) : localizedPortMessage(portCheck, t, singlePort));

  const applySidebarMode = (mode: SidebarMode) => {
    if (!hasTauriRuntime()) return;
    invoke('set_app_sidebar', { mode, animate: !reducedMotion() }).catch(error => setNotice(String(error)));
  };

  const clearCloseTimer = () => {
    if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = null;
  };

  // The window may still hold the layout of a previous sidebar (for example
  // a reload with the panel open); start from the state shown here.
  useEffect(() => {
    if (hasTauriRuntime()) invoke('set_app_sidebar', { mode: 'expanded', animate: false }).catch(() => undefined);
  }, []);

  const toggleCollapsed = () => {
    const next = !collapsed;
    clearCloseTimer();
    setCollapsed(next);
    setPanel(null);
    setPanelClosing(false);
    applySidebarMode(next ? 'collapsed' : 'expanded');
  };

  const openPanel = (tab: PanelView) => {
    clearCloseTimer();
    setPanelClosing(false);
    setPanel(tab);
    setCollapsed(false);
    applySidebarMode('panel');
  };
  const closePanel = () => {
    if (!panel || panelClosing) return;
    applySidebarMode('expanded');
    if (reducedMotion() || !hasTauriRuntime()) {
      setPanel(null);
      return;
    }
    setPanelClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      setPanel(null);
      setPanelClosing(false);
    }, 260);
  };
  useEffect(() => clearCloseTimer, []);

  useEffect(() => {
    if (!panel) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (panel === 'menu') closePanel();
      else setPanel('menu');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, panelClosing]);

  const runAction = async (label: string, action: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(label);
    setNotice('');
    try {
      await action();
      await refresh();
    } catch (error) {
      setNotice(String(error));
    } finally {
      setBusy(null);
    }
  };

  const writeServerEnv = async (ports: Ports) => {
    const entries = serverFormEntries(form);
    entries.PORT = String(ports.backendPort);
    if (!singlePort) {
      entries.FRONTEND_PORT = String(ports.frontendPort);
      entries.VITE_PORT = String(ports.frontendPort);
    }
    await invoke('write_env', { overrides: overrides(settings), request: { entries } });
  };

  const startApp = async (ports: Ports) => {
    if (!profile) throw new Error(t('status.noProfile'));
    reloadPendingRef.current = true;
    try {
      await invoke('start_profile', {
        request: { profileId: profile.id, ...ports, overrides: overrides(settings) },
      });
    } catch (error) {
      reloadPendingRef.current = false;
      throw error;
    }
  };

  const chosenPorts = (): Ports => ({ backendPort, frontendPort });

  const doStart = () => runAction('start', async () => {
    if (portBlocked) throw new Error(portMessage);
    await startApp(chosenPorts());
  });
  const doStop = () => runAction('stop', () => invoke('stop_profile'));
  const doRestart = () => runAction('restart', async () => {
    const ports = lastPortsRef.current ?? chosenPorts();
    await invoke('stop_profile');
    await startApp(ports);
  });
  const applyServerSetup = () => runAction('apply', async () => {
    if (portInputError) throw new Error(portInputError);
    const ports = chosenPorts();
    await writeServerEnv(ports);
    if (active) await invoke('stop_profile');
    if (!portsInUse) {
      const check = await invoke<PortCheckResult>('check_ports', { request: { ...ports, singlePort } });
      if (!check.ok) throw new Error(localizedPortMessage(check, t, singlePort));
    }
    await startApp(ports);
  });
  const chooseRandomPorts = () => runAction('random-ports', async () => {
    const suggested = await invoke<SuggestedPorts>('suggest_random_ports');
    changeForm({ portApi: String(suggested.backendPort), portUi: String(suggested.frontendPort) });
  });
  const useSuggestedPorts = () => {
    if (!portCheck) return;
    changeForm({ portApi: String(portCheck.suggestedBackendPort), portUi: String(portCheck.suggestedFrontendPort) });
  };

  const goHistory = (direction: 'back' | 'forward') => {
    if (hasTauriRuntime()) invoke('app_content_history', { direction }).catch(error => setNotice(String(error)));
  };
  const reloadPage = () => {
    if (hasTauriRuntime()) invoke('reload_app_content').catch(error => setNotice(String(error)));
  };
  const openInBrowser = () => {
    if (!activeUrl) return;
    invoke('open_app', { url: activeUrl }).catch(error => setNotice(String(error)));
  };
  const openPage = (route: string) => {
    if (hasTauriRuntime()) invoke('navigate_app_content', { route }).catch(error => setNotice(String(error)));
    setPage(current => current ? { ...current, path: route } : current);
  };
  const openAccount = () => {
    if (hasTauriRuntime()) invoke('toggle_app_account_menu').catch(error => setNotice(String(error)));
  };
  const backToClassic = () => {
    invoke('close_app_window', { classic: true }).catch(error => setNotice(String(error)));
  };

  const checkForUpdates = async () => {
    setCheckingUpdates(true);
    setUpdateNotice('');
    setUpdateResult(null);
    try {
      if (!hasTauriRuntime()) return;
      const result = await invoke<UpdateCheckResult>('check_updates', { overrides: overrides(settings) });
      setUpdateResult(result);
      if (!result.appUpdateAvailable && !result.launcherUpdateAvailable) setUpdateNotice(t('update.upToDateNotice'));
    } catch (error) {
      setUpdateNotice(String(error));
    } finally {
      setCheckingUpdates(false);
    }
  };

  const triggerUpdate = async () => {
    if (!updateResult?.appUpdateAvailable && !updateResult?.launcherUpdateAvailable) {
      setUpdateNotice(t(updateResult ? 'update.noInstallAvailable' : 'update.checkFirst'));
      return;
    }
    setUpdateNotice('');
    setUpdateProgress({ state: 'Starting', message: t('update.initializing'), progress: 0.01 });
    try {
      await invoke('update_all', { overrides: overrides(settings) });
    } catch (error) {
      setUpdateNotice(String(error));
      setUpdateProgress(null);
    }
  };

  const backup = async (target: ProfileStatus) => {
    const result = await invoke<BackupResult>('backup_now', { request: { profileId: target.id } });
    await refresh();
    return result;
  };

  const enableHttps = () => runAction('https', async () => {
    if (!active) throw new Error(t('https.startFirst'));
    const status = await invoke<HttpsStatus>('enable_https', {
      request: { profileId: active.id, overrides: overrides(settings), httpsPort: 5443 },
    });
    setSettings({ ...settings, mobileHttps: true });
    say(t('https.readyNotice', { url: status.httpsUrl }));
  });
  const disableHttps = () => runAction('https', async () => {
    await invoke<CommandResult>('disable_https');
    setSettings({ ...settings, mobileHttps: false });
    say(t('https.disabledNotice'));
  });
  const rotateHttps = () => {
    if (!active || !window.confirm(t('https.rotateConfirm'))) return;
    runAction('https', async () => {
      if (snapshot?.httpsStatus) await invoke<CommandResult>('disable_https');
      const result = await invoke<CommandResult>('rotate_https_ca', { request: { profileId: active.id } });
      setSettings({ ...settings, mobileHttps: false });
      say(result.message);
    });
  };

  const status = active
    ? serverReady ? 'running' : 'starting'
    : busy === 'start' || busy === 'restart' || busy === 'apply' ? 'starting' : 'stopped';
  const statusLabel = status === 'running'
    ? t('running.status')
    : status === 'starting' ? t('appMode.statusStarting') : t('appMode.statusStopped');
  const portLabel = active
    ? singlePort
      ? t('running.port', { port: active.backendPort })
      : t('running.ports', { backend: active.backendPort, frontend: active.frontendPort })
    : '';

  const labels = appLabelsFor(page?.language || appLanguage);
  const shellSupported = !hasTauriRuntime() || supportsLauncherShell(snapshot?.appVersion);
  // Older app builds do not publish their state: judge sign-in by the page.
  const signedIn = page
    ? page.published === false
      ? !SIGNED_OUT_PATHS.some(path => page.path === path || page.path.startsWith(`${path}/`))
      : page.signedIn
    : false;
  const showPages = serverReady && signedIn && shellSupported;
  const pages = page?.isAdmin
    ? [...APP_PAGES, { route: '/admin', label: 'admin' as const, icon: Shield }]
    : APP_PAGES;
  const activeRoute = page ? pages.find(item => pageIsActive(page.path, item.route, item.also))?.route : undefined;
  const lanUrl = active
    ? snapshot?.lanStatus?.frontendUrl || (snapshot?.localIp ? `http://${snapshot.localIp}:${active.frontendPort}` : active.frontendUrl)
    : '';
  // One language for the app and the sidebar: the picker switches the app,
  // and the sidebar follows the language the app reports back.
  const changeLanguage = (language: string) => {
    setAppLanguage(language);
    setPage(current => current ? { ...current, language } : current);
    if (hasTauriRuntime()) invoke('set_app_content_language', { language }).catch(error => setNotice(String(error)));
  };

  // Etkin sayfanın arkasındaki yüzey bir öğeden ötekine kayar.
  const navRef = useRef<HTMLElement>(null);
  const [pillTop, setPillTop] = useState<number | null>(null);
  useLayoutEffect(() => {
    setPillTop(navRef.current?.querySelector<HTMLElement>('.is-active')?.offsetTop ?? null);
  }, [activeRoute, showPages, pages.length]);

  const panelOpen = Boolean(panel) && !panelClosing;
  const brandLogo = theme === 'light' ? [logoFullLight, logoSymbolLight] : [logoFull, logoSymbol];
  const startButton = (
    <button type="button" className="btn-primary is-wide" onClick={doStart} disabled={Boolean(busy) || !profile || portBlocked} title={portBlocked ? portMessage : t('appMode.start')} aria-label={t('appMode.start')}>
      <BusyIcon busy={status === 'starting'} icon={Play} />
      <span>{t('appMode.start')}</span>
    </button>
  );

  return (
    <div className={`shell ${collapsed ? 'is-collapsed' : ''} ${panel ? 'has-panel' : ''} ${panelClosing ? 'is-closing' : ''}`}>
      <aside className="rail" aria-label={t('appMode.sidebarLabel')}>
        <div className="rail-top" data-tauri-drag-region>
          {serverReady && (
            <div className="rail-history">
              <button type="button" className="icon-btn is-small" onClick={() => goHistory('back')} title={`${t('shell.back')} (⌘[)`} aria-label={t('shell.back')}><ArrowLeft /></button>
              <button type="button" className="icon-btn is-small" onClick={() => goHistory('forward')} title={`${t('shell.forward')} (⌘])`} aria-label={t('shell.forward')}><ArrowRight /></button>
              <button type="button" className="icon-btn is-small" onClick={reloadPage} title={t('shell.refresh')} aria-label={t('shell.refresh')}><RefreshCw /></button>
            </div>
          )}
        </div>
        <header className="rail-brand" data-tauri-drag-region>
          <img src={brandLogo[0]} alt="HomeInventory" className="rail-logo" />
          <img src={brandLogo[1]} alt="" className="rail-symbol" />
          <button
            type="button"
            className="icon-btn is-small rail-fold"
            onClick={toggleCollapsed}
            title={collapsed ? t('appMode.expand') : t('appMode.collapse')}
            aria-label={collapsed ? t('appMode.expand') : t('appMode.collapse')}
            aria-expanded={!collapsed}
          >
            <PanelLeft className="flip" />
          </button>
        </header>

        <nav className="rail-nav" aria-label="HomeInventory" ref={navRef}>
          {showPages && pillTop !== null && <span className="rail-pill" style={{ transform: `translateY(${pillTop}px)` }} />}
          {showPages && pages.map(item => (
            <Fragment key={item.route}>
              {'divider' in item && item.divider && <hr />}
              <button
                type="button"
                className={`rail-link ${activeRoute === item.route ? 'is-active' : ''}`}
                onClick={() => openPage(item.route)}
                title={collapsed ? labels[item.label] : undefined}
                aria-current={activeRoute === item.route ? 'page' : undefined}
              >
                <item.icon aria-hidden="true" />
                <span>{labels[item.label]}</span>
              </button>
            </Fragment>
          ))}
          {serverReady && !shellSupported && (
            <p className="rail-note">{t('shell.oldApp', { version: snapshot?.appVersion ?? '' })}</p>
          )}
        </nav>

        {/* Pinned to the bottom; the pages above scroll on short windows. */}
        <section className="rail-end" aria-label={t('shell.launcher')}>
          {notice && (collapsed ? (
            <button type="button" className="rail-link is-danger" onClick={toggleCollapsed} title={notice} aria-label={notice}><AlertCircle /></button>
          ) : (
            <div className="notice is-danger" role="alert">
              <p>{notice}</p>
              <button type="button" className="icon-btn is-small" onClick={() => setNotice('')} aria-label={t('common.close')}><X /></button>
            </div>
          ))}
          {!active && snapshot && startButton}
          <button
            type="button"
            className={`rail-server is-${status} ${panelOpen ? 'is-open' : ''}`}
            onClick={() => (panelOpen ? closePanel() : openPanel('menu'))}
            title={`${t('shell.launcher')} · ${statusLabel}${portLabel ? ` · ${portLabel}` : ''}`}
            aria-expanded={panelOpen}
          >
            <span className="dot" aria-hidden="true" />
            <span className="row-copy">
              <span className="row-label">{statusLabel}</span>
              {portLabel && <span className="row-detail">{portLabel}</span>}
            </span>
            <ChevronRight className="row-chevron" aria-hidden="true" />
          </button>
          {showPages && (
            <button type="button" className="rail-account" onClick={openAccount} title={labels.account}>
              <span className="avatar" aria-hidden="true">
                {page?.userName ? page.userName.trim().charAt(0).toUpperCase() : <UserRound />}
              </span>
              <span className="row-label">{page?.userName || labels.account}</span>
              <ChevronDown className="row-chevron" aria-hidden="true" />
            </button>
          )}
        </section>
      </aside>

      {panel && snapshot && (
        <section className="drawer" aria-label={t(PANEL_TITLES[panel])}>
          <header className="panel-head" data-tauri-drag-region>
            {panel !== 'menu' && (
              <button type="button" className="round glass" onClick={() => setPanel('menu')} aria-label={t('shell.back')} title={t('shell.back')}><ArrowLeft className="flip" /></button>
            )}
            <h2>{t(PANEL_TITLES[panel])}</h2>
            <button type="button" className="icon-btn" onClick={closePanel} aria-label={t('common.close')} title={t('common.close')}><X /></button>
          </header>
          <div className="panel-body">
            <PanelPages
              view={panel}
              setView={setPanel}
              snapshot={snapshot}
              settings={settings}
              setSettings={setSettings}
              busy={busy}
              say={say}
              portLabel={portLabel}
              onBackup={backup}
              language={page?.language || appLanguage}
              onLanguage={changeLanguage}
              overview={(
                <section className={`overview is-${status}`}>
                  <p className="overview-status"><span className="dot" aria-hidden="true" /><strong>{statusLabel}</strong><span>{portLabel}</span></p>
                  {active ? (
                    <div className="overview-actions">
                      <button type="button" onClick={openInBrowser}><ExternalLink />{t('running.openBrowser')}</button>
                      <button type="button" onClick={reloadPage} disabled={!serverReady}><RefreshCw />{t('shell.refresh')}</button>
                      <button type="button" onClick={doRestart} disabled={Boolean(busy)}><BusyIcon busy={busy === 'restart'} icon={RotateCcw} />{t('appMode.restart')}</button>
                      <button type="button" className="is-danger" onClick={doStop} disabled={Boolean(busy)}><BusyIcon busy={busy === 'stop'} icon={Power} />{t('appMode.stop')}</button>
                    </div>
                  ) : (
                    <>
                      {startButton}
                      {portBlocked && <button type="button" className="text-link" onClick={() => setPanel('server')}>{portMessage}</button>}
                    </>
                  )}
                </section>
              )}
              menuEnd={(
                <button type="button" className="btn-ghost" onClick={backToClassic}><SquareArrowOutUpLeft className="flip" />{t('appMode.backToClassic')}</button>
              )}
              network={{ lanUrl, onEnable: enableHttps, onDisable: disableHttps, onRotate: rotateHttps }}
              server={{
                form,
                onChange: changeForm,
                portCheck,
                portMessage,
                portBlocked,
                singlePort,
                randomPortBusy: busy === 'random-ports',
                onChooseRandomPorts: chooseRandomPorts,
                onUseSuggestedPorts: useSuggestedPorts,
                apply: {
                  label: active ? t('shell.applyRestart') : t('shell.applyStart'),
                  restart: Boolean(active),
                  busy: busy === 'apply',
                  disabled: Boolean(busy) || Boolean(portInputError),
                  onApply: applyServerSetup,
                },
              }}
              updates={{
                result: updateResult,
                checking: checkingUpdates,
                progress: updateProgress,
                notice: updateNotice,
                busy: Boolean(updateProgress),
                onCheck: checkForUpdates,
                onInstall: triggerUpdate,
              }}
            />
          </div>
          {toast && <Toast text={toast} onClose={closeToast} />}
        </section>
      )}
    </div>
  );
}
