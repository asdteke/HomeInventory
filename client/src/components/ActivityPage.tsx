import { useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import { useItemMap } from '../hooks/useItemMap';
import { formatDateForLanguage, parseServerTimestamp } from '../utils/appFormatting';
import { getRequestErrorMessage } from '../utils/httpRequests';
import { formatRelativeDay } from '../utils/relativeDay';

interface ActivityRecord {
    id: number;
    item_id?: number | null;
    actor_name?: string;
    item_name?: string;
    action: string;
    metadata?: Record<string, any>;
    created_at: string;
}

function actionLabel(action: string, t: any) {
    const labels: Record<string, string> = {
        'item.created': t('activity.actions.item_created', { defaultValue: 'Eşya eklendi' }),
        'item.updated': t('activity.actions.item_updated', { defaultValue: 'Eşya güncellendi' }),
        'item.deleted': t('activity.actions.item_deleted', { defaultValue: 'Eşya silindi' }),
        'item.restored': t('activity.actions.item_restored', { defaultValue: 'Item put back' }),
        'item.borrowed': t('activity.actions.item_borrowed', { defaultValue: 'Eşya ödünç verildi' }),
        'item.returned': t('activity.actions.item_returned', { defaultValue: 'Eşya teslim alındı' }),
        'item.bulk_updated': t('activity.actions.item_bulk_updated', { defaultValue: 'Toplu güncellendi' }),
        'item.bulk_deleted': t('activity.actions.item_bulk_deleted', { defaultValue: 'Toplu silindi' }),
        'item.box_moved': t('activity.actions.item_box_moved', { defaultValue: 'Eşya kutular arasında taşındı' }),
        'item.stock_adjusted': t('activity.actions.item_stock_adjusted', { defaultValue: 'Stok güncellendi' }),
        'item.attachment_added': t('activity.actions.item_attachment_added', { defaultValue: 'Ek dosya eklendi' }),
        'item.attachment_deleted': t('activity.actions.item_attachment_deleted', { defaultValue: 'Ek dosya silindi' }),
        'box.created': t('activity.actions.box_created', { defaultValue: 'Kutu oluşturuldu' }),
        'box.updated': t('activity.actions.box_updated', { defaultValue: 'Kutu güncellendi' }),
        'box.archived': t('activity.actions.box_archived', { defaultValue: 'Kutu arşivlendi' }),
        'box.restored': t('activity.actions.box_restored', { defaultValue: 'Kutu geri yüklendi' }),
        'box.deleted': t('activity.actions.box_deleted', { defaultValue: 'Kutu silindi' })
    };

    return labels[action] || action;
}

function activitySubject(entry: ActivityRecord, t: any) {
    if (entry.action.startsWith('box.')) {
        const boxId = Number(entry.metadata?.box_id);
        return Number.isInteger(boxId) && boxId > 0
            ? t('activity.box_with_id', { id: boxId, defaultValue: 'Kutu #{{id}}' })
            : t('activity.box', { defaultValue: 'Kutu' });
    }

    return entry.item_name || (entry.metadata?.item_id
        ? t('activity.deleted_item_with_id', {
            id: entry.metadata.item_id,
            defaultValue: 'Silinen eşya #{{id}}'
        })
        : t('activity.item_missing', { defaultValue: 'Eşya kaydı artık mevcut değil' }));
}

/** Yerel takvim günü; aynı günün kayıtları tek başlık altında toplanır. */
function dayKey(date: Date) {
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function dayLabel(day: string, date: Date, language: string) {
    const age = (Date.now() - date.getTime()) / 86_400_000;
    const label = age < 2
        ? formatRelativeDay(day, language)
        : formatDateForLanguage(date, language, age < 300 ? { day: 'numeric', month: 'long', weekday: 'long' } : { dateStyle: 'long' });
    return label.charAt(0).toLocaleUpperCase(language) + label.slice(1);
}

export default function ActivityPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const items = useItemMap();
    const [activities, setActivities] = useState<ActivityRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [failure, setFailure] = useState('');

    useEffect(() => {
        let mounted = true;
        axios.get('/api/activity?limit=120')
            .then((response) => mounted && setActivities(response.data.activities || []))
            .catch((error) => mounted && setFailure(getRequestErrorMessage(error, t('common.server_error'))))
            .finally(() => mounted && setLoading(false));
        return () => { mounted = false; };
    }, [t]);

    if (loading) return <LoadingState title={t('common.loading')} />;

    const days: Array<{ key: string; date: Date; entries: ActivityRecord[] }> = [];
    activities.forEach((entry) => {
        const date = parseServerTimestamp(entry.created_at);
        const key = dayKey(date);
        const last = days[days.length - 1];
        if (last?.key === key) last.entries.push(entry);
        else days.push({ key, date, entries: [entry] });
    });

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('activity.title', { defaultValue: 'Activity' })}</h1>
            {activities.length === 0 && <EmptyState title={failure || t('activity.empty_title')} description={failure ? undefined : t('activity.empty_description')} />}
            <div className="days">
                {days.map((day) => (
                    <section key={day.key} aria-labelledby={`day-${day.key}`}>
                        <h2 id={`day-${day.key}`}>{dayLabel(day.key, day.date, language)}</h2>
                        {day.entries.map((entry) => {
                            const item = entry.item_id ? items.get(Number(entry.item_id)) : undefined;
                            const time = parseServerTimestamp(entry.created_at);
                            const row = (
                                <>
                                    <ItemThumb className="is-small" src={item?.thumbnail_path} icon={entry.action.startsWith('box.') ? '📦' : item?.category_icon} heroId={item?.id} />
                                    <span className="line-copy">
                                        <strong>{activitySubject(entry, t)}</strong>
                                        <small>{actionLabel(entry.action, t)}, {entry.actor_name || t('activity.unknown_actor', { defaultValue: 'Unknown user' })}</small>
                                    </span>
                                    <time className="line-side" dateTime={time.toISOString()} title={time.toLocaleString(language)}>{formatDateForLanguage(time, language, { timeStyle: 'short' })}</time>
                                </>
                            );
                            return item
                                ? <PageLink key={entry.id} className="line" to={`/items/${item.id}`} heroId={item.id}>{row}</PageLink>
                                : <div key={entry.id} className="line">{row}</div>;
                        })}
                    </section>
                ))}
            </div>
        </>
    );
}
