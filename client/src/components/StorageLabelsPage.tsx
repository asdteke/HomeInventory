import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import LabelSheet, { type PrintLabel } from './LabelSheet';
import PageLink from './PageLink';
import { LoadingState } from './ProductUI';
import { getRoomPresentation } from '../utils/roomDisplay';

function buildInventoryUrl(origin: string, params: Record<string, string | number | null | undefined>) {
    const url = new URL('/items', origin);
    for (const [key, value] of Object.entries(params)) {
        if (value !== null && value !== undefined && value !== '') {
            url.searchParams.set(key, String(value));
        }
    }
    return url.toString();
}

export default function StorageLabelsPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const [rooms, setRooms] = useState<any[]>([]);
    const [locations, setLocations] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        Promise.all([axios.get('/api/rooms'), axios.get('/api/locations')])
            .then(([roomsResponse, locationsResponse]) => {
                if (!active) return;
                setRooms(roomsResponse.data.rooms || []);
                setLocations(locationsResponse.data.locations || []);
            })
            .catch((error) => console.error('Storage labels could not be loaded:', error))
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, []);

    const labels = useMemo((): PrintLabel[] => [
        ...rooms.map((room) => ({
            key: `room-${room.id}`,
            kind: t('storage_labels.room', { defaultValue: 'Oda' }),
            title: getRoomPresentation(room, language).name,
            target: buildInventoryUrl(window.location.origin, { room_id: room.id })
        })),
        ...locations.map((location) => ({
            key: `location-${location.id}`,
            kind: t('storage_labels.location', { defaultValue: 'Raf/Kutu' }),
            title: location.name,
            subtitle: location.room_name
                ? getRoomPresentation({ name: location.room_name } as any, language).name
                : t('inventory.no_room', { defaultValue: 'Odasız' }),
            target: buildInventoryUrl(window.location.origin, { room_id: location.room_id, location_id: location.id })
        }))
    ], [language, locations, rooms, t]);

    if (loading) return <LoadingState title={t('common.loading')} />;

    return (
        <LabelSheet
            title={t('storage_labels.title', { defaultValue: 'Raf ve Oda Etiketleri' })}
            labels={labels}
            back="/items"
            empty={{
                title: t('storage_labels.empty_title', { defaultValue: 'Etiket üretilecek oda veya raf yok' }),
                description: t('storage_labels.empty_desc', { defaultValue: 'Önce oda veya konum ekleyin, sonra buradan QR etiket basın.' }),
                action: <PageLink to="/organize/rooms" className="btn-primary">{t('navigation.rooms')}</PageLink>
            }}
        />
    );
}
