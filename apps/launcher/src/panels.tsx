import { invoke } from '@tauri-apps/api/core';
import {
  AlertCircle, Archive, Download, ExternalLink, FolderArchive, FolderOpen, Info, Play, Power, RefreshCw,
  RotateCcw, Server, ShieldCheck, Shuffle, SlidersHorizontal, Smartphone, Terminal,
} from 'lucide-react';
import { useId, useRef, useState, type ReactNode } from 'react';
import logoSymbolLightSvg from './logo-symbol-light.svg?raw';
import { LogConsole } from './LogConsole';
import { QrCode } from './QrCode';
import { LANGUAGE_OPTIONS, useLauncherI18n, type TranslationKey } from './i18n';
import {
  hasTauriRuntime, isCmd, localizedLanMessage, localizedUpdateState, sanitizePortInput,
  type BackupResult, type CommandResult, type LauncherSettings, type LauncherSnapshot, type PanelView,
  type PathKind, type PortCheckResult, type ProfileStatus, type Progress, type UpdateCheckResult,
} from './launcher';
import { BusyIcon, CopyButton, MenuRow, Switch } from './ui';

export type Say = (message: string, tone?: 'info' | 'error') => void;

export const PANEL_TITLES: Record<PanelView, TranslationKey> = {
  menu: 'shell.launcher',
  logs: 'dev.logs',
  network: 'shell.network',
  server: 'shell.server',
  backups: 'dev.backups',
  settings: 'shell.launcherSettings',
  updates: 'dev.updates',
};

/** Sunucu yeniden başlarken yazılacak ayarlar; pencere açık kaldıkça formda durur. */
export type ServerForm = {
  resendKey: string;
  emailFrom: string;
  supportEmail: string;
  bootstrapAdminEmail: string;
  portApi: string;
  portUi: string;
};

export const emptyServerForm: ServerForm = {
  resendKey: '', emailFrom: '', supportEmail: '', bootstrapAdminEmail: '', portApi: '', portUi: '',
};

/** Yalnız doldurulan alanlar .env dosyasına gider. */
export function serverFormEntries(form: ServerForm) {
  const entries: Record<string, string> = {};
  if (form.resendKey.trim()) entries.RESEND_API_KEY = form.resendKey.trim();
  if (form.emailFrom.trim()) entries.EMAIL_FROM = form.emailFrom.trim();
  if (form.supportEmail.trim()) entries.SUPPORT_EMAIL = form.supportEmail.trim();
  if (form.bootstrapAdminEmail.trim()) entries.BOOTSTRAP_ADMIN_EMAIL = form.bootstrapAdminEmail.trim().toLowerCase();
  return entries;
}

export type PanelProps = {
  view: PanelView;
  setView: (view: PanelView) => void;
  snapshot: LauncherSnapshot;
  settings: LauncherSettings;
  setSettings: (settings: LauncherSettings) => void;
  busy: string | null;
  say: Say;
  /** Menünün üstünde, satırlardan önce. */
  overview?: ReactNode;
  /** Menünün altında, satırlardan sonra. */
  menuEnd?: ReactNode;
  portLabel: string;
  onBackup: (profile: ProfileStatus) => Promise<BackupResult>;
  onLanguage: (language: string) => void;
  language: string;
  network: { lanUrl: string; onEnable: () => void; onDisable: () => void; onRotate: () => void };
  /** Verilmezse sunucu ayarları sayfası listelenmez. */
  server?: ServerPanelProps;
  updates: UpdatesProps;
};

