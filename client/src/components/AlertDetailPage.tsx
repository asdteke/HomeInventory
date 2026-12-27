import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ChevronLeft } from 'lucide-react';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import { useItemMap } from '../hooks/useItemMap';
import { glass } from '../lib/glass';
import { transitionPage } from '../lib/pageTransition';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { itemPlace } from '../utils/itemPlace';
import { formatDateForLanguage, formatNumberForLanguage } from '../utils/appFormatting';
import { getRequestErrorMessage } from '../utils/httpRequests';
import { formatRelativeDay } from '../utils/relativeDay';

interface AlertItem {
    id: number;
    name?: string;
    room_name?: string;
    location_name?: string;
    category_name?: string;
    quantity?: number;
    min_quantity?: number;
    expiry_date?: string;
    thumbnail_path?: string | null;
    photo_path?: string | null;
    category_icon?: string | null;
}

interface MaintenanceTask {
    id: number;
    item_id: number;
    item_name?: string;
    task_name: string;
    next_due_date: string;
    is_overdue?: boolean;
}

function formatDate(value: string | undefined, language: string) {
    if (!value) return '-';
    const date = new Date(`${value.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) return '-';
    return formatDateForLanguage(date, language, {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC'
    });
}

export default function AlertDetailPage() {
    const { type = '' } = useParams();
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const navigate = useNavigate();
    const index = useItemMap();
    const [failure, setFailure] = useState('');
    const [items, setItems] = useState<AlertItem[]>([]);
    const [tasks, setTasks] = useState<MaintenanceTask[]>([]);
    const [loading, setLoading] = useState(true);

    const config = useMemo(() => {
        if (type === 'low-stock') {
            return {
                title: t('alerts.low_stock.title', { defaultValue: 'Azalan Stoklar' }),
                description: t('alerts.low_stock.description', { defaultValue: 'Minimum stok sınırının altına düşen eşyalar.' }),
                itemUrl: '/api/items?stock=low&sort=name_asc',
                inventoryUrl: '/items?stock=low'
            };
        }
        if (type === 'expired') {
            return {
                title: t('alerts.expired.title', { defaultValue: 'Süresi Geçmiş Eşyalar' }),
                description: t('alerts.expired.description', { defaultValue: 'Son kullanma tarihi geçmiş kayıtlar.' }),
                itemUrl: '/api/items?expiry=expired&sort=expiry_asc',
                inventoryUrl: '/items?expiry=expired&sort=expiry_asc'
            };
        }
        if (type === 'expiring') {
            return {
                title: t('alerts.expiring.title', { defaultValue: 'Yaklaşan Tarihler' }),
                description: t('alerts.expiring.description', { defaultValue: '30 gün içinde son kullanma tarihi dolacak kayıtlar.' }),
                itemUrl: '/api/items?expiry=close&sort=expiry_asc',
                inventoryUrl: '/items?expiry=close&sort=expiry_asc'
            };
        }
        return {
            title: t('alerts.maintenance.title', { defaultValue: 'Gecikmiş Bakım Görevleri' }),
            description: t('alerts.maintenance.description', { defaultValue: 'Planlanan tarihi geçmiş bakım görevleri.' }),
            itemUrl: '',
            inventoryUrl: '/maintenance'
        };
    }, [t, type]);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            setLoading(true);
            setFailure('');
            try {
                if (type === 'maintenance') {
                    const response = await axios.get('/api/maintenance');
                    const today = new Date().toISOString().slice(0, 10);
                    if (mounted) {
                        setTasks((response.data.tasks || []).filter((task: MaintenanceTask) =>
                            task.is_overdue || task.next_due_date < today
                        ));
                        setItems([]);
                    }
                } else {
                    const response = await axios.get(config.itemUrl);
                    if (mounted) {
                        setItems(response.data.items || []);
                        setTasks([]);
                    }
                }
            } catch (error) {
                if (mounted) setFailure(getRequestErrorMessage(error, t('common.server_error')));
            } finally {
                if (mounted) setLoading(false);
            }
        };

        load();
        return () => {
            mounted = false;
        };
    }, [config.itemUrl, type, t]);

    if (loading) {
        return <LoadingState title={t('common.loading')} />;
    }

    const count = type === 'maintenance' ? tasks.length : items.length;
    const goBack = () => transitionPage(() => {
        if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
        else navigate('/', { replace: true });
    });

    return (
        <>
            <button type="button" className="back-button round glass" ref={glass} onClick={goBack} aria-label={t('common.back')}><ChevronLeft className="rtl:-scale-x-100" /></button>
            <h1 className="page-title-lg clear-top truncate beside-back">{config.title}</h1>
            <div className="heading-row is-first">
                <p className="text-(--hi-text-soft)">{t('alerts.detail_count', { count, defaultValue: '{{count}} records' })}</p>
                <PageLink to={config.inventoryUrl}>{type === 'maintenance' ? t('navigation.maintenance') : t('navigation.inventory')}</PageLink>
            </div>

            {count === 0 ? (
                <EmptyState title={failure || t('alerts.empty_title', { defaultValue: 'Nothing here' })} description={failure ? undefined : config.description} />
            ) : (
                <div className="todo">
                    {tasks.map((task) => {
                        const item = index.get(Number(task.item_id));
                        return (
                            <PageLink key={task.id} to="/maintenance">
                                <ItemThumb className="is-small" src={item?.thumbnail_path} icon={item?.category_icon} />
                                <span className="todo-copy">
                                    <strong>{task.task_name}</strong>
                                    <small>{task.item_name || t('inventory.untitled_item')}</small>
                                </span>
                                <span className="todo-due is-warn" title={formatDate(task.next_due_date, language)}>{formatRelativeDay(task.next_due_date, language)}</span>
                            </PageLink>
                        );
                    })}
                    {items.map((item) => (
                        <PageLink key={item.id} to={`/items/${item.id}`} heroId={item.id}>
                            <ItemThumb className="is-small" src={item.thumbnail_path || item.photo_path} icon={item.category_icon} heroId={item.id} />
                            <span className="todo-copy">
                                <strong>{resolveVisibleItemTitle(item, t('inventory.untitled_item'))}</strong>
                                <small>{[...new Set([...itemPlace(item, language).split(', '), item.category_name])].filter(Boolean).join(', ')}</small>
                            </span>
                            {type === 'low-stock' ? (
                                <span className="todo-due is-warn" title={t('alerts.low_stock.qty', { quantity: item.quantity || 0, min: item.min_quantity || 0, defaultValue: 'Stock {{quantity}} / min {{min}}' })}>
                                    {formatNumberForLanguage(Number(item.quantity || 0), language)}/{formatNumberForLanguage(Number(item.min_quantity || 0), language)}
                                </span>
                            ) : (
                                <span className={`todo-due ${type === 'expired' ? 'is-warn' : ''}`} title={formatDate(item.expiry_date, language)}>{formatRelativeDay(item.expiry_date, language)}</span>
                            )}
                        </PageLink>
                    ))}
                </div>
            )}
        </>
    );
}
