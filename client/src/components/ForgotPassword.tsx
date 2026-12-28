import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import AccessShell, { AccessField, AccessMessage } from './AccessShell';
import PageLink from './PageLink';
import RecoveryKeyModal from './RecoveryKeyModal';
import { getPasswordGuidanceMessage, MIN_PASSWORD_LENGTH, validatePasswordStrengthClient } from '../utils/passwordValidation';

export default function ForgotPassword() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [identifier, setIdentifier] = useState('');
    const [recoveryKey, setRecoveryKey] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [mode, setMode] = useState<'recovery_key' | 'email' | null>(null);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [requestLoading, setRequestLoading] = useState(false);
    const [resetLoading, setResetLoading] = useState(false);
    const [rotatedRecoveryKey, setRotatedRecoveryKey] = useState('');

    const passwordGuidance = getPasswordGuidanceMessage(t);

    const handleRequestReset = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        setMessage('');

        if (!identifier.trim()) {
            setError(t('auth.forgot_password.identifier_required', { defaultValue: 'Kullanıcı adı veya e-posta girin' }));
            return;
        }

        setRequestLoading(true);

        try {
            const response = await axios.post('/api/auth/forgot-password', { identifier });
            setMode(response.data.mode);
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || requestError.message || t('common.error'));
        } finally {
            setRequestLoading(false);
        }
    };

    const handleRecoveryReset = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');

        if (!identifier.trim() || !recoveryKey.trim() || !newPassword || !confirmPassword) {
            setError(t('auth.fill_all_fields', { defaultValue: 'Tüm alanları doldurun' }));
            return;
        }

        if (newPassword !== confirmPassword) {
            setError(t('auth.register.passwords_mismatch'));
            return;
        }

        const passwordValidation = validatePasswordStrengthClient(newPassword, t);
        if (!passwordValidation.valid) {
            setError(passwordValidation.error || '');
            return;
        }

        setResetLoading(true);

        try {
            const response = await axios.post('/api/auth/reset-password', {
                identifier,
                recoveryKey,
                newPassword,
                confirmPassword
            });

            setMessage(response.data.message);
            setRotatedRecoveryKey(response.data.newRecoveryKey || '');
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || requestError.message || t('common.error'));
        } finally {
            setResetLoading(false);
        }
    };

    const recoveryModeActive = mode === 'recovery_key';
    const emailModeActive = mode === 'email';

    const backLink = <p className="access-switch"><PageLink to="/login">{t('auth.forgot_password.back_to_login')}</PageLink></p>;

    if (emailModeActive) {
        return (
            <AccessShell title={t('auth.forgot_password.title')} description={t('auth.forgot_password.email_success')}>
                <div className="access-alt">
                    <PageLink to="/login" className="btn-primary">{t('auth.forgot_password.back_to_login')}</PageLink>
                </div>
            </AccessShell>
        );
    }

    if (recoveryModeActive) {
        return (
            <AccessShell title={t('auth.forgot_password.title')} description={t('auth.forgot_password.recovery_mode_info')}>
                <form onSubmit={handleRecoveryReset} noValidate>
                    <AccessField label={t('auth.forgot_password.identifier')} value={identifier} autoComplete="username" disabled />
                    <AccessField
                        label={t('auth.forgot_password.recovery_key')}
                        value={recoveryKey}
                        onChange={(event) => setRecoveryKey(event.target.value)}
                        className="access-mono"
                        autoComplete="off"
                        spellCheck={false}
                        required
                    />
                    <AccessField
                        label={t('auth.forgot_password.new_password')}
                        type="password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        autoComplete="new-password"
                        minLength={MIN_PASSWORD_LENGTH}
                        hint={passwordGuidance}
                        required
                    />
                    <AccessField
                        label={t('auth.forgot_password.confirm_password')}
                        type="password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        autoComplete="new-password"
                        minLength={MIN_PASSWORD_LENGTH}
                        required
                    />
                    <AccessMessage>{error}</AccessMessage>
                    <AccessMessage tone="success">{message}</AccessMessage>
                    <button type="submit" disabled={resetLoading} className="btn-primary">
                        {resetLoading ? t('auth.forgot_password.resetting') : t('auth.forgot_password.reset_submit')}
                    </button>
                </form>
                {backLink}

                {rotatedRecoveryKey && (
                    <RecoveryKeyModal
                        recoveryKey={rotatedRecoveryKey}
                        title={t('auth.recovery_key_modal.reset_title')}
                        subtitle={t('auth.recovery_key_modal.subtitle')}
                        warning={t('auth.recovery_key_modal.warning')}
                        confirmLabel={t('auth.recovery_key_modal.confirm')}
                        onConfirm={() => navigate('/login')}
                    />
                )}
            </AccessShell>
        );
    }

    return (
        <AccessShell title={t('auth.forgot_password.title')}>
            <form onSubmit={handleRequestReset} noValidate>
                <AccessField
                    label={t('auth.forgot_password.identifier')}
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    autoComplete="username"
                    autoCapitalize="off"
                    spellCheck={false}
                    required
                />
                <AccessMessage>{error}</AccessMessage>
                <button type="submit" disabled={requestLoading} className="btn-primary">
                    {requestLoading ? t('auth.forgot_password.requesting') : t('auth.forgot_password.submit')}
                </button>
            </form>
            {backLink}
        </AccessShell>
    );
}
