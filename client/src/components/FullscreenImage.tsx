import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import SecureImage from './SecureImage';
import { useBackToClose } from '../hooks/useBackToClose';
import { glass } from '../lib/glass';

interface FullscreenImageProps {
    src: string;
    alt: string;
    secure?: boolean;
    children: React.ReactNode;
    className?: string;
}

export default function FullscreenImage({
    src,
    alt,
    secure = false,
    children,
    className = ''
}: FullscreenImageProps) {
    const { t } = useTranslation();
    const closeButtonRef = useRef<HTMLButtonElement>(null);
    const dialogRef = useRef<HTMLDivElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const previousFocusRef = useRef<HTMLElement | null>(null);
    const [open, setOpen] = useState(false);
    const [zoom, setZoom] = useState(1);
    const openLabel = t('vault.photo.open_full_action', { defaultValue: 'Open full size' });

    const close = () => {
        setOpen(false);
        setZoom(1);
    };
    useBackToClose(close, open);

    useEffect(() => {
        if (!open) {
            return undefined;
        }

        const previousOverflow = document.body.style.overflow;
        previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                // Altta açık bir pencere varsa o açık kalsın.
                event.preventDefault();
                close();
                return;
            }

            if (event.key === 'Tab' && dialogRef.current) {
                const controls = Array.from(dialogRef.current.querySelectorAll<HTMLElement>('button:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'));
                const firstControl = controls[0];
                const lastControl = controls.at(-1);

                if (!firstControl || !lastControl) {
                    event.preventDefault();
                    return;
                }

                if (event.shiftKey && document.activeElement === firstControl) {
                    event.preventDefault();
                    lastControl.focus();
                } else if (!event.shiftKey && document.activeElement === lastControl) {
                    event.preventDefault();
                    firstControl.focus();
                }
            }
        };

        document.body.style.overflow = 'hidden';
        document.addEventListener('keydown', handleKeyDown, true);
        closeButtonRef.current?.focus();

        return () => {
            document.body.style.overflow = previousOverflow;
            document.removeEventListener('keydown', handleKeyDown, true);
            previousFocusRef.current?.focus();
            previousFocusRef.current = null;
        };
    }, [open]);

    useEffect(() => {
        close();
    }, [src]);

    // Büyüyünce fotoğrafın ortası görünür kalır; kalanı kaydırılarak gezilir.
    useEffect(() => {
        const stage = stageRef.current;
        if (!stage) return;
        stage.scrollLeft = (stage.scrollWidth - stage.clientWidth) / 2;
        stage.scrollTop = (stage.scrollHeight - stage.clientHeight) / 2;
    }, [zoom]);

    return (
        <>
            <button type="button" onClick={() => setOpen(true)} className={`zoomable ${className}`.trim()} aria-label={openLabel}>
                {children}
            </button>

            {open && createPortal(
                <div ref={dialogRef} className="viewer dark" role="dialog" aria-modal="true" aria-label={alt}>
                    <div ref={stageRef} className="viewer-stage" onClick={(event) => { if (!(event.target instanceof HTMLImageElement)) close(); }}>
                        <div className="viewer-media" style={{ width: `${zoom * 100}%`, height: `${zoom * 100}%` }}>
                            {secure
                                ? <SecureImage src={src} alt={alt} fallback={<span className="spinner" />} />
                                : <img src={src} alt={alt} />}
                        </div>
                    </div>
                    <button ref={closeButtonRef} type="button" onClick={close} className="round glass viewer-close" aria-label={t('common.close')}><X /></button>
                    <div className="viewer-tools glass" ref={glass}>
                        <button type="button" onClick={() => setZoom((value) => Math.max(1, value - 0.5))} disabled={zoom <= 1} className="round" aria-label={t('common.zoom_out')}><ZoomOut /></button>
                        <button type="button" onClick={() => setZoom(1)} disabled={zoom === 1} className="round" aria-label={t('common.reset')}><RotateCcw /></button>
                        <button type="button" onClick={() => setZoom((value) => Math.min(3, value + 0.5))} disabled={zoom >= 3} className="round" aria-label={t('common.zoom_in')}><ZoomIn /></button>
                    </div>
                </div>,
                document.body
            )}
        </>
    );
}
