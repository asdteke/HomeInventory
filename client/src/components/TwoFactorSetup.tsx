import { useEffect, useId, useState, type FormEvent } from 'react';
import axios from 'axios';
import QRCode from 'qrcode';
import { useTranslation } from 'react-i18next';
import { copyTextToClipboard } from '../utils/clipboard';
import ModalDialog from './ModalDialog';
import { LoadingState } from './ProductUI';
import { BackupCodes, ErrorLine, Field } from './settings/parts';

export interface TwoFactorSetupProps {
    onClose: () => void;
    onEnabled?: () => void;
}

type SetupStep = 'loading' | 'failed' | 'qr' | 'verify' | 'backup';

export default function TwoFactorSetup({ onClose, onEnabled }: TwoFactorSetupProps) {
    const { t } = useTranslation();
    const formId = useId();
    const [step, setStep] = useState<SetupStep>('loading');
    const [secret, setSecret] = useState('');
    const [qrDataUrl, setQrDataUrl] = useState('');
    const [verifyCode, setVerifyCode] = useState('');
    const [backupCodes, setBackupCodes] = useState<string[]>([]);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [copied, setCopied] = useState(false);
    const [saved, setSaved] = useState(false);
    const [warned, setWarned] = useState(false);

    useEffect(() => {
        const start = async () => {
            try {
                const { data } = await axios.post('/api/auth/2fa/setup');
                setSecret(data.secret);
                setQrDataUrl(await QRCode.toDataURL(data.otpauthUrl, { width: 400, margin: 1, color: { dark: '#0b0b0c', light: '#ffffff' } }));
                setStep('qr');
            } catch (err: any) {
                setError(err.response?.data?.error || t('settings.two_factor.setup_error'));
                setStep('failed');
            }
        };
        void start();
    }, []);

    const verify = async (event: FormEvent) => {
        event.preventDefault();
        setError('');
        setBusy(true);
        try {
            const { data } = await axios.post('/api/auth/2fa/verify-setup', { token: verifyCode });
            setBackupCodes(data.backupCodes || []);
            setStep('backup');
        } catch (err: any) {
            setError(err.response?.data?.error || t('settings.two_factor.verify_error'));
        } finally {
            setBusy(false);
        }
    };

    const copySecret = () => {
        copyTextToClipboard(secret).then(() => {
            setCopied(true);
            window.setTimeout(() => setCopied(false), 2000);
        }).catch((err) => console.error('Secret copy failed:', err));
    };

    const close = () => {
        if (busy) return;
        if (step !== 'backup') {
            onClose();
        } else if (saved) {
            onEnabled?.();
            onClose();
        } else {
            setWarned(true);
        }
    };

    const description = {
        loading: undefined,
        failed: undefined,
        qr: t('settings.two_factor.scan_instruction'),
        verify: t('settings.two_factor.verify_instruction'),
        backup: t('settings.two_factor.backup_warning_text')
    }[step];

    const footer = {
        loading: undefined,
        failed: <button type="button" className="btn-secondary" onClick={close}>{t('common.close')}</button>,
        qr: <button type="button" className="btn-primary" onClick={() => setStep('verify')}>{t('settings.two_factor.next')}</button>,
        verify: (
            <>
                <button type="button" className="btn-secondary" onClick={() => { setError(''); setStep('qr'); }} disabled={busy}>{t('settings.two_factor.back')}</button>
                <button type="submit" form={formId} className="btn-primary" disabled={busy || verifyCode.length < 6}>{t('settings.two_factor.activate')}</button>
            </>
        ),
        backup: <button type="button" className="btn-primary" onClick={close} disabled={!saved}>{t('settings.two_factor.done')}</button>
    }[step];

    return (
        <ModalDialog
            isOpen
            title={t(step === 'backup' ? 'settings.two_factor.backup_warning_title' : 'settings.two_factor.setup_title')}
            description={description}
            widthClassName="max-w-md"
            onClose={close}
            footer={footer}
        >
            {step === 'loading' && <LoadingState title={t('settings.two_factor.preparing_setup')} />}
            {step === 'failed' && <ErrorLine>{error}</ErrorLine>}
            {step === 'qr' && (
                <div className="grid gap-4">
                    <img src={qrDataUrl} alt="QR" className="set-qr" />
                    <div>
                        <p className="field-hint">{t('settings.two_factor.manual_entry')}</p>
                        <div className="set-secret">
                            <code>{secret}</code>
                            <button type="button" className="btn-secondary btn-sm" onClick={copySecret} aria-label={t('settings.two_factor.copy_secret')}>
                                <span aria-live="polite">{copied ? t('common.copied') : t('common.copy')}</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
            {step === 'verify' && (
                <form id={formId} onSubmit={verify} className="grid gap-4">
                    <ErrorLine>{error}</ErrorLine>
                    <Field label={t('settings.two_factor.code_label')}>
                        <input
                            autoFocus
                            type="text"
                            inputMode="numeric"
                            value={verifyCode}
                            onChange={(event) => setVerifyCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                            className="input-field set-otp"
                            placeholder="000000"
                            maxLength={6}
                            autoComplete="one-time-code"
                            required
                        />
                    </Field>
                </form>
            )}
            {step === 'backup' && <BackupCodes codes={backupCodes} saved={saved} onSaved={setSaved} warned={warned} />}
        </ModalDialog>
    );
}
