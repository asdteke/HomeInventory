import React, { useState } from 'react';
import { useNavigate } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import AccessShell, { AccessField, AccessMessage } from './AccessShell';
import SegmentedToggle from './SegmentedToggle';

export default function HouseAccessPending() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { user, membershipState, pendingHouseRequest, refreshUser, logout } = useAuth() as any;
    const [mode, setMode] = useState<'create' | 'join'>(membershipState === 'pending_approval' ? 'join' : 'create');
    const [joinHouseKey, setJoinHouseKey] = useState('');
    const [newHouseName, setNewHouseName] = useState('');
    const [loadingAction, setLoadingAction] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handleCreateHouse = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoadingAction('create');
        setError('');
        setMessage('');

        try {
            await axios.post('/api/houses', { name: newHouseName });
            await refreshUser();
            navigate('/');
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || t('house_access_pending.messages.create_error'));
        } finally {
            setLoadingAction('');
        }
    };

    const handleJoinRequest = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setLoadingAction('join');
        setError('');
        setMessage('');

        try {
            const response = await axios.post('/api/houses/join', { key: joinHouseKey });
            setMessage(response.data.message || t('house_access_pending.messages.join_success'));
            setJoinHouseKey('');
            await refreshUser();
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || t('house_access_pending.messages.join_error'));
        } finally {
            setLoadingAction('');
        }
    };

    const handleLogout = async () => {
        await logout();
        navigate('/', { replace: true });
    };

    const pendingTitle = membershipState === 'pending_approval'
        ? t('house_access_pending.pending.title')
        : t('house_access_pending.no_house.title');
    const pendingDescription = membershipState === 'pending_approval'
        ? t('house_access_pending.pending.description', { house: pendingHouseRequest?.requested_house_name || t('house_access_pending.fallback_house') })
        : t('house_access_pending.no_house.description');

    return (
        <AccessShell
            title={pendingTitle}
            description={pendingDescription}
            linkBrand={false}
            footer={(
                <>
                    {user?.username && <span>{t('house_access_pending.signed_in_as', { username: user.username })}</span>}
                    <button type="button" onClick={handleLogout}>{t('house_access_pending.logout')}</button>
                </>
            )}
        >
            <form onSubmit={mode === 'create' ? handleCreateHouse : handleJoinRequest}>
                <SegmentedToggle
                    options={[
                        { value: 'create', label: t('auth.register.create_house'), ariaLabel: t('house_access_pending.create.title') },
                        { value: 'join', label: t('auth.register.join_house'), ariaLabel: t('house_access_pending.join.title') }
                    ]}
                    value={mode}
                    onChange={(value) => {
                        setMode(value as 'create' | 'join');
                        setError('');
                        setMessage('');
                    }}
                    ariaLabel={t('house_access_pending.eyebrow')}
                    fullWidth
                />

                {mode === 'create' ? (
                    <AccessField
                        key="create"
                        label={t('house_access_pending.create.name_label')}
                        value={newHouseName}
                        onChange={(event) => setNewHouseName(event.target.value)}
                        placeholder={t('house_access_pending.create.name_placeholder')}
                        autoComplete="organization"
                    />
                ) : (
                    <AccessField
                        key="join"
                        label={t('house_access_pending.join.key_label')}
                        value={joinHouseKey}
                        onChange={(event) => setJoinHouseKey(event.target.value)}
                        className="access-mono"
                        placeholder={t('house_access_pending.join.key_placeholder')}
                        autoComplete="off"
                        spellCheck={false}
                        required
                    />
                )}

                <AccessMessage tone="success">{message}</AccessMessage>
                <AccessMessage>{error}</AccessMessage>
                {mode === 'create' ? (
                    <button type="submit" disabled={loadingAction === 'create'} className="btn-primary">
                        {loadingAction === 'create' ? t('house_access_pending.create.submitting') : t('house_access_pending.create.submit')}
                    </button>
                ) : (
                    <button type="submit" disabled={loadingAction === 'join' || !joinHouseKey.trim()} className="btn-primary">
                        {loadingAction === 'join' ? t('house_access_pending.join.submitting') : t('house_access_pending.join.submit')}
                    </button>
                )}
            </form>
        </AccessShell>
    );
}
