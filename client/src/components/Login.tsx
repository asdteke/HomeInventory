import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { Fingerprint } from 'lucide-react';
import AccessShell, { AccessField, AccessMessage } from './AccessShell';
import PageLink from './PageLink';
import { SUPPORT_CONTACT_URL } from '../constants/branding';
import { resolveVerifiedLegalTranslationLanguage } from '../utils/legalTranslations';
import { PremiumCheckbox } from './PremiumCheckbox';
import { fetchPasskeyConfig, isPasskeyCancellation, signInWithPasskey } from '../utils/passkeys';

const LEGAL_LINK_KEYS = [
    'legal.terms_of_service_title',
    'legal.privacy_policy_title'
];

function GoogleMark() {
    return (
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
    );
}

export default function Login() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const [requires2FA, setRequires2FA] = useState(false);
    const [totpCode, setTotpCode] = useState('');
    const [rememberDevice, setRememberDevice] = useState(false);
    const [useBackupCode, setUseBackupCode] = useState(false);

    const [passkeyAvailable, setPasskeyAvailable] = useState(false);
    const [passkeyLoading, setPasskeyLoading] = useState(false);

    const { login, refreshUser } = useAuth();
    const { t, i18n } = useTranslation();
    const isTurkish = (i18n.resolvedLanguage || i18n.language || 'tr').toLowerCase().startsWith('tr');
    const legalLanguage = resolveVerifiedLegalTranslationLanguage(i18n, LEGAL_LINK_KEYS);
    const legalT = i18n.getFixedT(legalLanguage);
    const termsLinkLabel = legalT('legal.terms_of_service_title');
    const privacyLinkLabel = isTurkish ? 'Aydınlatma Metni' : legalT('legal.privacy_policy_title');
    const supportLabel = t('auth.login.support_link', {
        defaultValue: isTurkish ? 'Destek ekibiyle iletişime geçin' : 'Support'
    });
    const rememberDeviceLabel = t('auth.login.two_factor.remember_device');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!requires2FA && (!username.trim() || !password)) {
            setError(t('auth.username_password_required', { defaultValue: 'Kullanıcı adı ve şifre gerekli' }));
            return;
        }

        if (requires2FA && !totpCode.trim()) {
            setError(t('auth.login.two_factor.code_required', { defaultValue: 'Doğrulama kodu gerekli' }));
            return;
        }

        setLoading(true);

        try {
            const result = await login(
                username,
                password,
                requires2FA ? totpCode : null,
                requires2FA ? rememberDevice : false
            );

            if (result?.requiresTwoFactor) {
                setRequires2FA(true);
                setLoading(false);
                return;
            }
        } catch (err: any) {
            const data = err.response?.data;
            if (data?.code === 'AUTH_RATE_LIMITED') {
                setError(t('rate_limit.too_many_login_attempts'));
            } else if (data?.code === 'LOGIN_THROTTLED') {
                setError(data?.error || t('rate_limit.too_many_login_attempts'));
            } else {
                setError(data?.error || err.message || t('common.error'));
            }
            if (data?.requiresTwoFactor) {
                setRequires2FA(true);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let cancelled = false;
        fetchPasskeyConfig()
            .then((config) => {
                if (!cancelled) setPasskeyAvailable(Boolean(config.available));
            })
            .catch(() => {
                if (!cancelled) setPasskeyAvailable(false);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const handlePasskeySignIn = async () => {
        setError('');
        setPasskeyLoading(true);
        try {
            await signInWithPasskey();
            await refreshUser();
        } catch (err: any) {
            if (isPasskeyCancellation(err)) {
                setError(t('passkeys.login_cancelled'));
            } else if (err.response?.data?.code === 'AUTH_RATE_LIMITED') {
                setError(t('rate_limit.too_many_login_attempts'));
            } else {
                setError(err.response?.data?.error || t('passkeys.login_failed'));
            }
        } finally {
            setPasskeyLoading(false);
        }
    };

    const handleBack = () => {
        setRequires2FA(false);
        setTotpCode('');
        setError('');
        setUseBackupCode(false);
    };

    if (requires2FA) {
        return (
            <AccessShell
                title={t('auth.login.two_factor.title')}
                description={useBackupCode ? t('auth.login.two_factor.backup_subtitle') : t('auth.login.two_factor.subtitle')}
            >
                <form onSubmit={handleSubmit} noValidate>
                    <AccessField
                        key={useBackupCode ? 'backup' : 'totp'}
                        label={useBackupCode ? t('auth.login.two_factor.backup_code_label') : t('auth.login.two_factor.code_label')}
                        value={totpCode}
                        onChange={(e) => setTotpCode(e.target.value.replace(/\s/g, ''))}
                        className="access-code"
                        inputMode={useBackupCode ? 'text' : 'numeric'}
                        maxLength={useBackupCode ? 8 : 6}
                        autoFocus
                        autoComplete="one-time-code"
                        required
                    />
                    <label className="access-check">
                        <PremiumCheckbox checked={rememberDevice} onChange={(e) => setRememberDevice(e.target.checked)} />
                        <span>{rememberDeviceLabel}</span>
                    </label>
                    <AccessMessage>{error}</AccessMessage>
                    <button type="submit" disabled={loading} className="btn-primary">
                        {loading ? t('auth.login.submitting') : t('auth.login.two_factor.verify')}
                    </button>
                </form>
                <div className="access-alt">
                    <button
                        type="button"
                        onClick={() => { setUseBackupCode(!useBackupCode); setTotpCode(''); setError(''); }}
                        className="btn-secondary"
                    >
                        {useBackupCode ? t('auth.login.two_factor.use_totp') : t('auth.login.two_factor.use_backup')}
                    </button>
                    <button type="button" onClick={handleBack} className="btn-ghost">{t('auth.login.two_factor.back')}</button>
                </div>
            </AccessShell>
        );
    }

    return (
        <AccessShell
            title={t('auth.login.title')}
            footer={(
                <>
                    <Link to="/terms-of-service">{termsLinkLabel}</Link>
                    <Link to="/privacy-policy">{privacyLinkLabel}</Link>
                    <a href={SUPPORT_CONTACT_URL} target="_blank" rel="noreferrer">{supportLabel}</a>
                </>
            )}
        >
            <form onSubmit={handleSubmit} noValidate>
                <AccessField
                    label={t('auth.login.username_or_email')}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    autoComplete="username"
                    autoCapitalize="off"
                    spellCheck={false}
                    required
                />
                <AccessField
                    label={t('auth.login.password')}
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    side={<PageLink to="/forgot-password">{t('auth.login.forgot_password')}</PageLink>}
                    required
                />
                <AccessMessage>{error}</AccessMessage>
                <button type="submit" disabled={loading} className="btn-primary">
                    {loading ? t('auth.login.submitting') : t('auth.login.submit')}
                </button>
            </form>

            <div className="access-alt">
                <a href="/api/auth/google" className="btn-secondary"><GoogleMark />{t('auth.login.google_continue')}</a>
                {passkeyAvailable && (
                    <button type="button" onClick={handlePasskeySignIn} disabled={passkeyLoading || loading} className="btn-secondary">
                        <Fingerprint aria-hidden="true" />
                        {passkeyLoading ? t('passkeys.login_waiting') : t('passkeys.login_button')}
                    </button>
                )}
            </div>

            <p className="access-switch">
                {t('auth.login.no_account')}{' '}
                <PageLink to="/register">{t('auth.login.register_link')}</PageLink>
            </p>
        </AccessShell>
    );
}
