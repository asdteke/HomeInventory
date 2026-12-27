import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Pencil, Trash2 } from 'lucide-react';
import IconActionButton from './IconActionButton';
import { Field, FormDialog, Row } from './settings/parts';
import {
    PasskeyListResponse,
    PasskeySummary,
    addPasskey,
    isPasskeyCancellation,
    listPasskeys,
    removePasskey,
    renamePasskey
} from '../utils/passkeys';

interface PasskeySettingsProps {
    totpEnabled: boolean;
    onSuccess: (message: string) => void;
    onError: (message: string) => void;
}

type PendingAction = { type: 'add' } | { type: 'remove'; passkey: PasskeySummary };

function defaultPasskeyName() {
    const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
    if (/iPhone/i.test(agent)) return 'iPhone';
    if (/iPad/i.test(agent)) return 'iPad';
    if (/Android/i.test(agent)) return 'Android';
    if (/Macintosh|Mac OS X/i.test(agent)) return 'Mac';
    if (/Windows/i.test(agent)) return 'Windows';
    if (/Linux/i.test(agent)) return 'Linux';
    return 'Passkey';
}

export default function PasskeySettings({ totpEnabled, onSuccess, onError }: PasskeySettingsProps) {
    const { t, i18n } = useTranslation();
    const [state, setState] = useState<PasskeyListResponse | null>(null);
    const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
    const [password, setPassword] = useState('');
    const [totpCode, setTotpCode] = useState('');
    const [name, setName] = useState('');
    const [dialogError, setDialogError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [renamingId, setRenamingId] = useState<number | null>(null);
    const [renameValue, setRenameValue] = useState('');

    const load = useCallback(async () => {
        try {
            setState(await listPasskeys());
        } catch {
            setState(null);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    if (!state || !state.enabled) {
        return null;
    }

    const formatDate = (value: string | null) => {
        if (!value) return null;
        const date = new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`);
        if (Number.isNaN(date.getTime())) return null;
        return date.toLocaleDateString(i18n.resolvedLanguage || i18n.language, { year: 'numeric', month: 'short', day: 'numeric' });
    };

    const openDialog = (action: PendingAction) => {
        setPendingAction(action);
        setPassword('');
        setTotpCode('');
        setDialogError('');
        setName(action.type === 'add' ? defaultPasskeyName() : '');
    };

    const closeDialog = () => {
        if (!submitting) setPendingAction(null);
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (!pendingAction) return;
        setSubmitting(true);
        setDialogError('');
        const reauthentication = { password, ...(totpEnabled ? { totpCode } : {}) };

        try {
            if (pendingAction.type === 'add') {
                const passkeys = await addPasskey(name, reauthentication);
                setState((current) => current && { ...current, passkeys });
                onSuccess(t('passkeys.added'));
            } else {
                const passkeys = await removePasskey(pendingAction.passkey.id, reauthentication);
                setState((current) => current && { ...current, passkeys });
                onSuccess(t('passkeys.removed'));
            }
            setPendingAction(null);
        } catch (err: any) {
            if (isPasskeyCancellation(err)) {
                setDialogError(t('passkeys.create_cancelled'));
            } else {
                setDialogError(err.response?.data?.error || t('passkeys.action_failed'));
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleRename = async (passkey: PasskeySummary) => {
        try {
            const passkeys = await renamePasskey(passkey.id, renameValue);
            setState((current) => current && { ...current, passkeys });
            setRenamingId(null);
        } catch (err: any) {
            onError(err.response?.data?.error || t('passkeys.action_failed'));
        }
    };

    const unavailableMessage = state.available ? null : t(`passkeys.unavailable.${state.reason || 'unknown_origin'}`, {
        defaultValue: t('passkeys.unavailable.unknown_origin')
    });

    return (
        <section>
            <h3>{t('passkeys.title')}</h3>
            {state.passkeys.length === 0 && !unavailableMessage && <p className="set-note">{t('passkeys.description')}</p>}
            {unavailableMessage && <p className="set-note">{unavailableMessage}</p>}

            {state.passkeys.map((passkey) => {
                if (renamingId === passkey.id) {
                    return (
                        <form
                            key={passkey.id}
                            className="set-row"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void handleRename(passkey);
                            }}
                        >
                            <input
                                value={renameValue}
                                onChange={(event) => setRenameValue(event.target.value)}
                                maxLength={64}
                                className="input-field min-w-0 flex-1 basis-48"
                                aria-label={t('passkeys.name_label')}
                                autoFocus
                            />
                            <div className="set-row-side">
                                <button type="button" className="btn-ghost btn-sm" onClick={() => setRenamingId(null)}>{t('common.cancel')}</button>
                                <button type="submit" className="btn-primary btn-sm">{t('common.save')}</button>
                            </div>
                        </form>
                    );
                }
                const createdAt = formatDate(passkey.createdAt);
                const lastUsedAt = formatDate(passkey.lastUsedAt);
                return (
                    <Row
                        key={passkey.id}
                        title={passkey.name}
                        detail={(
                            <>
                                {[
                                    createdAt && t('passkeys.created_on', { date: createdAt }),
                                    lastUsedAt ? t('passkeys.last_used_on', { date: lastUsedAt }) : t('passkeys.never_used'),
                                    passkey.backedUp && t('passkeys.synced')
                                ].filter(Boolean).join(', ')}
                                {!passkey.usableHere && <span className="is-warn block">{t('passkeys.other_address', { address: passkey.rpId })}</span>}
                            </>
                        )}
                    >
                        <IconActionButton
                            label={t('passkeys.rename')}
                            icon={Pencil}
                            onClick={() => {
                                setRenamingId(passkey.id);
                                setRenameValue(passkey.name);
                            }}
                        />
                        <IconActionButton label={t('passkeys.remove')} icon={Trash2} tone="danger" onClick={() => openDialog({ type: 'remove', passkey })} />
                    </Row>
                );
            })}

            {state.available && (
                <div className="set-acts">
                    <button type="button" className="btn-secondary" onClick={() => openDialog({ type: 'add' })}>{t('passkeys.add')}</button>
                </div>
            )}

            <FormDialog
                isOpen={Boolean(pendingAction)}
                title={pendingAction?.type === 'remove' ? t('passkeys.remove_title') : t('passkeys.add_title')}
                description={pendingAction?.type === 'remove' ? t('passkeys.remove_description', { name: pendingAction.passkey.name }) : t('passkeys.confirm_identity')}
                error={dialogError}
                submitLabel={pendingAction?.type === 'remove' ? t('passkeys.remove_confirm') : t('passkeys.add_confirm')}
                busy={submitting}
                danger={pendingAction?.type === 'remove'}
                onClose={closeDialog}
                onSubmit={handleSubmit}
            >
                {pendingAction?.type === 'add' && (
                    <Field label={t('passkeys.name_label')}>
                        <input value={name} onChange={(event) => setName(event.target.value)} maxLength={64} className="input-field" />
                    </Field>
                )}
                <Field label={t('settings.two_factor.password_label')}>
                    <input autoFocus type="password" value={password} onChange={(event) => setPassword(event.target.value)} className="input-field" autoComplete="current-password" required />
                </Field>
                {totpEnabled && (
                    <Field label={t('settings.two_factor.totp_code_label')}>
                        <input
                            type="text"
                            value={totpCode}
                            onChange={(event) => setTotpCode(event.target.value)}
                            className="input-field set-otp"
                            inputMode="numeric"
                            autoComplete="one-time-code"
                            maxLength={8}
                            required
                        />
                    </Field>
                )}
            </FormDialog>
        </section>
    );
}
