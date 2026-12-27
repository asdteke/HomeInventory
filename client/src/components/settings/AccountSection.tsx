import { useState, type FormEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useAuth } from '../../context/AuthContext';
import AccordionSection from '../AccordionSection';
import { ConfirmDialog } from '../ModalDialog';
import { Field, FormDialog, Row, type Notify, type SettingsUser } from './parts';

interface AccountSectionProps {
    user: SettingsUser | null;
    onRenamed: (username: string) => void;
    notify: Notify;
}

export default function AccountSection({ user, onRenamed, notify }: AccountSectionProps) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { refreshUser, logout } = useAuth();
    const [dialog, setDialog] = useState<'' | 'username' | 'logout' | 'delete'>('');
    const [value, setValue] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const open = (next: 'username' | 'logout' | 'delete') => {
        setValue(next === 'username' ? user?.username || '' : '');
        setError('');
        setDialog(next);
    };
    const close = () => {
        setDialog('');
        setValue('');
        setError('');
    };

    const changeUsername = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            const res = await axios.post('/api/auth/change-username', { newUsername: value });
            onRenamed(res.data.username);
            await refreshUser();
            close();
            notify.success(t('settings.messages.username_changed'));
        } catch (err: any) {
            setError(err.response?.data?.error || t('settings.messages.username_error'));
        } finally {
            setBusy(false);
        }
    };

    const handleLogout = async () => {
        setBusy(true);
        try {
            await logout();
            navigate('/', { replace: true });
        } catch (err) {
            console.error('Logout failed', err);
        } finally {
            setBusy(false);
            setDialog('');
        }
    };

    const deleteAccount = async (event: FormEvent) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        const payload = { currentPassword: value };
        try {
            try {
                await axios.delete('/api/auth/delete-account', { data: payload });
            } catch (requestError: any) {
                if (![404, 405].includes(requestError.response?.status)) throw requestError;
                await axios.post('/api/auth/delete-account', payload);
            }
            window.localStorage.removeItem('cookie_notice_dismissed');
            window.localStorage.removeItem('cookie_consent');
            await logout();
            navigate('/', { replace: true });
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || t('settings.messages.account_delete_error'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <>
            <Row title={t('auth.register.username')} detail={user?.username}>
                <button type="button" className="btn-secondary btn-sm" onClick={() => open('username')} disabled={!user} aria-label={t('settings.user_profile.edit_username')}>
                    {t('settings.modals.username.submit')}
                </button>
            </Row>
            <Row title={t('auth.register.email')} detail={user?.email} />
            <div className="set-acts">
                <button type="button" className="btn-secondary" onClick={() => open('logout')}>{t('common.logout')}</button>
            </div>

            <AccordionSection title={t('settings.danger_zone.delete_title')} className="set-delete">
                <p>{t('settings.danger_zone.delete_description')} {t('settings.danger_zone.delete_warning')}</p>
                <button type="button" className="btn-danger" onClick={() => open('delete')}>{t('settings.danger_zone.delete_action')}</button>
            </AccordionSection>

            <FormDialog
                isOpen={dialog === 'username'}
                title={t('settings.modals.username.title')}
                error={error}
                submitLabel={busy ? t('settings.modals.username.saving') : t('settings.modals.username.submit')}
                busy={busy}
                submitDisabled={value === user?.username}
                onClose={close}
                onSubmit={changeUsername}
            >
                <Field label={t('settings.modals.username.new_label')} hint={t('settings.modals.username.help')}>
                    <input
                        autoFocus
                        type="text"
                        value={value}
                        onChange={(event) => setValue(event.target.value)}
                        className="input-field"
                        placeholder={t('settings.modals.username.placeholder')}
                        autoComplete="username"
                        minLength={3}
                        maxLength={30}
                        required
                    />
                </Field>
            </FormDialog>

            <FormDialog
                isOpen={dialog === 'delete'}
                title={t('settings.danger_zone.modal_title')}
                error={error}
                submitLabel={busy ? t('settings.danger_zone.deleting') : t('settings.danger_zone.confirm_delete')}
                busy={busy}
                danger
                onClose={close}
                onSubmit={deleteAccount}
            >
                <div>
                    <strong className="font-semibold">{t('settings.danger_zone.modal_warning_title')}</strong>
                    <p className="mt-1 text-(--hi-text-soft)">{t('settings.danger_zone.modal_warning_body')}</p>
                </div>
                <Field label={t('settings.danger_zone.password_label')}>
                    <input type="password" value={value} onChange={(event) => setValue(event.target.value)} className="input-field" autoComplete="current-password" required />
                </Field>
            </FormDialog>

            <ConfirmDialog
                isOpen={dialog === 'logout'}
                title={t('settings.about.logout_title')}
                description={t('settings.about.logout_body')}
                confirmLabel={busy ? t('common.logging_out') : t('common.logout')}
                cancelLabel={t('common.cancel')}
                confirming={busy}
                onClose={() => !busy && setDialog('')}
                onConfirm={handleLogout}
            />
        </>
    );
}
