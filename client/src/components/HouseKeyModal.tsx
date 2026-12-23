import * as React from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import ModalDialog from './ModalDialog';
import { copyTextToClipboard } from '../utils/clipboard';

export interface HouseKeyModalProps {
    houseKey: string;
    title: string;
    subtitle: string;
    warning: string;
    confirmLabel: string;
    onConfirm?: () => void;
    onCopied?: () => void;
}

export default function HouseKeyModal({
    houseKey,
    title,
    subtitle,
    warning,
    confirmLabel,
    onConfirm,
    onCopied
}: HouseKeyModalProps) {
    const { t } = useTranslation();
    const [copied, setCopied] = useState(false);
    const handleCopy = async () => {
        try {
            await copyTextToClipboard(houseKey);
            setCopied(true);
            onCopied?.();
            setTimeout(() => setCopied(false), 2000);
        } catch (error) {
            console.error('House key copy failed:', error);
        }
    };

    return (
        <ModalDialog
            isOpen
            title={title}
            description={subtitle}
            onClose={onConfirm}
            widthClassName="max-w-md"
            footer={(
                <>
                    <button type="button" onClick={handleCopy} className="btn-secondary secret-copy">
                        <span aria-live="polite">{copied ? t('auth.register.modals.key_created.copied') : t('common.copy')}</span>
                    </button>
                    <button type="button" onClick={onConfirm} className="btn-primary">{confirmLabel}</button>
                </>
            )}
        >
            <code className="secret-key" aria-label={t('auth.register.modals.key_created.key_label')}>{houseKey}</code>
            <div className="notice is-warning"><p>{warning}</p></div>
        </ModalDialog>
    );
}