/** Menü ve alt sayfalar. İki pencere de aynı sayfaları gösterir. */
export function PanelPages(props: PanelProps) {
  const { view, setView, snapshot, settings, setSettings, busy, say, overview, menuEnd, portLabel, network, server, updates } = props;
  const { t } = useLauncherI18n();
  const previous = useRef(view);
  const direction = useRef('');
  if (previous.current !== view) {
    direction.current = view === 'menu' ? 'is-back' : 'is-forward';
    previous.current = view;
  }
  const newVersion = updates.result?.appUpdateAvailable
    ? updates.result.latestAppVersion
    : updates.result?.launcherUpdateAvailable ? updates.result.latestLauncherVersion : '';

  return (
    <div key={view} className={`panel-page panel-${view} ${direction.current}`}>
      {view === 'menu' && (
        <>
          {overview}
          <div className="rows">
            <MenuRow icon={Terminal} label={t(PANEL_TITLES.logs)} onClick={() => setView('logs')} />
            <MenuRow icon={Smartphone} label={t(PANEL_TITLES.network)} onClick={() => setView('network')} />
            {server && <MenuRow icon={Server} label={t(PANEL_TITLES.server)} value={portLabel} onClick={() => setView('server')} />}
            <MenuRow icon={Archive} label={t(PANEL_TITLES.backups)} onClick={() => setView('backups')} />
            <MenuRow icon={SlidersHorizontal} label={t(PANEL_TITLES.settings)} onClick={() => setView('settings')} />
            {!snapshot.storeBuild && (
              <MenuRow
                icon={Download}
                label={t(PANEL_TITLES.updates)}
                value={newVersion ? <span className="tag is-warning">{newVersion}</span> : undefined}
                onClick={() => setView('updates')}
              />
            )}
          </div>
          {menuEnd}
          <p className="versions">{t('shell.versions', { app: snapshot.appVersion, launcher: snapshot.launcherVersion })}</p>
        </>
      )}
      {view === 'logs' && <LogConsole logs={snapshot.logs} />}
      {view === 'network' && <NetworkPanel snapshot={snapshot} busy={busy === 'https'} {...network} />}
      {view === 'server' && server && <ServerPanel {...server} />}
      {view === 'backups' && <BackupsPanel profiles={snapshot.profiles} busy={busy} say={say} onBackup={props.onBackup} />}
      {view === 'settings' && (
        <SettingsPanel
          snapshot={snapshot} settings={settings} setSettings={setSettings} say={say}
          language={props.language} onLanguage={props.onLanguage}
        />
      )}
      {view === 'updates' && !snapshot.storeBuild && <UpdatesPanel snapshot={snapshot} {...updates} />}
    </div>
  );
}

/* ── Sunucu ayarları ── */
export type ServerPanelProps = {
  form: ServerForm;
  onChange: (patch: Partial<ServerForm>) => void;
  portCheck: PortCheckResult | null;
  portMessage: string;
  portBlocked: boolean;
  /** Uygulama ve API tek portta (mağaza ve hazır derlenmiş kurulum). */
  singlePort: boolean;
  randomPortBusy: boolean;
  onChooseRandomPorts: () => void;
  onUseSuggestedPorts: () => void;
  /** Formu kaydedip sunucuyu başlatan düğme. */
  apply?: { label: string; onApply: () => void; disabled: boolean; busy: boolean; restart: boolean };
};

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

