import React, { useState } from 'react';
import { useSearchParams } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import AccessShell, { AccessField, AccessMessage } from './AccessShell';
import PageLink from './PageLink';
import { getPasswordGuidanceMessage, MIN_PASSWORD_LENGTH, validatePasswordStrengthClient } from '../utils/passwordValidation';

export default function ResetPassword() {
    const { t } = useTranslation();
    const [searchParams] = useSearchParams();
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);
    const passwordGuidance = getPasswordGuidanceMessage(t);

    const token = searchParams.get('token') || '';

    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        setSuccess('');

        if (newPassword !== confirmPassword) {
            setError(t('auth.register.passwords_mismatch'));
            return;
        }

        const passwordValidation = validatePasswordStrengthClient(newPassword, t);
        if (!passwordValidation.valid) {
            setError(passwordValidation.error || '');
            return;
        }

        setLoading(true);

        try {
            const response = await axios.post('/api/auth/reset-password', {
                token,
                newPassword,
                confirmPassword
            });

            setSuccess(response.data.message);
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || t('common.error'));
        } finally {
            setLoading(false);
        }
    };

    if (!token || success) {
        return (
            <AccessShell title={t('auth.reset_password.title')}>
                <div className="access-alt">
                    {success
                        ? <AccessMessage tone="success">{success}</AccessMessage>
                        : <AccessMessage>{t('auth.reset_password.missing_token')}</AccessMessage>}
                    {!success && <PageLink to="/forgot-password" className="btn-primary">{t('auth.forgot_password.submit')}</PageLink>}
                    <PageLink to="/login" className={success ? 'btn-primary' : 'btn-secondary'}>{t('auth.reset_password.back_to_login')}</PageLink>
                </div>
            </AccessShell>
        );
    }

    return (
        <AccessShell title={t('auth.reset_password.title')}>
            <form onSubmit={handleSubmit}>
                <AccessField
                    label={t('auth.reset_password.new_password')}
                    type="password"
                    value={newPassword}
                    onChange={(event) => setNewPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LENGTH}
                    hint={passwordGuidance}
                    required
                />
                <AccessField
                    label={t('auth.reset_password.confirm_password')}
                    type="password"
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LENGTH}
                    required
                />
                <AccessMessage>{error}</AccessMessage>
                <button type="submit" disabled={loading} className="btn-primary">
                    {loading ? t('auth.reset_password.submitting') : t('auth.reset_password.submit')}
                </button>
            </form>
            <p className="access-switch"><PageLink to="/login">{t('auth.reset_password.back_to_login')}</PageLink></p>
        </AccessShell>
    );
}
