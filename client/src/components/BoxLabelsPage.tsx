import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Box, Lock } from 'lucide-react';
import LabelSheet, { type PrintLabel } from './LabelSheet';
import PageLink from './PageLink';
import { LoadingState } from './ProductUI';
import { getRoomPresentation } from '../utils/roomDisplay';

export default function BoxLabelsPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const [searchParams] = useSearchParams();
    const [boxes, setBoxes] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const selectedBoxId = searchParams.get('box_id');

    useEffect(() => {
        let active = true;
        axios.get('/api/boxes')
            .then((response) => active && setBoxes(response.data.boxes || []))
            .catch((error) => console.error('Box labels could not be loaded:', error))
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, []);

    const labels = useMemo(() => boxes
        .filter((box) => !selectedBoxId || String(box.id) === selectedBoxId)
        .map((box): PrintLabel => {
            // Özel kutunun adı ve yeri etikete basılmaz.
            const isPrivate = box.is_public !== undefined && !Boolean(box.is_public);
            const room = box.room_name ? getRoomPresentation({ name: box.room_name } as any, language).name : '';
            return {
                key: box.id,
                target: new URL(`/boxes/${box.id}`, window.location.origin).toString(),
                kind: t('box_labels.box_label'),
                code: box.code,
                title: isPrivate ? t('box_labels.private_box') : box.name,
                subtitle: isPrivate ? undefined : [room, box.location_name].filter(Boolean).join(' / ') || t('boxes.location_unknown'),
                detail: isPrivate ? t('box_labels.private_box_hint') : t('boxes.item_count', { count: box.total_item_count || 0 }),
                detailIcon: isPrivate ? Lock : Box
            };
        }), [boxes, language, selectedBoxId, t]);

    if (loading) return <LoadingState title={t('boxes.loading')} />;

    return (
        <LabelSheet
            title={t('box_labels.title')}
            labels={labels}
            size={selectedBoxId && labels.length === 1 ? 'single' : 'box'}
            back="/organize/boxes"
            empty={{
                title: t('box_labels.empty_title'),
                description: t('box_labels.empty_body'),
                action: <PageLink to="/organize/boxes" className="btn-primary">{t('navigation.boxes')}</PageLink>
            }}
        />
    );
}