function ServerPanel({
  form, onChange, portCheck, portMessage, portBlocked, singlePort, randomPortBusy,
  onChooseRandomPorts, onUseSuggestedPorts, apply,
}: ServerPanelProps) {
  const { t } = useLauncherI18n();
  const port = (key: 'portApi' | 'portUi', label: string, placeholder: string, ok?: boolean) => (
    <Field label={label}>
      <input
        className="input-field" inputMode="numeric" value={form[key]} placeholder={placeholder}
        aria-invalid={portBlocked && !ok}
        onChange={event => onChange({ [key]: sanitizePortInput(event.target.value) })}
      />
    </Field>
  );

  return (
    <div className="form">
      <section className="form-section">
        {!singlePort && <h3>{t('advanced.networkPorts')}</h3>}
        <div className="form-ports">
          {port('portApi', singlePort ? t('advanced.localPort') : t('advanced.apiPort'), '3001', portCheck?.backendOk)}
          {!singlePort && port('portUi', t('advanced.uiPort'), '5173', portCheck?.frontendOk)}
          <button
            type="button" className="icon-btn" onClick={onChooseRandomPorts} disabled={randomPortBusy}
            title={singlePort ? t('advanced.randomPort') : t('advanced.randomPorts')}
            aria-label={singlePort ? t('advanced.randomPort') : t('advanced.randomPorts')}
          >
            <BusyIcon busy={randomPortBusy} icon={Shuffle} />
          </button>
        </div>
        {(portBlocked || form.portApi || form.portUi) && <p className={portBlocked ? 'field-error' : 'field-hint'} role="status">{portMessage}</p>}
        {portBlocked && portCheck && (
          <button type="button" className="btn-secondary btn-sm" onClick={onUseSuggestedPorts}>
            {singlePort
              ? t('advanced.usePort', { port: portCheck.suggestedBackendPort })
              : t('advanced.usePorts', { backend: portCheck.suggestedBackendPort, frontend: portCheck.suggestedFrontendPort })}
          </button>
        )}
        <p className="field-hint">{singlePort ? t('advanced.storePortHelp') : t('advanced.desktopPortHelp')}</p>
      </section>

      <section className="form-section">
        <h3>{t('advanced.emailDelivery')}</h3>
        <Field label={t('advanced.resendKey')} hint={t('advanced.resendHelp')}>
          <input className="input-field" type="password" autoComplete="off" value={form.resendKey} placeholder="re_xxxxxxxxxxxxxxxx" onChange={event => onChange({ resendKey: event.target.value })} />
        </Field>
        <Field label={t('advanced.sender')} hint={t('advanced.senderHelp')}>
          <input className="input-field" value={form.emailFrom} placeholder="HomeInventory <hello@your-domain.com>" onChange={event => onChange({ emailFrom: event.target.value })} />
        </Field>
        <Field label={t('advanced.supportEmail')} hint={t('advanced.supportHelp')}>
          <input className="input-field" type="email" value={form.supportEmail} placeholder="support@example.com" onChange={event => onChange({ supportEmail: event.target.value })} />
        </Field>
        <p className="field-hint">{t('advanced.emailHelp')}</p>
      </section>

      <section className="form-section">
        <h3>{t('advanced.instanceAdmin')}</h3>
        <Field label={t('advanced.bootstrapAdmin')} hint={t('advanced.bootstrapHelp')}>
          <input className="input-field" type="email" value={form.bootstrapAdminEmail} placeholder="admin@example.com" onChange={event => onChange({ bootstrapAdminEmail: event.target.value })} />
        </Field>
        <p className="field-hint">{t('advanced.envHelp')}</p>
      </section>

      {apply && (
        <button type="button" className="btn-primary is-wide" onClick={apply.onApply} disabled={apply.disabled}>
          <BusyIcon busy={apply.busy} icon={apply.restart ? RotateCcw : Play} />
          {apply.label}
        </button>
      )}
    </div>
  );
}

/* ── Ağ adresi ve telefonda kamera ── */
export function LanAddress({ snapshot, lanUrl, children }: { snapshot: LauncherSnapshot; lanUrl: string; children?: ReactNode }) {
  const { t } = useLauncherI18n();
  const lan = snapshot.lanStatus;
  return (
    <div className="address">
      <QrCode url={lanUrl} logoSvg={logoSymbolLightSvg} />
      <div className="address-copy">
        <strong>{t('shell.address')}</strong>
        <code>{lanUrl}</code>
        <span className={`state ${lan ? (lan.ok ? 'is-ok' : 'is-warning') : ''}`}>
          {lan?.ok ? t('shell.lanOk') : lan ? localizedLanMessage(lan, t) : t('running.lanPending')}
        </span>
        <div className="address-actions"><CopyButton value={lanUrl} />{children}</div>
      </div>
    </div>
  );
}

