import { Check, ChevronRight, Copy, Loader2, X, type LucideIcon } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useLauncherI18n } from './i18n';

const HOUSE = 'M514.75,439.89l-457.48.04v-249.26s-42.82,29.05-42.82,29.05L0,197.71,286.16,0l286,197.58-13.96,22.39-43.35-29.12-.1,249.04ZM374.4,278.21l-25.68-.05.32-108.43-49.9.18v35.72s-26.26.05-26.26.05l-.1-35.94-49.45.04.05,108.9,49.47-.36-.41,25.82-48.95.6-.17,36.24-25.67.15-.19-36.47-50.03-.09v108.94s125.33-.04,125.33-.04h25.63s126.53.09,126.53.09l.28-108.19.25-26.98,25.34.3.16,134.84,37.88-.13v-241.37S286.19,32.01,286.19,32.01L83.48,171.82l-.03,241.22,37.88.51.09-134.83,76.03-.03.13-135.09,177.17-.04-.35,134.64Z';
const SHELF = '348.72 278.16 374.4 278.21 425.47 278.39 425.22 305.36 374.59 305.36 374.47 341.72 348.47 341.57 348.49 305.21 299.57 305.3 299.57 353.79 298.41 413.47 272.78 413.46 272.45 304.13 272.86 278.31 348.72 278.16';

/** Logodaki ev, sunucunun hâlini gösterir: kapalıyken sönük, açılırken tabandan dolar, çalışırken ışığı yanar. */
export function HouseMark({ level, lit = false, working = false, small = false }: {
  /** 0 ile 1 arası doluluk. */
  level: number;
  lit?: boolean;
  /** Süresi bilinmeyen iş: dolup boşalır. */
  working?: boolean;
  small?: boolean;
}) {
  return (
    <div className={`mark ${lit ? 'is-lit' : ''} ${working ? 'is-working' : ''} ${small ? 'is-small' : ''}`} aria-hidden="true">
      <svg viewBox="0 0 572.16 439.93" className="mark-base"><path d={HOUSE} /><polygon points={SHELF} /></svg>
      <svg viewBox="0 0 572.16 439.93" className="mark-fill" style={working ? undefined : { clipPath: `inset(${Math.round((1 - level) * 100)}% 0 0 0)` }}>
        <path d={HOUSE} /><polygon points={SHELF} />
      </svg>
    </div>
  );
}

export function MenuRow({ icon: Icon, label, detail, value, onClick, children }: {
  icon?: LucideIcon;
  label: ReactNode;
  detail?: ReactNode;
  value?: ReactNode;
  /** Verilirse satırın tamamı düğmedir. */
  onClick?: () => void;
  /** Satırın sonundaki denetim. */
  children?: ReactNode;
}) {
  const content = (
    <>
      {Icon && <Icon aria-hidden="true" />}
      <span className="row-copy">
        <span className="row-label">{label}</span>
        {detail && <span className="row-detail">{detail}</span>}
      </span>
      {value && <span className="row-value">{value}</span>}
      {children}
      {onClick && <ChevronRight className="row-chevron" aria-hidden="true" />}
    </>
  );
  return onClick
    ? <button type="button" className="row" onClick={onClick}>{content}</button>
    : <div className="row">{content}</div>;
}

export function Switch({ checked, onChange, label, describedBy }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  describedBy?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      aria-describedby={describedBy}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  );
}

export function CopyButton({ value }: { value: string }) {
  const { t } = useLauncherI18n();
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch { /* pano kullanılamıyor */ }
  };
  return (
    <button type="button" className="btn-secondary btn-sm" onClick={copy}>
      {copied ? <Check /> : <Copy />}
      {copied ? t('logs.copied') : t('shell.copy')}
    </button>
  );
}

/** İş sürerken simgesinin yerinde dönen gösterge olan düğme içeriği. */
export function BusyIcon({ busy, icon: Icon }: { busy: boolean; icon: LucideIcon }) {
  return busy ? <Loader2 className="spin" aria-hidden="true" /> : <Icon aria-hidden="true" />;
}

export function Toast({ text, onClose }: { text: string; onClose: () => void }) {
  const { t } = useLauncherI18n();
  useEffect(() => {
    const timer = window.setTimeout(onClose, 5000);
    return () => window.clearTimeout(timer);
  }, [text, onClose]);
  return (
    <div className="toast-region">
      <div className="toast" role="status" key={text}>
        <span>{text}</span>
        <button type="button" onClick={onClose} aria-label={t('common.close')}><X /></button>
      </div>
    </div>
  );
}
