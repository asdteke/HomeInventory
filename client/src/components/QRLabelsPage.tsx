import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Package } from 'lucide-react';
import LabelSheet, { type PrintLabel } from './LabelSheet';
import PageLink from './PageLink';
import { LoadingState } from './ProductUI';
import { getCategoryPresentation } from '../utils/categoryDisplay';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { getRoomPresentation } from '../utils/roomDisplay';

export default function QRLabelsPage() {
    const { t, i18n } = useTranslation();
    const [searchParams] = useSearchParams();
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const queryString = searchParams.toString();
    const language = i18n.resolvedLanguage || i18n.language;

    useEffect(() => {
        let active = true;
        setLoading(true);
        axios.get(queryString ? `/api/items?${queryString}` : '/api/items')
            .then((response) => active && setItems(response.data.items || []))
            .catch((error) => console.error('Item labels could not be loaded:', error))
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, [queryString]);

    const labels = useMemo(() => items.map((item): PrintLabel => {
        const room = item.room_name ? getRoomPresentation({ name: item.room_name } as any, language).name : '';
        return {
            key: item.id,
            target: new URL(`/items/${item.id}`, window.location.origin).toString(),
            kind: t('inventory.qr_labels.item_label', { defaultValue: 'Eşya Etiketi' }),
            code: `#${item.id}`,
            title: resolveVisibleItemTitle(item, t('inventory.untitled_item')),
            subtitle: item.private_placement || item.private_location_hidden
                ? t('box_labels.private_box_hint', { defaultValue: 'Personal storage' })
                : [room, item.location_name].filter(Boolean).join(' / ') || t('inventory.no_room', { defaultValue: 'Odasız' }),
            detail: item.category_name ? getCategoryPresentation({ name: item.category_name } as any, language).name : undefined,
            detailIcon: Package
        };
    }), [items, language, t]);

    if (loading) return <LoadingState title={t('common.loading')} />;

    return (
        <LabelSheet
            title={t('inventory.qr_labels.title', { defaultValue: 'QR Etiketleri' })}
            labels={labels}
            back="/items"
            actions={<PageLink to="/storage-labels" className="btn-secondary">{t('storage_labels.title', { defaultValue: 'Raf ve Oda Etiketleri' })}</PageLink>}
            empty={{
                title: t('inventory.empty_filter_title', { defaultValue: 'Aramanıza uygun eşya bulunamadı' }),
                description: t('inventory.qr_labels.empty', { defaultValue: 'Etiket basmak için filtreleri değiştirin veya envantere eşya ekleyin.' }),
                action: (
                    <>
                        <PageLink to="/items" className="btn-primary">{t('navigation.inventory')}</PageLink>
                        <PageLink to="/storage-labels" className="btn-secondary">{t('storage_labels.title', { defaultValue: 'Raf ve Oda Etiketleri' })}</PageLink>
                    </>
                )
            }}
        />
    );
}
