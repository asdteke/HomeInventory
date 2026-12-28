import * as React from 'react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import RecoveryKeyModal from './RecoveryKeyModal';
import AccessShell, { AccessMessage } from './AccessShell';

export default function RecoveryKeySetup() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user, refreshUser } = useAuth() as any;
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [recoveryKey, setRecoveryKey] = useState('');

    const handleSetup = async () => {
        setLoading(true);
        setError('');

        try {
            const response = await axios.post('/api/auth/recovery-key/setup');
            setRecoveryKey(response.data.recoveryKey);
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || t('common.error'));
        } finally {
            setLoading(false);
        }
    };

    const handleConfirm = async () => {
        await refreshUser();
        navigate('/');
    };

    return (
        <AccessShell title={t('auth.recovery_setup.title')} description={t('auth.recovery_setup.description')}>
            <div className="access-alt">
                <AccessMessage tone="warning">{t('auth.recovery_setup.warning')}</AccessMessage>
                <AccessMessage>{error}</AccessMessage>
                <button type="button" onClick={handleSetup} disabled={loading} className="btn-primary">
                    {loading ? t('auth.recovery_setup.generating') : t('auth.recovery_setup.submit')}
                </button>
                <p className="field-hint">{t('auth.recovery_setup.account', { username: user?.username || '-' })}</p>
            </div>

            {recoveryKey && (
                <RecoveryKeyModal
                    recoveryKey={recoveryKey}
                    title={t('auth.recovery_key_modal.setup_title')}
                    subtitle={t('auth.recovery_key_modal.subtitle')}
                    warning={t('auth.recovery_key_modal.warning')}
                    confirmLabel={t('auth.recovery_key_modal.confirm')}
                    onConfirm={handleConfirm}
                />
            )}
        </AccessShell>
    );
}
