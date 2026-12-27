import { useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import BackButton from './BackButton';
import PrintButton from './PrintButton';
import { EmptyState } from './ProductUI';
import { ASSET_VERSION, QR_LOGO_PATH } from '../constants/branding';

const LABEL_LOGO_SRC = `${QR_LOGO_PATH}?v=${ASSET_VERSION}`;
const QR_WIDTH = 154;
const QR_BATCH = 24;

export interface PrintLabel {
    key: string | number;
    /** QR kodunun açacağı adres. */
    target: string;
    /** Etiketin üst satırı: ne etiketi olduğu ve kodu. */
    kind: string;
    code?: string;
    title: string;
    subtitle?: string;
    detail?: string;
    detailIcon?: ComponentType<{ className?: string }>;
}

interface LabelSheetProps {
    title: string;
    labels: PrintLabel[];
    back: string;
    empty: { title: string; description: string; action: ReactNode };
    actions?: ReactNode;
    /** `box`: 90 × 50 mm etiket. `single`: tek kutu etiketi, kâğıt boyu da 90 × 50 mm. */
    size?: 'sheet' | 'box' | 'single';
}

function useQrMarkup(labels: PrintLabel[]) {
    const [markup, setMarkup] = useState<Record<string, string>>({});
    useEffect(() => {
        let active = true;
        const render = async () => {
            const { generateQrMarkup } = await import('../utils/itemQrRuntime');
            const next: Record<string, string> = {};
            for (let index = 0; index < labels.length; index += 1) {
                if (!active) return;
                next[labels[index].key] = generateQrMarkup(labels[index].target, { width: QR_WIDTH, logoDataUrl: LABEL_LOGO_SRC });
                // Uzun listede sayfa donmasın diye ara verilir.
                if ((index + 1) % QR_BATCH === 0) await new Promise<void>((resolve) => { window.setTimeout(resolve, 0); });
            }
            if (active) setMarkup(next);
        };
        render().catch((error) => console.error('Label QR codes could not be rendered:', error));
        return () => { active = false; };
    }, [labels]);
    return markup;
}

/** Yazdırılacak etiket sayfası: ekranda önizleme, kâğıtta yalnız etiketler. */
export default function LabelSheet({ title, labels, back, empty, actions, size = 'sheet' }: LabelSheetProps) {
    const { t } = useTranslation();
    const markup = useQrMarkup(labels);

    return (
        <div className="label-page">
            {size === 'single' && <style>{'@media print { @page { size: 90mm 50mm; margin: 0; } }'}</style>}
            <BackButton fallback={back} />
            <header className="label-head">
                <h1 className="page-title-lg clear-top">{title}</h1>
                {labels.length > 0 && (
                    <div className="page-actions">
                        <PrintButton />
                        {actions}
                    </div>
                )}
            </header>

            {labels.length === 0
                ? <EmptyState title={empty.title} description={empty.description} actions={empty.action} />
                : (
                    <section className={`label-print-grid is-${size}`} aria-label={t('common.record_count', { count: labels.length })}>
                        {labels.map(({ key, kind, code, title: name, subtitle, detail, detailIcon: Icon }) => (
                            <article key={key} className="label-cut-card">
                                <div className="label-cut-header">
                                    <img src={LABEL_LOGO_SRC} alt="" />
                                    <span>{kind}</span>
                                    {code && <span className="code">{code}</span>}
                                </div>
                                <div className="label-cut-body">
                                    <div className="label-qr-box" dangerouslySetInnerHTML={{ __html: markup[key] || '' }} />
                                    <div className="min-w-0">
                                        <h2 className="label-title">{name}</h2>
                                        {subtitle && <p className="label-subtitle">{subtitle}</p>}
                                        {detail && <p className="label-detail">{Icon && <Icon />}{detail}</p>}
                                    </div>
                                </div>
                            </article>
                        ))}
                    </section>
                )}
        </div>
    );
}
