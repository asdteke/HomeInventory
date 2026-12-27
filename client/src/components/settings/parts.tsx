import { useId, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BRAND_KEY, BRAND_NAME } from '../../constants/branding';
import ModalDialog from '../ModalDialog';
import { PremiumCheckbox } from '../PremiumCheckbox';
import type { ToastQueueInput } from '../../hooks/useToastQueue';

export interface SettingsUser {
    id: number;
    username: string;
    email: string;
    role: string;
    active_house_id?: number | null;
}

export interface House {
    id: number;
    name: string;
    is_owner: number;
    member_count: number;
    item_count?: number;
}

export interface Notify {
    show: (toast: ToastQueueInput) => void;
    success: (description: string) => void;
    error: (description: string) => void;
}

interface RowProps {
    title: ReactNode;
    detail?: ReactNode;
    lead?: ReactNode;
    children?: ReactNode;
    className?: string;
}

export function Row({ title, detail, lead, children, className = '' }: RowProps) {
    return (
        <div className={`set-row ${className}`.trim()}>
            {lead}
            <div className="set-row-copy">
                <strong>{title}</strong>
                {detail && <small>{detail}</small>}
            </div>
            {children && <div className="set-row-side">{children}</div>}
        </div>
    );
}

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
    return (
        <label className="field">
            <span className="field-label">{label}</span>
            {children}
            {hint && <span className="field-hint">{hint}</span>}
        </label>
    );
}

/** Onay kutulu satır: başlık ve gerekiyorsa sonucu. */
export function CheckLine({ checked, onChange, title, detail }: { checked: boolean; onChange: (checked: boolean) => void; title: ReactNode; detail?: ReactNode }) {
    return (
        <label className="set-check">
            <PremiumCheckbox checked={checked} onChange={(event) => onChange(event.target.checked)} />
            <span>{title}{detail && <small>{detail}</small>}</span>
        </label>
    );
}

export function ErrorLine({ children }: { children?: ReactNode }) {
    return children ? <p role="alert" className="notice is-danger">{children}</p> : null;
}

export function ModalLoading() {
    return <div className="dialog-scrim" role="status"><span className="spinner" /></div>;
}

interface FormDialogProps {
    isOpen: boolean;
    title: ReactNode;
    description?: ReactNode;
    error?: ReactNode;
    submitLabel: ReactNode;
    busy?: boolean;
    submitDisabled?: boolean;
    danger?: boolean;
    onClose: () => void;
    onSubmit: (event: FormEvent) => void;
    children: ReactNode;
}

export function FormDialog({ isOpen, title, description, error, submitLabel, busy = false, submitDisabled = false, danger = false, onClose, onSubmit, children }: FormDialogProps) {
    const { t } = useTranslation();
    const formId = useId();
    const close = () => { if (!busy) onClose(); };
    return (
        <ModalDialog
            isOpen={isOpen}
            title={title}
            description={description}
            tone={danger ? 'danger' : 'default'}
            widthClassName="max-w-md"
            onClose={close}
            footer={(
                <>
                    <button type="button" className="btn-secondary" onClick={close} disabled={busy}>{t('common.cancel')}</button>
                    <button type="submit" form={formId} className={danger ? 'btn-danger' : 'btn-primary'} disabled={busy || submitDisabled}>{submitLabel}</button>
                </>
            )}
        >
            <form id={formId} onSubmit={onSubmit} className="grid gap-4">
                <ErrorLine>{error}</ErrorLine>
                {children}
            </form>
        </ModalDialog>
    );
}

function downloadBackupCodes(codes: string[]) {
    const content = [
        `${BRAND_NAME} - 2FA Backup Codes`,
        '================================',
        `Generated: ${new Date().toISOString()}`,
        '',
        'Keep these codes safe. Each code can only be used once.',
        '',
        ...codes.map((code, index) => `${index + 1}. ${code}`),
        '',
        'If you lose access to your authenticator app,',
        'use one of these codes to log in.'
    ].join('\n');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${BRAND_KEY}-2fa-backup-codes-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

/** Kodlar bir kez gösterilir: kaydedildiği işaretlenmeden pencere kapanmaz. */
export function BackupCodes({ codes, saved, onSaved, warned }: { codes: string[]; saved: boolean; onSaved: (saved: boolean) => void; warned: boolean }) {
    const { t } = useTranslation();
    return (
        <div className="grid gap-4">
            {warned && !saved && <p role="alert" className="notice is-warning">{t('settings.two_factor.confirm_saved_first', { defaultValue: 'Confirm that you saved the codes before closing.' })}</p>}
            <ul className="set-codes">{codes.map((code) => <li key={code}>{code}</li>)}</ul>
            <button type="button" className="btn-secondary" onClick={() => downloadBackupCodes(codes)}>{t('settings.two_factor.download_codes')}</button>
            <CheckLine checked={saved} onChange={onSaved} title={t('settings.two_factor.backup_acknowledge')} />
        </div>
    );
}
