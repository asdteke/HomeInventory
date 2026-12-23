import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../context/AuthContext';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import AccessShell, { AccessField, AccessMessage } from './AccessShell';
import RecoveryKeyModal from './RecoveryKeyModal';
import SegmentedToggle from './SegmentedToggle';

export default function GoogleHouseSelect() {
    const { t } = useTranslation();
    const [mode, setMode] = useState<'create' | 'join'>('create');
    const [houseKey, setHouseKey] = useState('');
    const [houseName, setHouseName] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState('');
    const { refreshUser } = useAuth() as any;
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await axios.post('/api/auth/google-complete', {
                mode,
                house_key: mode === 'join' ? houseKey : undefined,
                house_name: houseName || undefined
            });

            await refreshUser();

            if (response.data.newRecoveryKey) {
                setGeneratedRecoveryKey(response.data.newRecoveryKey);
                return;
            }

            navigate('/');
        } catch (err: any) {
            console.error(err);
            setError(err.response?.data?.error || t('common.error') || 'İşlem sırasında hata oluştu');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AccessShell title={t('google_house_select.title')} description={t('google_house_select.subtitle')}>
            <form onSubmit={handleSubmit}>
                <SegmentedToggle
                    options={[
                        { value: 'create', label: t('auth.register.create_house'), ariaLabel: t('google_house_select.create.title') },
                        { value: 'join', label: t('auth.register.join_house'), ariaLabel: t('google_house_select.join.title') }
                    ]}
                    value={mode}
                    onChange={(value) => {
                        setMode(value as 'create' | 'join');
                        setError('');
                    }}
                    ariaLabel={t('google_house_select.welcome_options')}
                    fullWidth
                />

                {mode === 'join' && (
                    <AccessField
                        label={t('google_house_select.house_key')}
                        value={houseKey}
                        onChange={(e) => setHouseKey(e.target.value)}
                        className="access-mono"
                        hint={t('google_house_select.house_key_hint')}
                        autoComplete="off"
                        spellCheck={false}
                        required
                    />
                )}
                <AccessField
                    key={mode}
                    label={mode === 'create' ? t('google_house_select.house_name') : t('google_house_select.house_name_join')}
                    value={houseName}
                    onChange={(e) => setHouseName(e.target.value)}
                    placeholder={t('google_house_select.house_name_placeholder')}
                    hint={mode === 'create' ? t('google_house_select.house_name_hint') : undefined}
                    autoComplete="organization"
                />

                <AccessMessage>{error}</AccessMessage>
                <button type="submit" disabled={loading || (mode === 'join' && !houseKey)} className="btn-primary">
                    {loading ? t('google_house_select.processing') : (mode === 'create' ? t('google_house_select.submit_create') : t('google_house_select.submit_join'))}
                </button>
            </form>

            {generatedRecoveryKey && (
                <RecoveryKeyModal
                    recoveryKey={generatedRecoveryKey}
                    title={t('auth.recovery_key_modal.google_title')}
                    subtitle={t('auth.recovery_key_modal.subtitle')}
                    warning={t('auth.recovery_key_modal.warning')}
                    confirmLabel={t('auth.recovery_key_modal.confirm')}
                    onConfirm={() => navigate('/')}
                />
            )}
        </AccessShell>
    );
}
