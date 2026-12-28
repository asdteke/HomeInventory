import { useState } from 'react';
import { Printer } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { isLauncherShell } from '../utils/launcherShell';
import { copyTextToClipboard } from '../utils/clipboard';

interface PrintButtonProps {
    className?: string;
}

/**
 * Older launcher app windows open no print dialog. There, tell the user how to
 * print from a browser instead of failing silently.
 */
export default function PrintButton({ className = 'btn-primary' }: PrintButtonProps) {
    const { t } = useTranslation();
    const [showFallback, setShowFallback] = useState(false);
    const [copied, setCopied] = useState(false);

    const handlePrint = () => {
        try {
            window.print();
        } catch {
            // Fall through to the browser hint below.
        }
        // Since version 2 the launcher opens the system print dialog itself.
        if (isLauncherShell() && (window.__HOMEINVENTORY_LAUNCHER_SHELL__?.version ?? 1) < 2) {
            setShowFallback(true);
        }
    };

    const copyLink = async () => {
        try {
            await copyTextToClipboard(window.location.href);
            setCopied(true);
        } catch {
            setCopied(false);
        }
    };

    return (
        <>
            <button type="button" onClick={handlePrint} className={`${className} print:hidden`}>
                <Printer />
                {t('common.print', { defaultValue: 'Print' })}
            </button>
            {showFallback && (
                <div role="status" className="notice print-hint print:hidden">
                    <p className="flex-1">
                        {t('common.print_launcher_hint', {
                            defaultValue: 'No print dialog opened? The app window may not support printing. Copy this page link and open it in your browser to print or save as PDF.'
                        })}
                    </p>
                    <button type="button" className="text-link shrink-0" onClick={copyLink}>
                        {copied
                            ? t('common.copied', { defaultValue: 'Copied' })
                            : t('common.print_copy_link', { defaultValue: 'Copy link' })}
                    </button>
                </div>
            )}
        </>
    );
}
