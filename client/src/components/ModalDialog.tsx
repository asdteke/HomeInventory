import * as React from 'react';
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import SheetGrip from './SheetGrip';

let bodyScrollLockCount = 0;
let bodyOverflowBeforeLock = '';

function lockBodyScroll() {
    if (bodyScrollLockCount === 0) {
        bodyOverflowBeforeLock = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
    }

    bodyScrollLockCount += 1;

    return () => {
        bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);

        if (bodyScrollLockCount === 0) {
            document.body.style.overflow = bodyOverflowBeforeLock;
            bodyOverflowBeforeLock = '';
        }
    };
}

export interface ModalDialogProps {
    isOpen: boolean;
    title: React.ReactNode;
    description?: React.ReactNode;
    children?: React.ReactNode;
    footer?: React.ReactNode;
    onClose?: () => void;
    icon?: React.ComponentType<{ className?: string }>;
    tone?: 'default' | 'warning' | 'danger';
    widthClassName?: string;
    closeLabel?: string;
}

export default function ModalDialog({
    isOpen,
    title,
    description,
    children,
    footer,
    onClose,
    icon: Icon,
    tone = 'default',
    widthClassName = 'max-w-lg',
    closeLabel
}: ModalDialogProps) {
    const { t } = useTranslation();
    const titleId = useId();
    const descriptionId = useId();
    const dialogRef = useRef<HTMLDivElement>(null);
    const hasBody = React.Children.toArray(children).length > 0;
    const resolvedCloseLabel = closeLabel || t('common.close', { defaultValue: 'Kapat' });

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        const handleEscape = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !event.defaultPrevented) {
                onClose?.();
            }
        };

        const unlockBodyScroll = lockBodyScroll();
        document.addEventListener('keydown', handleEscape);

        return () => {
            document.removeEventListener('keydown', handleEscape);
            unlockBodyScroll();
        };
    }, [isOpen, onClose]);

    // Odak pencereye girer, Tab ile dışarı kaçmaz, kapanınca eski yerine döner.
    useEffect(() => {
        if (!isOpen) return undefined;
        const previous = document.activeElement as HTMLElement | null;
        const dialog = dialogRef.current;
        if (dialog && !dialog.contains(document.activeElement)) dialog.focus({ preventScroll: true });

        const trap = (event: KeyboardEvent) => {
            if (event.key !== 'Tab' || !dialog) return;
            const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(
                'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])'
            )).filter((element) => element.offsetParent !== null);
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        dialog?.addEventListener('keydown', trap);
        return () => {
            dialog?.removeEventListener('keydown', trap);
            previous?.focus?.({ preventScroll: true });
        };
    }, [isOpen]);

    if (!isOpen || typeof document === 'undefined') {
        return null;
    }

    return createPortal(
        <div
            className="dialog-scrim"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose?.();
            }}
        >
            <div
                ref={dialogRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={description ? descriptionId : undefined}
                tabIndex={-1}
                className={`dialog ${widthClassName}`.trim()}
                data-tone={tone}
            >
                <SheetGrip onClose={onClose} />
                <header className="dialog-head">
                    <div>
                        <h2 id={titleId} className="flex items-center gap-2.5">
                            {Icon && <Icon className="h-5 w-5 shrink-0 text-(--hi-text-muted)" />}
                            {title}
                        </h2>
                        {description && <p id={descriptionId}>{description}</p>}
                    </div>
                    <button type="button" onClick={() => onClose?.()} aria-label={resolvedCloseLabel} className="icon-btn">
                        <X aria-hidden="true" />
                    </button>
                </header>
                {hasBody && <div className="dialog-body">{children}</div>}
                {footer && <footer className={`dialog-foot ${hasBody ? '' : 'mt-5'}`}>{footer}</footer>}
            </div>
        </div>,
        document.body
    );
}

export interface ConfirmDialogProps {
    isOpen: boolean;
    title: React.ReactNode;
    description?: React.ReactNode;
    children?: React.ReactNode;
    confirmLabel: React.ReactNode;
    cancelLabel?: string;
    onClose?: () => void;
    onConfirm?: () => void;
    confirming?: boolean;
    confirmDisabled?: boolean;
    confirmButtonClassName?: string;
    tone?: 'default' | 'warning' | 'danger';
    icon?: React.ComponentType<{ className?: string }>;
}

export function ConfirmDialog({
    isOpen,
    title,
    description,
    children,
    confirmLabel,
    cancelLabel,
    onClose,
    onConfirm,
    confirming = false,
    confirmDisabled = false,
    confirmButtonClassName = 'btn-primary',
    tone = 'warning',
    icon
}: ConfirmDialogProps) {
    const { t } = useTranslation();
    const resolvedCancelLabel = cancelLabel || t('common.cancel', { defaultValue: 'İptal' });

    return (
        <ModalDialog
            isOpen={isOpen}
            title={title}
            description={description}
            onClose={onClose}
            tone={tone}
            icon={icon}
            footer={(
                <>
                    <button type="button" onClick={onClose} className="btn-secondary" disabled={confirming}>
                        {resolvedCancelLabel}
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className={`${confirmButtonClassName}`}
                        disabled={confirming || confirmDisabled}
                    >
                        {confirmLabel}
                    </button>
                </>
            )}
        >
            {children}
        </ModalDialog>
    );
}