function NetworkPanel({ snapshot, lanUrl, busy, onEnable, onDisable, onRotate }: {
  snapshot: LauncherSnapshot;
  /** Sunucu kapalıysa boş. */
  lanUrl: string;
  busy: boolean;
  onEnable: () => void;
  onDisable: () => void;
  onRotate: () => void;
}) {
  const { t } = useLauncherI18n();
  const [platform, setPlatform] = useState<'ios' | 'android'>('ios');
  const [brand, setBrand] = useState<'samsung' | 'pixel' | 'other'>('samsung');
  const https = snapshot.httpsStatus;
  const guides = {
    samsung: { label: t('android.samsung'), path: t('android.samsungPath') },
    pixel: { label: t('android.pixel'), path: t('android.pixelPath') },
    other: { label: t('android.other'), path: t('android.otherPath') },
  };
  const tips = (
    <ul className="tips">
      <li>{t('advanced.sameWifiPrefix')} {t('advanced.sameWifi')}.</li>
      <li>{t('advanced.firewall')}</li>
      {!snapshot.localIp && <li>{t('advanced.findIp')}</li>}
    </ul>
  );

  if (!lanUrl) {
    return <div className="form"><p>{t('shell.startFirst')}</p>{tips}</div>;
  }

  return (
    <div className="form">
      <LanAddress snapshot={snapshot} lanUrl={lanUrl} />
      {tips}

      <section className="form-section" aria-label={https ? t('https.setupLabel') : t('https.optionalLabel')}>
        <h3>{t('https.title')}</h3>
        {!https ? (
          <>
            <p className="soft">{t('https.oneTimeSetup')} {t('https.normalRemains')}</p>
            <button type="button" className="btn-secondary" onClick={onEnable} disabled={busy}>
              <BusyIcon busy={busy} icon={ShieldCheck} />
              {t('https.enable')}
            </button>
          </>
        ) : (
          <>
            <h4>{t('https.installTitle')}</h4>
            <div className="segmented" role="tablist" aria-label={t('https.choosePlatform')}>
              <button type="button" role="tab" aria-selected={platform === 'ios'} onClick={() => setPlatform('ios')}>{t('https.ios')}</button>
              <button type="button" role="tab" aria-selected={platform === 'android'} onClick={() => setPlatform('android')}>{t('https.android')}</button>
            </div>
            <div className="address">
              <QrCode url={platform === 'ios' ? https.iosEnrollmentUrl : https.androidEnrollmentUrl} logoSvg={logoSymbolLightSvg} />
              <div className="address-copy">
                {platform === 'ios' ? <p>{t('https.iosHelp')}</p> : (
                  <>
                    <p>{t('https.scanDownload')} {t('https.finishInstall')} <strong>{t('https.openSecureApp')}</strong>.</p>
                    <p className="field-hint">{t('https.downloadPrefix')} <strong>HomeInventory-Local-CA.crt</strong>, {t('https.downloadSuffix')}</p>
                  </>
                )}
              </div>
            </div>
            {platform === 'android' && (
              <Field label={t('https.phoneBrand')} hint={t('https.menuVariation')}>
                <select className="input-field" value={brand} onChange={event => setBrand(event.target.value as typeof brand)}>
                  {Object.entries(guides).map(([value, guide]) => <option key={value} value={value}>{guide.label}</option>)}
                </select>
                <span>{guides[brand].path}</span>
              </Field>
            )}

            <h4>{t('https.openSecureApp')}</h4>
            <div className="address">
              <QrCode url={https.httpsUrl} logoSvg={logoSymbolLightSvg} />
              <div className="address-copy">
                <code>{https.httpsUrl}</code>
                <p>{t('https.secureHelp')}</p>
                <div className="address-actions"><CopyButton value={https.httpsUrl} /></div>
              </div>
            </div>

            <p className="field-hint">{t('https.linksExpire')}</p>
            <div className="actions">
              <button type="button" className="btn-secondary" onClick={onEnable} disabled={busy}><BusyIcon busy={busy} icon={RefreshCw} />{t('https.refreshLinks')}</button>
              <button type="button" className="btn-ghost is-danger" onClick={onDisable} disabled={busy}><Power />{t('https.disable')}</button>
            </div>
            <details className="more">
              <summary>{https.caName}</summary>
              <code>{https.caFingerprint}</code>
              <p className="field-hint">{t('https.removal')}</p>
              <button type="button" className="btn-ghost is-danger" onClick={onRotate} disabled={busy}><RotateCcw />{t('https.rotate')}</button>
            </details>
          </>
        )}
      </section>
    </div>
  );
}

