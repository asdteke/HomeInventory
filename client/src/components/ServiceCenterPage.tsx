import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import { useItemMap } from '../hooks/useItemMap';
import { formatBorrowDate } from '../utils/borrowFormatting';
import { getRequestErrorMessage } from '../utils/httpRequests';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { itemPlace } from '../utils/itemPlace';
import { formatRelativeDay } from '../utils/relativeDay';

function todayIsoDate() {
    return new Date().toISOString().slice(0, 10);
}

export default function ServiceCenterPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const index = useItemMap();
    const [failure, setFailure] = useState('');
    const [warrantyExpired, setWarrantyExpired] = useState<any[]>([]);
    const [warrantyClose, setWarrantyClose] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;
        const load = async () => {
            setLoading(true);
            try {
                const [expiredResponse, closeResponse, maintenanceResponse] = await Promise.all([
                    axios.get('/api/items?warranty=expired&sort=updated_desc'),
                    axios.get('/api/items?warranty=close&sort=updated_desc'),
                    axios.get('/api/maintenance')
                ]);
                if (mounted) {
                    setWarrantyExpired(expiredResponse.data.items || []);
                    setWarrantyClose(closeResponse.data.items || []);
                    setTasks(maintenanceResponse.data.tasks || []);
                }
            } catch (error) {
                if (mounted) setFailure(getRequestErrorMessage(error, t('common.server_error')));
            } finally {
                if (mounted) {
                    setLoading(false);
                }
            }
        };

        load();
        return () => {
            mounted = false;
        };
    }, [t]);

    const today = todayIsoDate();
    const overdueTasks = useMemo(() => tasks.filter((task) => task.next_due_date && task.next_due_date < today), [tasks, today]);
    const upcomingTasks = useMemo(() => tasks.filter((task) => task.next_due_date && task.next_due_date >= today).slice(0, 12), [tasks, today]);
    const totalActionCount = warrantyExpired.length + warrantyClose.length + overdueTasks.length + upcomingTasks.length;

    if (loading) return <LoadingState title={t('common.loading')} />;

    const warrantyRow = (item: any, expired: boolean) => (
        <PageLink key={item.id} to={`/items/${item.id}`} heroId={item.id}>
            <ItemThumb className="is-small" src={item.thumbnail_path || item.photo_path} icon={item.category_icon} heroId={item.id} />
            <span className="todo-copy">
                <strong>{resolveVisibleItemTitle(item, t('inventory.untitled_item'))}</strong>
                <small>{itemPlace(item, language) || t('house.unplaced', { defaultValue: 'No room yet' })}</small>
            </span>
            <span className={`todo-due ${expired ? 'is-warn' : ''}`} title={formatBorrowDate(item.warranty_expiry_date, language)}>{formatRelativeDay(item.warranty_expiry_date, language)}</span>
        </PageLink>
    );
    const taskRow = (task: any, overdue: boolean) => {
        const item = index.get(Number(task.item_id));
        return (
            <PageLink key={task.id} to="/maintenance">
                <ItemThumb className="is-small" src={item?.thumbnail_path} icon={item?.category_icon} />
                <span className="todo-copy">
                    <strong>{task.task_name}</strong>
                    <small>{task.item_name || t('inventory.untitled_item')}</small>
                </span>
                <span className={`todo-due ${overdue ? 'is-warn' : ''}`} title={formatBorrowDate(task.next_due_date, language)}>{formatRelativeDay(task.next_due_date, language)}</span>
            </PageLink>
        );
    };

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('navigation.service')}</h1>
            {totalActionCount === 0 && (
                <EmptyState
                    title={failure || t('service.empty_title')}
                    description={failure ? undefined : t('service.empty_desc')}
                    actions={<PageLink to="/items" className="btn-secondary">{t('navigation.inventory')}</PageLink>}
                />
            )}
            {!failure && (
                <>
                    <section aria-labelledby="service-warranty">
                        <div className="heading-row is-first">
                            <h2 id="service-warranty">{t('service.warranty_section')}</h2>
                            <PageLink to="/items?warranty=active&sort=expiry_asc" aria-label={t('service.open_warranty_filter')}>{t('common.all')}</PageLink>
                        </div>
                        {warrantyExpired.length + warrantyClose.length > 0
                            ? <div className="todo">{warrantyExpired.map((item) => warrantyRow(item, true))}{warrantyClose.map((item) => warrantyRow(item, false))}</div>
                            : <p className="quiet">{t('service.no_warranty')}</p>}
                    </section>
                    <section aria-labelledby="service-tasks">
                        <div className="heading-row">
                            <h2 id="service-tasks">{t('navigation.maintenance')}</h2>
                            <PageLink to="/maintenance">{t('common.all')}</PageLink>
                        </div>
                        {overdueTasks.length + upcomingTasks.length > 0
                            ? <div className="todo">{overdueTasks.map((task) => taskRow(task, true))}{upcomingTasks.map((task) => taskRow(task, false))}</div>
                            : <p className="quiet">{t('service.no_tasks')}</p>}
                    </section>
                </>
            )}
        </>
    );
}
