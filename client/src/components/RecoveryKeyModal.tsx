import * as React from 'react';
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { copyTextToClipboard } from '../utils/clipboard';

export interface RecoveryKeyModalProps {
    recoveryKey: string;
    title: string;
    subtitle: string;
    warning: string;
    confirmLabel: string;
    onConfirm?: () => void;
    onClose?: () => void;
    closeLabel?: string;
}

/** Anahtar bir kez gösterildiği için Escape ya da dışarı tıklama pencereyi kapatmaz. */
export default function RecoveryKeyModal({
    recoveryKey,
    title,
    subtitle,
    warning,
    confirmLabel,
    onConfirm,
    onClose,
    closeLabel
}: RecoveryKeyModalProps) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const titleId = React.useId();
    const descriptionId = React.useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    useDialogFocus(dialogRef);
    const closeModal = onClose || onConfirm;

    const handleCopy = async () => {
        try {
            await copyTextToClipboard(recoveryKey);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            console.error('Recovery key copy failed:', error);
        }
    };

    return createPortal(
        <div className="dialog-scrim">
            <div
                ref={dialogRef}
                className="dialog secret-dialog max-w-md"
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                tabIndex={-1}
            >
                <header className="dialog-head">
                    <div>
                        <h2 id={titleId}>{title}</h2>
                        <p id={descriptionId}>{subtitle}</p>
                    </div>
                    {closeModal && (
                        <button type="button" onClick={closeModal} className="icon-btn" aria-label={closeLabel || confirmLabel} title={closeLabel || confirmLabel}>
                            <X aria-hidden="true" />
                        </button>
                    )}
                </header>
                <div className="dialog-body">
                    <code className="secret-key" aria-label={t('auth.recovery_key_modal.key_label')}>{recoveryKey}</code>
                    <div className="notice is-warning"><p>{warning}</p></div>
                </div>
                <footer className="dialog-foot">
                    <button type="button" onClick={handleCopy} className="btn-secondary">
                        <span aria-live="polite">{copied ? t('auth.recovery_key_modal.copied') : t('common.copy')}</span>
                    </button>
                    <button type="button" onClick={onConfirm} className="btn-primary">{confirmLabel}</button>
                </footer>
            </div>
        </div>,
        document.body
    );
}
