import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import FloatingToast from './FloatingToast';
import { copyTextToClipboard } from '../utils/clipboard';
import { ASSET_VERSION, QR_LOGO_PATH, SITE_URL } from '../constants/branding';

const QR_LOGO_ASSET = `${QR_LOGO_PATH}?v=${ASSET_VERSION}`;

function slugifyFilePart(value: string | number | undefined) {
    return String(value || '')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 48);
}

function isLocalhostLike(value: string | undefined) {
    if (!value) {
        return true;
    }

    try {
        const hostname = new URL(value).hostname;
        return hostname === 'localhost'
            || hostname === '127.0.0.1'
            || hostname === '0.0.0.0'
            || hostname === '::1'
            || hostname.endsWith('.localhost');
    } catch {
        return true;
    }
}

function getPreferredPublicOrigin(): string {
    if (typeof window !== 'undefined' && window.location?.origin && !isLocalhostLike(window.location.origin)) {
        return window.location.origin;
    }

    if (!isLocalhostLike(SITE_URL)) {
        return SITE_URL;
    }

    if (typeof window !== 'undefined' && window.location?.origin) {
        return window.location.origin;
    }

    return SITE_URL;
}

export interface ItemQRCodeProps {
    itemId: string | number;
    size?: number;
}

export default function ItemQRCode({ itemId, size = 280 }: ItemQRCodeProps) {
    const { t } = useTranslation();
    const qrRuntimePromiseRef = useRef<Promise<any> | null>(null);
    const linkPreviewRef = useRef<HTMLDivElement>(null);
    const [copied, setCopied] = useState<boolean>(false);
    const [copyFallbackVisible, setCopyFallbackVisible] = useState<boolean>(false);
    const [toast, setToast] = useState<{ title: string; description: string; tone?: 'success' | 'danger' | 'warning' } | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [qrError, setQrError] = useState<string>('');
    const [qrMarkup, setQrMarkup] = useState<string>('');
    const [logoDataUrl, setLogoDataUrl] = useState<string>('');
    const [publicOrigin, setPublicOrigin] = useState<string>(() => getPreferredPublicOrigin());
    const qrRenderSize = useMemo(() => Math.min(Math.max(size + 70, 330), 380), [size]);
    const itemUrl = useMemo(() => {
        if (!itemId || !publicOrigin) {
            return '';
        }

        return new URL(`/items/${itemId}`, publicOrigin).toString();
    }, [itemId, publicOrigin]);

    useEffect(() => {
        let cancelled = false;

        if (typeof window === 'undefined') {
            return undefined;
        }

        const loadLogo = async () => {
            try {
                const response = await fetch(QR_LOGO_ASSET);
                if (!response.ok) {
                    throw new Error(`QR logo asset returned ${response.status}`);
                }
                const blob = await response.blob();

                if (cancelled) {
                    return;
                }

                const reader = new FileReader();
                reader.onloadend = () => {
                    if (!cancelled && typeof reader.result === 'string') {
                        setLogoDataUrl(reader.result);
                    }
                };
                reader.readAsDataURL(blob);
            } catch (error) {
                console.error('Logo asset could not be loaded for QR badge:', error);
            }
        };

        loadLogo();

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        const resolveReachableOrigin = async () => {
            const preferredOrigin = getPreferredPublicOrigin();
            setPublicOrigin(preferredOrigin);

            if (!isLocalhostLike(preferredOrigin)) {
                return;
            }

            try {
                const response = await fetch('/api/server-info');
                if (!response.ok) {
                    return;
                }

                const payload = await response.json();
                const reachableOrigin = String(payload?.frontendUrl || '').trim();

                if (!cancelled && reachableOrigin && !isLocalhostLike(reachableOrigin)) {
                    setPublicOrigin(reachableOrigin);
                }
            } catch (error) {
                console.error('Public QR origin could not be resolved from server info:', error);
            }
        };

        resolveReachableOrigin();

        return () => {
            cancelled = true;
        };
    }, []);

    useEffect(() => {
        let cancelled = false;

        const renderQrCode = async () => {
            if (!itemUrl) {
                setLoading(false);
                return;
            }

            setLoading(true);
            setQrError('');
            setQrMarkup('');

            try {
                if (!qrRuntimePromiseRef.current) {
                    qrRuntimePromiseRef.current = import('../utils/itemQrRuntime');
                }

                const { generateItemQrMarkup } = await qrRuntimePromiseRef.current;
                const markup = generateItemQrMarkup(itemUrl, {
                    width: qrRenderSize,
                    logoDataUrl
                });

                if (!cancelled) {
                    setQrMarkup(markup);
                }
            } catch (error) {
                if (!cancelled) {
                    console.error('QR Code error:', error);
                    setQrError(t('item_qr.render_error', { defaultValue: 'The QR code could not be generated right now.' }));
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        renderQrCode();

        return () => {
            cancelled = true;
        };
    }, [itemUrl, logoDataUrl, qrRenderSize, t]);

    const handleCopyUrl = async () => {
        try {
            await copyTextToClipboard(itemUrl);
            setCopied(true);
            setCopyFallbackVisible(false);
            window.setTimeout(() => setCopied(false), 2000);
            setToast({
                title: t('item_qr.copy_success_title', { defaultValue: 'QR link copied' }),
                description: t('item_qr.copy_success_body', { defaultValue: 'The item edit link is ready to share when you need it.' })
            });
        } catch {
            setCopied(false);
            setCopyFallbackVisible(true);
            window.setTimeout(() => {
                linkPreviewRef.current?.focus();
                const selection = window.getSelection?.();
                if (!selection || !linkPreviewRef.current) {
                    return;
                }
                const range = document.createRange();
                range.selectNodeContents(linkPreviewRef.current);
                selection.removeAllRanges();
                selection.addRange(range);
            }, 0);
            setToast({
                tone: 'danger',
                title: t('item_qr.copy_error_title', { defaultValue: 'Bağlantı otomatik kopyalanamadı' }),
                description: t('item_qr.copy_error', { defaultValue: 'Bağlantıyı elle kopyalayabilirsiniz.' })
            });
        }
    };

    const handleDownloadQr = () => {
        if (!qrMarkup) {
            return;
        }

        const link = document.createElement('a');
        const safeSlug = slugifyFilePart(itemId) || 'item';
        const blob = new Blob([qrMarkup], { type: 'image/svg+xml;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        link.download = `${safeSlug}-${itemId}.svg`;
        link.href = blobUrl;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 0);

        setToast({
            title: t('item_qr.download_success_title', { defaultValue: 'QR downloaded' }),
            description: t('item_qr.download_success_body', { defaultValue: 'The QR image was saved with a share-friendly filename.' })
        });
    };

    if (!itemId) return null;

    return (
        <div className="item-qr">
            {/* Kod koyu temada da beyaz zeminde durur; yoksa okunmaz. */}
            <div className="item-qr-code">
                {loading
                    ? <span className="spinner" role="status" aria-label={t('item_qr.loading')} />
                    : qrError
                        ? <p role="alert">{qrError}</p>
                        : <div dangerouslySetInnerHTML={{ __html: qrMarkup }} />}
            </div>

            <div
                ref={linkPreviewRef}
                role="textbox"
                tabIndex={0}
                aria-readonly="true"
                aria-label={t('item_qr.link_preview_aria', { defaultValue: 'Preview of the direct item link' })}
                className="item-qr-link"
            >
                {itemUrl || t('item_qr.url_loading', { defaultValue: 'Loading URL...' })}
            </div>
            {copyFallbackVisible && (
                <p className="field-hint" role="status">
                    {t('item_qr.copy_manual_help', { defaultValue: 'Tarayıcı otomatik kopyalamaya izin vermedi. Bağlantı seçildi; elle kopyalayabilirsiniz.' })}
                </p>
            )}

            <div className="item-acts mt-0! w-full">
                <button type="button" onClick={handleDownloadQr} aria-label={t('item_qr.download_aria', { defaultValue: 'Download QR code' })} disabled={loading || Boolean(qrError)} className="btn-primary">
                    {t('item_qr.download')}
                </button>
                <button type="button" onClick={handleCopyUrl} aria-label={t('item_qr.copy_url_aria', { defaultValue: 'Copy item link' })} disabled={!itemUrl || loading || Boolean(qrError)} className="btn-secondary">
                    {copied ? t('item_qr.copied') : t('item_qr.copy_url_safe', { defaultValue: 'Copy link' })}
                </button>
            </div>

            <FloatingToast
                open={Boolean(toast)}
                title={toast?.title}
                description={toast?.description}
                tone={toast?.tone}
                onClose={() => setToast(null)}
            />
        </div>
    );
}