/* ── Yedekler ── */
async function revealPath(path: string, label: string, say: Say, t: ReturnType<typeof useLauncherI18n>['t']) {
  if (!path.trim()) {
    say(t('status.pathEmpty', { label }), 'error');
    return;
  }
  if (!hasTauriRuntime()) {
    say(t('status.folderRevealDesktop'));
    return;
  }
  try {
    const result = await invoke<CommandResult>('reveal_path', { path });
    if (!isCmd(result)) say(t('status.pathOpened', { label }));
  } catch (error) {
    say(error instanceof Error ? error.message : String(error), 'error');
  }
}

function BackupsPanel({ profiles, busy, say, onBackup }: {
  profiles: ProfileStatus[];
  busy: string | null;
  say: Say;
  onBackup: (profile: ProfileStatus) => Promise<BackupResult>;
}) {
  const { t } = useLauncherI18n();
  const [results, setResults] = useState<Record<string, BackupResult>>({});
  const [running, setRunning] = useState('');

  const backup = async (profile: ProfileStatus) => {
    setRunning(profile.id);
    try {
      const result = await onBackup(profile);
      setResults(current => ({ ...current, [profile.id]: result }));
    } catch (error) {
      say(error instanceof Error ? error.message : String(error), 'error');
    } finally {
      setRunning('');
    }
  };

  return (
    <div className="form">
      <p className="soft">{t('dev.backupDescription')}</p>
      {profiles.map(profile => (
        <section className="form-section" key={profile.id}>
          {profiles.length > 1 && <h3>{profile.name}</h3>}
          <code className="path">{profile.dbPath}</code>
          <button type="button" className="btn-primary is-wide" onClick={() => backup(profile)} disabled={Boolean(running) || busy === 'backup' || !profile.available}>
            <BusyIcon busy={running === profile.id} icon={FolderArchive} />
            {running === profile.id ? t('dev.backingUp') : t('dev.backupNow')}
          </button>
          {results[profile.id] && (
            <div className="notice is-success" role="status">
              <div>
                <p>{t('update.stateCompleted')}</p>
                <code className="path">{results[profile.id].path}</code>
                <div className="actions">
                  <button type="button" className="btn-secondary btn-sm" onClick={() => revealPath(results[profile.id].path, t('dev.backups'), say, t)}>
                    <FolderOpen />{t('dev.openBackup')}
                  </button>
                </div>
              </div>
            </div>
          )}
        </section>
      ))}
    </div>
  );
}

/* ── Launcher ayarları ── */
export function LanguageSelect({ className, value, onChange, label }: {
  className: string; value: string; onChange: (language: string) => void; label: string;
}) {
  return (
    <select className={className} value={value} aria-label={label} onChange={event => onChange(event.target.value)}>
      {LANGUAGE_OPTIONS.map(option => <option key={option.code} value={option.code}>{option.label}</option>)}
    </select>
  );
}

