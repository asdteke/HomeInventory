import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import ItemCard from './ItemCard';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import { fetchWithCache, getCachedData, hasCache } from '../utils/apiCache';
import { formatBorrowDate } from '../utils/borrowFormatting';
import { formatRelativeDay } from '../utils/relativeDay';
import { getRoomPresentation } from '../utils/roomDisplay';

interface PreviewItem {
    id: number;
    thumbnail_path: string | null;
    category_icon: string | null;
}

interface RoomPreview {
    count: number;
    items: PreviewItem[];
}

interface Notice {
    id: string;
    type: string;
    severity: 'danger' | 'warning' | 'info';
    title: string;
    titleKey?: string;
    item?: PreviewItem & { name: string };
    task?: string;
    date?: string;
    quantity?: number;
    min_quantity?: number;
}

const SUMMARY_URL = '/api/items/dashboard-summary';
const ROOMS_URL = '/api/items/room-previews';
const NOTICES_URL = '/api/notifications';
const NOTICE_LIMIT = 6;

function RoomTile({ to, name, room }: { to: string; name: string; room: RoomPreview }) {
    const { t } = useTranslation();
    return (
        <PageLink to={to} className="room-tile">
            <span className="room-mosaic" data-count={room.items.length} aria-hidden="true">
                {room.items.map((item) => <ItemThumb key={item.id} src={item.thumbnail_path} icon={item.category_icon} />)}
            </span>
            <strong className="truncate">{name}</strong>
            <small>{t('boxes.item_count', { count: room.count })}</small>
        </PageLink>
    );
}

export default function Dashboard() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const [recentItems, setRecentItems] = useState<any[]>(() => getCachedData(SUMMARY_URL)?.recentItems || []);
    const [rooms, setRooms] = useState<{ rooms: Array<RoomPreview & { id: number; name: string }>; unplaced: RoomPreview } | null>(() => getCachedData(ROOMS_URL));
    const [notices, setNotices] = useState<Notice[]>(() => getCachedData(NOTICES_URL)?.notifications || []);
    const [loading, setLoading] = useState(!hasCache(SUMMARY_URL) || !hasCache(ROOMS_URL));

    useEffect(() => {
        let active = true;
        Promise.allSettled([
            fetchWithCache(SUMMARY_URL, (data) => active && setRecentItems(data.recentItems || [])),
            fetchWithCache(ROOMS_URL, (data) => active && setRooms(data)),
            fetchWithCache(NOTICES_URL, (data) => active && setNotices(data.notifications || []))
        ]).then((results) => {
            results.forEach((result) => result.status === 'rejected' && console.error('Error loading dashboard data:', result.reason));
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, []);

    if (loading) return <LoadingState title={t('common.loading')} />;

    const filledRooms = (rooms?.rooms || []).filter((room) => room.count > 0).sort((a, b) => b.count - a.count);
    const unplaced = rooms?.unplaced;

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('home.title', { defaultValue: 'My Home' })}</h1>

            {recentItems.length === 0 ? (
                <EmptyState
                    title={t('inventory.empty_title')}
                    description={t('inventory.empty_msg')}
                    actions={<PageLink to="/items/new" className="btn-primary"><Plus />{t('navigation.new_item')}</PageLink>}
                />
            ) : (
                <section aria-labelledby="home-recent">
                    <div className="heading-row is-first clear-top"><h2 id="home-recent">{t('dashboard.content.title')}</h2></div>
                    <div className="strip">
                        {recentItems.map((item) => <ItemCard key={item.id} item={item} />)}
                    </div>
                </section>
            )}

            {notices.length > 0 && (
                <section aria-labelledby="home-attention">
                    <div className="heading-row">
                        <h2 id="home-attention">{t('home.attention', { defaultValue: 'Needs a look' })}</h2>
                        {notices.length > NOTICE_LIMIT && <PageLink to="/notifications">{t('common.all')}</PageLink>}
                    </div>
                    <div className="todo">
                        {notices.slice(0, NOTICE_LIMIT).map((notice) => notice.item && (
                            <PageLink key={notice.id} to={`/items/${notice.item.id}`} heroId={notice.item.id}>
                                <ItemThumb className="is-small" src={notice.item.thumbnail_path} icon={notice.item.category_icon} heroId={notice.item.id} />
                                <span className="todo-copy">
                                    <strong>{notice.item.name}</strong>
                                    <small>{notice.task || (notice.titleKey ? t(notice.titleKey, { defaultValue: notice.title }) : notice.title)}</small>
                                </span>
                                <span className={`todo-due ${notice.severity === 'danger' || notice.type === 'stock' ? 'is-warn' : ''}`} title={notice.date && formatBorrowDate(notice.date, language)}>
                                    {notice.type === 'stock' ? `${notice.quantity}/${notice.min_quantity}` : formatRelativeDay(notice.date, language)}
                                </span>
                            </PageLink>
                        ))}
                    </div>
                </section>
            )}

            {(filledRooms.length > 0 || Boolean(unplaced?.count)) && (
                <section aria-labelledby="home-rooms">
                    <div className="heading-row">
                        <h2 id="home-rooms">{t('navigation.rooms')}</h2>
                        <PageLink to="/organize/rooms">{t('common.all')}</PageLink>
                    </div>
                    <div className="rooms">
                        {filledRooms.map((room) => <RoomTile key={room.id} to={`/items?room_id=${room.id}`} name={getRoomPresentation(room, language).name} room={room} />)}
                        {unplaced && unplaced.count > 0 && <RoomTile to="/items?room_id=none" name={t('house.unplaced', { defaultValue: 'No room yet' })} room={unplaced} />}
                    </div>
                </section>
            )}
        </>
    );
}
