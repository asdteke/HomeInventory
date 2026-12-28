import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import { fetchWithCache, getCachedData, hasCache } from '../utils/apiCache';
import { formatBorrowDate } from '../utils/borrowFormatting';
import { formatRelativeDay } from '../utils/relativeDay';
import { getRequestErrorMessage } from '../utils/httpRequests';

const NOTICES_URL = '/api/notifications';

function NoticeRow({ notice }: { notice: any }) {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const title = notice.titleKey ? t(notice.titleKey, { ...(notice.titleParams || {}), defaultValue: notice.title }) : notice.title;
    const body = notice.bodyKey ? t(notice.bodyKey, { ...(notice.bodyParams || {}), defaultValue: notice.body }) : notice.body;
    const isStock = notice.type === 'stock';
    return (
        <PageLink to={notice.target || '/items'} heroId={notice.item?.id} title={body}>
            <ItemThumb className="is-small" src={notice.item?.thumbnail_path} icon={notice.item?.category_icon} heroId={notice.item?.id} />
            <span className="todo-copy">
                <strong>{notice.item?.name || title}</strong>
                <small>{notice.item ? (notice.task || title) : body}</small>
            </span>
            <span className={`todo-due ${notice.severity === 'danger' || isStock ? 'is-warn' : ''}`} title={notice.date && formatBorrowDate(notice.date, language)}>
                {isStock ? `${notice.quantity}/${notice.min_quantity}` : formatRelativeDay(notice.date, language)}
            </span>
        </PageLink>
    );
}

export default function NotificationsPage() {
    const { t } = useTranslation();
    const [notices, setNotices] = useState<any[]>(() => getCachedData(NOTICES_URL)?.notifications || []);
    const [loading, setLoading] = useState(!hasCache(NOTICES_URL));
    const [failure, setFailure] = useState('');

    useEffect(() => {
        let active = true;
        fetchWithCache(NOTICES_URL, (data) => active && setNotices(data.notifications || []))
            .catch((error) => active && setFailure(getRequestErrorMessage(error, t('common.server_error'))))
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, [t]);

    if (loading) return <LoadingState title={t('common.loading')} />;

    const urgent = notices.filter((notice) => notice.severity === 'danger');
    const next = notices.filter((notice) => notice.severity !== 'danger');

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('navigation.notifications')}</h1>
            <div aria-live="polite">
                {notices.length === 0 && (
                    <EmptyState
                        title={failure || t('notifications.empty_title')}
                        description={failure ? undefined : t('notifications.empty_desc')}
                        actions={<PageLink to="/items" className="btn-secondary">{t('navigation.inventory')}</PageLink>}
                    />
                )}
                {urgent.length > 0 && (
                    <section aria-labelledby="notices-urgent">
                        <div className="heading-row is-first"><h2 id="notices-urgent">{t('notifications.group_urgent', { defaultValue: 'Urgent' })}</h2></div>
                        <div className="todo">{urgent.map((notice) => <NoticeRow key={notice.id} notice={notice} />)}</div>
                    </section>
                )}
                {next.length > 0 && (
                    <section aria-labelledby="notices-next">
                        <div className={`heading-row ${urgent.length ? '' : 'is-first'}`}><h2 id="notices-next">{t('notifications.group_next', { defaultValue: 'Next up' })}</h2></div>
                        <div className="todo">{next.map((notice) => <NoticeRow key={notice.id} notice={notice} />)}</div>
                    </section>
                )}
            </div>
        </>
    );
}