function SettingsPanel({ snapshot, settings, setSettings, say, language, onLanguage }: {
  snapshot: LauncherSnapshot;
  settings: LauncherSettings;
  setSettings: (settings: LauncherSettings) => void;
  say: Say;
  language: string;
  onLanguage: (language: string) => void;
}) {
  const { t } = useLauncherI18n();
  const helpId = useId();
  const node = snapshot.tools.find(tool => tool.name === 'Node.js');
  const npm = snapshot.tools.find(tool => tool.name === 'npm');

  const choose = async (kind: PathKind) => {
    if (!hasTauriRuntime()) {
      say(t('status.pathPickerDesktop'));
      return;
    }
    try {
      const selected = await invoke<string | null>('choose_path', { request: { kind } });
      if (!selected) return;
      if (kind === 'project') setSettings({ ...settings, projectPath: selected });
      if (kind === 'node') setSettings({ ...settings, nodePath: selected });
      if (kind === 'npm') setSettings({ ...settings, npmPath: selected });
      say(t('status.pathUpdated'));
    } catch (error) {
      say(error instanceof Error ? error.message : String(error), 'error');
    }
  };
  const reveal = (path: string, label: string) => revealPath(path, label, say, t);

  return (
    <div className="form">
      <div className="rows">
        <div className="row">
          <span className="row-copy"><span className="row-label">{t('language.launcherLanguage')}</span></span>
          <LanguageSelect className="input-field is-compact" value={language} onChange={onLanguage} label={t('language.launcherLanguage')} />
        </div>
        <div className="row">
          <span className="row-copy">
            <span className="row-label">{t('appMode.title')}</span>
            <span className="row-detail" id={helpId}>{t('appMode.toggleHelp')}</span>
          </span>
          <Switch checked={settings.appMode} onChange={appMode => setSettings({ ...settings, appMode })} label={t('appMode.title')} describedBy={helpId} />
        </div>
      </div>

      {!snapshot.storeBuild && (
        <>
          <PathField
            label={t('dev.installFolder')} hint={t('dev.installFolderHelp')}
            value={settings.projectPath} placeholder={snapshot.projectRoot}
            onChange={projectPath => setSettings({ ...settings, projectPath })}
            onChoose={() => choose('project')}
            onOpen={() => reveal(settings.projectPath || snapshot.projectRoot, t('dev.installFolder'))}
          />
          <PathField
            label={t('dev.nodePath')} hint={node?.path ? t('common.detected', { path: node.path }) : t('dev.nodePathHelp')}
            value={settings.nodePath} placeholder={node?.path || t('dev.autoDetected')}
            onChange={nodePath => setSettings({ ...settings, nodePath })}
            onChoose={() => choose('node')}
            onOpen={() => reveal(settings.nodePath || node?.path || '', 'Node')}
          />
          <PathField
            label={t('dev.npmPath')} hint={npm?.path ? t('common.detected', { path: npm.path }) : t('dev.npmPathHelp')}
            value={settings.npmPath} placeholder={npm?.path || t('dev.autoDetected')}
            onChange={npmPath => setSettings({ ...settings, npmPath })}
            onChoose={() => choose('npm')}
            onOpen={() => reveal(settings.npmPath || npm?.path || '', 'npm')}
          />
          <div className="actions">
            <button type="button" className="btn-secondary btn-sm" onClick={() => reveal(snapshot.projectRoot, t('dev.installFolder'))}><FolderOpen />{t('dev.openFolder')}</button>
            <button type="button" className="btn-secondary btn-sm" onClick={() => reveal(snapshot.appDataDir, 'Launcher')}><FolderOpen />{t('dev.openData')}</button>
            <button
              type="button" className="btn-secondary btn-sm"
              onClick={() => {
                setSettings({ ...settings, nodePath: '', npmPath: '' });
                say(t('status.nodeOverridesCleared'));
              }}
            >
              <RotateCcw />{t('dev.resetDetection')}
            </button>
          </div>
          <code className="path">{snapshot.appDataDir}</code>
        </>
      )}
    </div>
  );
}

function PathField({ label, value, placeholder, hint, onChange, onChoose, onOpen }: {
  label: string;
  value: string;
  placeholder: string;
  hint: string;
  onChange: (value: string) => void;
  onChoose: () => void;
  onOpen: () => void;
}) {
  const { t } = useLauncherI18n();
  const id = useId();
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>{label}</label>
      <div className="path-control">
        <input id={id} className="input-field" value={value} placeholder={placeholder} onChange={event => onChange(event.target.value)} />
        <button type="button" className="icon-btn" onClick={onChoose} title={t('dev.choosePath')} aria-label={t('dev.choosePath')}><FolderOpen /></button>
        <button type="button" className="icon-btn" onClick={onOpen} title={t('dev.openLocation')} aria-label={t('dev.openLocation')}><ExternalLink /></button>
        <button type="button" className="icon-btn" onClick={() => onChange('')} disabled={!value} title={t('dev.useDetectedPath')} aria-label={t('dev.useDetectedPath')}><RotateCcw /></button>
      </div>
      <span className="field-hint">{hint}</span>
    </div>
  );
}

