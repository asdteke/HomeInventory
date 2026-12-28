import { useId, useLayoutEffect, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, Moon, Sun } from 'lucide-react';
import BrandLogo from './BrandLogo';
import LanguageSwitcher from './LanguageSwitcher';
import { useTheme } from '../context/ThemeContext';
import { pageCommitted } from '../lib/pageTransition';

export function AccessTools() {
    const { t } = useTranslation();
    const { isDark, toggleTheme } = useTheme();
    const label = isDark ? t('common.theme.light') : t('common.theme.dark');
    return (
        <div className="access-tools">
            <LanguageSwitcher variant="minimal" showTooltip={false} />
            <button type="button" onClick={toggleTheme} className="icon-btn" title={label} aria-label={label}>
                {isDark ? <Sun /> : <Moon />}
            </button>
        </div>
    );
}

interface AccessShellProps {
    title: ReactNode;
    description?: ReactNode;
    children?: ReactNode;
    /** Sayfanın altındaki küçük bağlantılar. */
    footer?: ReactNode;
    /** Evi olmayan kullanıcıda logo bağlantı değildir. */
    linkBrand?: boolean;
}

/** Hesaba giriş ekranlarının ortak iskeleti: logo, başlık, içerik; tek sütun. */
export default function AccessShell({ title, description, children, footer, linkBrand = true }: AccessShellProps) {
    useLayoutEffect(() => {
        window.scrollTo(0, 0);
        pageCommitted();
    }, []);
    const logo = <BrandLogo variant="full" size="sm" />;
    return (
        <div className="access">
            <AccessTools />
            <main className="access-main">
                {linkBrand ? <Link to="/" className="access-brand">{logo}</Link> : <span className="access-brand">{logo}</span>}
                <h1>{title}</h1>
                {description && <p className="access-lead">{description}</p>}
                {children}
            </main>
            {footer && <footer className="access-foot">{footer}</footer>}
        </div>
    );
}

interface AccessFieldProps extends InputHTMLAttributes<HTMLInputElement> {
    label: ReactNode;
    hint?: ReactNode;
    /** Etiketin karşısındaki bağlantı; sekme sırasında alandan sonra gelir. */
    side?: ReactNode;
}

/** Etiketli giriş alanı. `type="password"` ise yazılanı gösterme düğmesi eklenir. */
export function AccessField({ label, hint, side, type = 'text', className = '', ...input }: AccessFieldProps) {
    const { t } = useTranslation();
    const id = useId();
    const [revealed, setRevealed] = useState(false);
    const isPassword = type === 'password';
    return (
        <div className={`field access-field ${side ? 'has-side' : ''}`}>
            <label htmlFor={id}>{label}</label>
            <span className="access-control">
                <input
                    {...input}
                    id={id}
                    type={isPassword && revealed ? 'text' : type}
                    className={`input-field ${className}`.trim()}
                    aria-describedby={hint ? `${id}-hint` : undefined}
                />
                {isPassword && (
                    <button
                        type="button"
                        onClick={() => setRevealed((current) => !current)}
                        disabled={input.disabled}
                        aria-label={revealed ? t('common.hide', { defaultValue: 'Hide password' }) : t('common.show', { defaultValue: 'Show password' })}
                    >
                        {revealed ? <EyeOff /> : <Eye />}
                    </button>
                )}
            </span>
            {side && <span className="access-side">{side}</span>}
            {hint && <p id={`${id}-hint`} className="field-hint">{hint}</p>}
        </div>
    );
}

export function AccessMessage({ tone = 'danger', children }: { tone?: 'danger' | 'success' | 'warning'; children?: ReactNode }) {
    if (!children) return null;
    return <div role={tone === 'danger' ? 'alert' : 'status'} className={`notice is-${tone}`}><p>{children}</p></div>;
}
