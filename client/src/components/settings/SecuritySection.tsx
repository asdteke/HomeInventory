import { Suspense, lazy, useState, type FormEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../context/AuthContext';
import { getPasswordGuidanceMessage, MIN_PASSWORD_LENGTH, validatePasswordStrengthClient } from '../../utils/passwordValidation';
import ModalDialog from '../ModalDialog';
import PasskeySettings from '../PasskeySettings';
import SegmentedToggle from '../SegmentedToggle';
import { BackupCodes, Field, FormDialog, ModalLoading, Row, type Notify } from './parts';

const RecoveryKeyModal = lazy(() => import('../RecoveryKeyModal'));
const TwoFactorSetup = lazy(() => import('../TwoFactorSetup'));

const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };
type DisableMethod = 'totp' | 'backup' | 'recovery';

interface SecuritySectionProps {
    totpEnabled: boolean;
    passwordRecoveryMode: string;
    reloadUser: () => Promise<void>;
    notify: Notify;
}

export default function SecuritySection({ totpEnabled, passwordRecoveryMode, reloadUser, notify }: SecuritySectionProps) {
    const { t: tRaw } = useTranslation();
    const t = tRaw as any;
    const { refreshUser } = useAuth();
    const [dialog, setDialog] = useState<'' | 'password' | 'recovery' | 'setup' | 'disable' | 'codes'>('');
    const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
    const [password, setPassword] = useState('');
    const [method, setMethod] = useState<DisableMethod>('totp');
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [revoking, setRevoking] = useState(false);
    const [error, setError] = useState('');
    const [recoveryKey, setRecoveryKey] = useState('');
    const [codes, setCodes] = useState<string[]>([]);
    const [codesSaved, setCodesSaved] = useState(false);
    const [codesWarned, setCodesWarned] = useState(false);

    const open = (next: typeof dialog) => {
        setPasswords(EMPTY_PASSWORDS);
        setPassword('');
        setMethod('totp');
        setCode('');
        setError('');
        setDialog(next);
    };
    const close = () => open('');

    const submit = async (event: FormEvent, fallback: string, action: () => Promise<void>) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (err: any) {
            setError(err.response?.data?.error || fallback);
        } finally {
            setBusy(false);
        }
    };

    const changePassword = (event: FormEvent) => {
        event.preventDefault();
        if (passwords.newPassword !== passwords.confirmPassword) {
            setError(t('settings.messages.passwords_mismatch'));
            return;
        }
        const validation = validatePasswordStrengthClient(passwords.newPassword, t);
        if (!validation.valid) {
            setError(validation.error);
            return;
        }
        void submit(event, t('settings.messages.connection_error'), async () => {
            await axios.post('/api/auth/change-password', passwords);
            close();
            notify.success(t('settings.messages.password_changed'));
        });
    };

    const regenerateRecoveryKey = (event: FormEvent) => submit(event, t('settings.messages.recovery_key_error'), async () => {
        const res = await axios.post('/api/auth/recovery-key/regenerate', { currentPassword: password });
        close();
        setRecoveryKey(res.data.recoveryKey);
        await refreshUser();
        await reloadUser();
        notify.success(t('settings.messages.recovery_key_regenerated'));
    });

    const disableTwoFactor = (event: FormEvent) => submit(event, t('settings.two_factor.disable_error'), async () => {
        const proof = method === 'totp' ? { token: code } : method === 'backup' ? { backupCode: code } : { recoveryKey: code };
        await axios.post('/api/auth/2fa/disable', { password, ...proof });
        close();
        void reloadUser();
        notify.success(t('settings.two_factor.disabled_success'));
    });

    const regenerateCodes = (event: FormEvent) => submit(event, t('settings.two_factor.codes_error'), async () => {
        const res = await axios.post('/api/auth/2fa/backup-codes', { password });
        close();
        setCodesSaved(false);
        setCodesWarned(false);
        setCodes(res.data.backupCodes || []);
        notify.success(t('settings.two_factor.codes_regenerated'));
    });

    const revokeDevices = async () => {
        setRevoking(true);
        try {
            const res = await axios.delete('/api/auth/2fa/trusted-devices');
            notify.success(t('settings.two_factor.devices_revoked', { count: res.data.devicesRevoked || 0 }));
        } catch (err: any) {
            notify.error(err.response?.data?.error || t('settings.two_factor.devices_error'));
        } finally {
            setRevoking(false);
        }
    };

    const closeCodes = () => (codesSaved ? setCodes([]) : setCodesWarned(true));
    const passwordField = (name: keyof typeof EMPTY_PASSWORDS, label: string, hint?: string) => (
        <Field label={label} hint={hint}>
            <input
                type="password"
                name={name}
                value={passwords[name]}
                onChange={(event) => setPasswords((current) => ({ ...current, [name]: event.target.value }))}
                className="input-field"
                autoComplete={name === 'currentPassword' ? 'current-password' : 'new-password'}
                minLength={name === 'currentPassword' ? undefined : MIN_PASSWORD_LENGTH}
                autoFocus={name === 'currentPassword'}
                required
            />
        </Field>
    );
    const confirmPasswordField = (
        <Field label={t('settings.modals.password.current')}>
            <input autoFocus type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="input-field" autoComplete="current-password" required />
        </Field>
    );

    return (
        <>
            <Row title={t('settings.two_factor.password_label')}>
                <button type="button" className="btn-secondary btn-sm" onClick={() => open('password')} aria-label={t('settings.security.change_password')}>{t('settings.modals.username.submit')}</button>
            </Row>
            {passwordRecoveryMode === 'recovery_key' && (
                <Row title={t('settings.security.recovery_key_title')} detail={t('settings.security.recovery_key_detail')}>
                    <button type="button" className="btn-secondary btn-sm" onClick={() => open('recovery')}>{t('settings.security.recovery_key_action')}</button>
                </Row>
            )}

            <section>
                <h3>{t('settings.two_factor.title')}{totpEnabled && <span className="tag is-success">{t('settings.two_factor.active')}</span>}</h3>
                {totpEnabled ? (
                    <>
                        <Row title={t('settings.two_factor.regenerate_codes')} detail={t('settings.two_factor.regenerate_codes_desc')}>
                            <button type="button" className="btn-secondary btn-sm" onClick={() => open('codes')}>{t('settings.two_factor.regenerate')}</button>
                        </Row>
                        <Row title={t('settings.two_factor.revoke_devices')} detail={t('settings.two_factor.revoke_devices_desc')}>
                            <button type="button" className="btn-secondary btn-sm" onClick={revokeDevices} disabled={revoking} aria-label={t('settings.two_factor.revoke_devices')}>{t('passkeys.remove_confirm')}</button>
                        </Row>
                        <div className="set-acts">
                            <button type="button" className="btn-secondary is-danger" onClick={() => open('disable')}>{t('settings.two_factor.disable')}</button>
                        </div>
                    </>
                ) : (
                    <>
                        <p className="set-note">{t('settings.two_factor.description')}</p>
                        <div className="set-acts">
                            <button type="button" className="btn-secondary" onClick={() => open('setup')}>{t('settings.two_factor.enable')}</button>
                        </div>
                    </>
                )}
            </section>

            <PasskeySettings totpEnabled={totpEnabled} onSuccess={notify.success} onError={notify.error} />

            <FormDialog
                isOpen={dialog === 'password'}
                title={t('settings.modals.password.title')}
                error={error}
                submitLabel={busy ? t('settings.modals.password.changing') : t('settings.modals.password.submit')}
                busy={busy}
                onClose={close}
                onSubmit={changePassword}
            >
                {passwordField('currentPassword', t('settings.modals.password.current'))}
                {passwordField('newPassword', t('settings.modals.password.new'), getPasswordGuidanceMessage(t))}
                {passwordField('confirmPassword', t('settings.modals.password.confirm'))}
            </FormDialog>

            <FormDialog
                isOpen={dialog === 'recovery'}
                title={t('settings.security.recovery_key_title')}
                description={t('settings.security.recovery_key_modal_desc')}
                error={error}
                submitLabel={busy ? t('settings.security.recovery_key_loading') : t('settings.security.recovery_key_action')}
                busy={busy}
                onClose={close}
                onSubmit={regenerateRecoveryKey}
            >
                {confirmPasswordField}
            </FormDialog>

            <FormDialog
                isOpen={dialog === 'codes'}
                title={t('settings.two_factor.regenerate_codes')}
                description={t('settings.two_factor.regenerate_codes_desc')}
                error={error}
                submitLabel={t('settings.two_factor.regenerate')}
                busy={busy}
                submitDisabled={!password}
                onClose={close}
                onSubmit={regenerateCodes}
            >
                {confirmPasswordField}
            </FormDialog>

            <FormDialog
                isOpen={dialog === 'disable'}
                title={t('settings.two_factor.disable_title')}
                error={error}
                submitLabel={t('settings.two_factor.disable_confirm')}
                busy={busy}
                danger
                onClose={close}
                onSubmit={disableTwoFactor}
            >
                <Field label={t('settings.two_factor.password_label')}>
                    <input autoFocus type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="input-field" autoComplete="current-password" required />
                </Field>
                <SegmentedToggle
                    ariaLabel={t('settings.two_factor.disable_title')}
                    className="set-methods"
                    fullWidth
                    value={method}
                    onChange={(value) => { setMethod(value as DisableMethod); setCode(''); }}
                    options={[
                        { value: 'totp', label: t('settings.two_factor.method_totp') },
                        { value: 'backup', label: t('settings.two_factor.method_backup') },
                        { value: 'recovery', label: t('settings.two_factor.method_recovery') }
                    ]}
                />
                <Field label={t(`settings.two_factor.${method === 'totp' ? 'totp_code' : method === 'backup' ? 'backup_code' : 'recovery_key'}_label`)}>
                    <input
                        type="text"
                        value={code}
                        onChange={(event) => setCode(event.target.value)}
                        className={`input-field ${method === 'totp' ? 'set-otp' : ''}`}
                        inputMode={method === 'totp' ? 'numeric' : undefined}
                        autoComplete={method === 'totp' ? 'one-time-code' : 'off'}
                        placeholder={method === 'totp' ? '000000' : method === 'backup' ? 'ABCD1234' : ''}
                        maxLength={method === 'totp' ? 6 : method === 'backup' ? 8 : undefined}
                        required
                    />
                </Field>
            </FormDialog>

            <ModalDialog
                isOpen={codes.length > 0}
                title={t('settings.two_factor.backup_warning_title')}
                description={t('settings.two_factor.backup_warning_text')}
                widthClassName="max-w-md"
                onClose={closeCodes}
                footer={<button type="button" className="btn-primary" onClick={closeCodes} disabled={!codesSaved}>{t('settings.two_factor.done')}</button>}
            >
                <BackupCodes codes={codes} saved={codesSaved} onSaved={setCodesSaved} warned={codesWarned} />
            </ModalDialog>

            {dialog === 'setup' && (
                <Suspense fallback={<ModalLoading />}>
                    <TwoFactorSetup onClose={() => setDialog('')} onEnabled={() => { void reloadUser(); }} />
                </Suspense>
            )}
            {recoveryKey && (
                <Suspense fallback={<ModalLoading />}>
                    <RecoveryKeyModal
                        recoveryKey={recoveryKey}
                        title={t('auth.recovery_key_modal.settings_title')}
                        subtitle={t('auth.recovery_key_modal.subtitle')}
                        warning={t('auth.recovery_key_modal.warning')}
                        confirmLabel={t('auth.recovery_key_modal.confirm')}
                        onConfirm={() => setRecoveryKey('')}
                    />
                </Suspense>
            )}
        </>
    );
}