/* ── Güncellemeler ── */
export type UpdatesProps = {
  result: UpdateCheckResult | null;
  checking: boolean;
  progress: Progress | null;
  /** Son denetimin ya da kurulumun söylediği. */
  notice: string;
  busy: boolean;
  onCheck: () => Promise<void>;
  onInstall: () => Promise<void>;
};

export function ProgressBar({ value }: { value: number }) {
  const percent = Math.round(Math.min(1, Math.max(0, value)) * 100);
  return (
    <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <span style={{ width: `${percent}%` }} />
    </div>
  );
}

function UpdatesPanel({ snapshot, result, checking, progress, notice, busy, onCheck, onInstall }: UpdatesProps & { snapshot: LauncherSnapshot }) {
  const { t } = useLauncherI18n();
  const available = Boolean(result?.appUpdateAvailable || result?.launcherUpdateAvailable);
  const nodeBlocked = Boolean(result?.requiredActions.includes('nodeMajorUpgrade'));
  const version = (current: string, latest: string | undefined, isNew: boolean | undefined) => (
    <>{current}{isNew && latest && <> → <strong>{latest}</strong></>}</>
  );

  return (
    <div className="form">
      <div className="rows">
        <MenuRow label="HomeInventory" value={version(result?.currentAppVersion ?? snapshot.appVersion, result?.latestAppVersion, result?.appUpdateAvailable)} />
        <MenuRow label={t('common.launcher')} value={version(result?.currentLauncherVersion ?? snapshot.launcherVersion, result?.latestLauncherVersion, result?.launcherUpdateAvailable)} />
      </div>

      {progress ? (
        <section className="form-section" role="status" aria-live="polite">
          <div className="split"><strong>{localizedUpdateState(progress.state, t)}</strong><span>{Math.round(progress.progress * 100)}%</span></div>
          <ProgressBar value={progress.progress} />
          <p className={progress.error ? 'field-error' : 'soft'}>{progress.error || progress.message}</p>
        </section>
      ) : (
        <>
          {!checking && nodeBlocked && (
            <div className="notice is-warning">
              <AlertCircle />
              <div>
                <p><strong>{t('update.nodeRequired')}</strong></p>
                <p>{t('update.nodeRequiredBody', { version: result?.appReleaseNotes?.match(/Node\.js >= v(\d+)/)?.[1] || '20' })}</p>
              </div>
            </div>
          )}
          {!checking && result && !available && <p className="soft" role="status">{t('update.latestVersions')}</p>}
          {!checking && notice && (!result || available) && (
            <div className="notice is-warning" role="status">
              <Info />
              <div>
                {!result && <p><strong>{t('update.temporarilyUnavailable')}</strong></p>}
                <p>{notice}</p>
              </div>
            </div>
          )}
          <div className="actions">
            {available && (
              <button type="button" className="btn-primary" onClick={onInstall} disabled={nodeBlocked || busy || checking}>
                <Download />{t('update.updateHomeInventory')}
              </button>
            )}
            <button type="button" className={available ? 'btn-ghost' : 'btn-secondary'} onClick={onCheck} disabled={checking || busy}>
              <BusyIcon busy={checking} icon={RefreshCw} />
              {checking ? t('common.checking') : result || notice ? t('common.checkAgain') : t('update.checkForUpdates')}
            </button>
          </div>
          {!checking && result?.appReleaseNotes && <Notes title={t('update.appReleaseNotes')} text={result.appReleaseNotes} />}
          {!checking && result?.launcherReleaseNotes && <Notes title={t('update.launcherReleaseNotes')} text={result.launcherReleaseNotes} />}
        </>
      )}
    </div>
  );
}

function Notes({ title, text }: { title: string; text: string }) {
  return (
    <section className="form-section">
      <h3>{title}</h3>
      <p className="release-notes">{text}</p>
    </section>
  );
}
