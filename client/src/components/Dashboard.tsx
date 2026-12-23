import { useDeferredValue, useEffect, useMemo, useState, type ComponentType, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Calendar, ChevronRight, Plus, Search, ShoppingCart, Wrench, X } from 'lucide-react';
import House, { type HouseItem, type HouseRoom } from './house/House';
import ItemThumb from './ItemThumb';
import RoomRef from './RoomRef';
import { EmptyState, LoadingState } from './ProductUI';
import { useItemIndex } from '../hooks/useItemIndex';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { fetchWithCache, getCachedData, hasCache } from '../utils/apiCache';
import { formatDateForLanguage, formatNumberForLanguage, parseServerTimestamp } from '../utils/appFormatting';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { roomPaint } from '../utils/roomPaint';
import { matchScore } from '../utils/textSearch';
import '../styles/home.css';

interface RecentItem {
    id: number;
    name?: string;
    created_at?: string;
    quantity?: number;
    photo_path?: string | null;
    thumbnail_path?: string | null;
    category_icon?: string | null;
    room_id?: number | null;
    room_name?: string | null;
    location_name?: string | null;
    active_borrow?: { borrower_display_name?: string } | null;
}

interface DashboardAlerts {
    expiredItemIds?: number[];
    closeToExpiryItemIds?: number[];
    lowStockItemIds?: number[];
    overdueMaintenanceTaskIds?: number[];
}

interface DashboardSummary {
    stats?: { totalItems: number; totalQuantity: number; borrowedItemsCount?: number };
    recentItems?: RecentItem[];
    alerts?: DashboardAlerts;
}

interface HouseMap {
    rooms: HouseRoom[];
    unplaced: { count: number; attention: number; items: HouseItem[] };
}

type AlertKey = 'expired' | 'maintenance' | 'lowStock' | 'closeToExpiry';

const DISMISSED_ALERTS_KEY = 'dashboard_dismissed_alerts_v1';
const SUMMARY_URL = '/api/items/dashboard-summary';
const HOUSE_URL = '/api/items/house-map';
const WAKE_KEY = 'house_awake';

function readDismissedAlerts(): Record<string, string> {
    try {
        return JSON.parse(window.localStorage.getItem(DISMISSED_ALERTS_KEY) || '{}');
    } catch {
        return {};
    }
}

export default function Dashboard() {
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';

    const [summary, setSummary] = useState<DashboardSummary>(() => getCachedData(SUMMARY_URL) || {});
    const [house, setHouse] = useState<HouseMap | null>(() => getCachedData(HOUSE_URL));
    const [loading, setLoading] = useState(!hasCache(SUMMARY_URL) || !hasCache(HOUSE_URL));
    const [dismissed, setDismissed] = useState(readDismissedAlerts);
    const [query, setQuery] = useState('');
    const deferredQuery = useDeferredValue(query.trim());
    // Ev oturumda bir kez uyanır; her dönüşte animasyon izletmez.
    const [waking] = useState(() => !window.sessionStorage.getItem(WAKE_KEY));

    const isPhone = useMediaQuery('(max-width: 720px)');
    const isWide = useMediaQuery('(min-width: 1240px)');
    const index = useItemIndex();

    useEffect(() => {
        let active = true;
        Promise.allSettled([
            fetchWithCache(SUMMARY_URL, (data: DashboardSummary) => active && setSummary(data)),
            fetchWithCache(HOUSE_URL, (data: HouseMap) => active && setHouse(data))
        ]).then((results) => {
            results.forEach((result) => result.status === 'rejected' && console.error('Error loading dashboard data:', result.reason));
            if (active) setLoading(false);
        });
        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (!loading) window.sessionStorage.setItem(WAKE_KEY, '1');
    }, [loading]);

    const found = useMemo(() => {
        if (!deferredQuery) return null;
        return index
            .map((item) => ({ item, score: matchScore(deferredQuery, item.name, item.category_name, item.location_name, item.box_name, item.box_code) }))
            .filter(({ score }) => score > 0)
            .sort((a, b) => b.score - a.score)
            .map(({ item }) => item);
    }, [deferredQuery, index]);

    const matches = useMemo(() => {
        if (!found) return null;
        const byRoom = new Map<number, HouseItem[]>();
        for (const item of found) {
            if (!item.room_id) continue;
            byRoom.set(item.room_id, [...(byRoom.get(item.room_id) || []), item]);
        }
        return byRoom;
    }, [found]);

    const alertIds: Record<AlertKey, number[]> = {
        expired: summary.alerts?.expiredItemIds || [],
        maintenance: summary.alerts?.overdueMaintenanceTaskIds || [],
        lowStock: summary.alerts?.lowStockItemIds || [],
        closeToExpiry: summary.alerts?.closeToExpiryItemIds || []
    };
    const signature = (key: AlertKey) => [...alertIds[key]].sort((a, b) => a - b).join(',');
    const alertRows: Array<{ key: AlertKey; to: string; icon: ComponentType; tone: string; text: string }> = [
        { key: 'expired' as const, to: '/alerts/expired', icon: AlertTriangle, tone: 'danger', text: t('dashboard.alerts.expired_desc', { count: alertIds.expired.length }) },
        { key: 'maintenance' as const, to: '/alerts/maintenance', icon: Wrench, tone: 'warning', text: t('dashboard.alerts.maintenance_desc', { count: alertIds.maintenance.length }) },
        { key: 'lowStock' as const, to: '/alerts/low-stock', icon: ShoppingCart, tone: 'plain', text: t('dashboard.alerts.low_stock_desc', { count: alertIds.lowStock.length }) },
        { key: 'closeToExpiry' as const, to: '/alerts/expiring', icon: Calendar, tone: 'plain', text: t('dashboard.alerts.close_expiry_desc', { count: alertIds.closeToExpiry.length }) }
    ].filter(({ key }) => alertIds[key].length > 0 && dismissed[key] !== signature(key));

    const dismissAlert = (key: AlertKey) => {
        const next = { ...dismissed, [key]: signature(key) };
        setDismissed(next);
        window.localStorage.setItem(DISMISSED_ALERTS_KEY, JSON.stringify(next));
    };

    if (loading) return <LoadingState title={t('common.loading')} />;

    const recentItems = [...(summary.recentItems || [])]
        .sort((a, b) => parseServerTimestamp(b.created_at || 0).getTime() - parseServerTimestamp(a.created_at || 0).getTime())
        .slice(0, 6);
    const totalItems = summary.stats?.totalItems ?? recentItems.length;
    const unplaced = house?.unplaced;

    const handleSearch = (event: FormEvent) => {
        event.preventDefault();
        if (!query.trim()) return;
        if (found?.length === 1) navigate(`/items/${found[0].id}/edit`, { viewTransition: true });
        else navigate(`/items?search=${encodeURIComponent(query.trim())}`, { viewTransition: true });
    };

    return (
        <div className="home">
            <div className="home-scene">
                <header className="home-head">
                    <div>
                        <h1>{totalItems > 0
                            ? t('house.headline', { count: totalItems, formatted: formatNumberForLanguage(totalItems, language), defaultValue: '{{formatted}} things at home' })
                            : t('house.headline_empty', { defaultValue: 'The house is empty for now' })}</h1>
                        <p aria-live="polite">
                            {found === null
                                ? t('house.hint', { defaultValue: 'Type what you are looking for and its room lights up.' })
                                : found.length
                                    ? t('house.found', { count: found.length, rooms: matches?.size || 0, defaultValue: 'Found {{count}}. Rooms lit: {{rooms}}' })
                                    : t('house.not_found', { query: deferredQuery, defaultValue: 'No “{{query}}” in the house.' })}
                        </p>
                    </div>
                    <form className="home-find" role="search" onSubmit={handleSearch}>
                        <Search aria-hidden="true" />
                        <input
                            type="text"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            onKeyDown={(event) => event.key === 'Escape' && setQuery('')}
                            placeholder={t('house.search_placeholder', { defaultValue: 'What are you looking for?' })}
                            aria-label={t('house.search_placeholder', { defaultValue: 'What are you looking for?' })}
                            autoComplete="off"
                            enterKeyHint="search"
                        />
                        {query && <button type="button" className="icon-btn" onClick={() => setQuery('')} aria-label={t('common.clear', { defaultValue: 'Clear search' })}><X /></button>}
                    </form>
                    <Link to={found?.length === 0 ? `/items/new?name=${encodeURIComponent(deferredQuery)}` : '/items/new'} className="btn-add home-add">
                        <Plus />{t('navigation.new_item')}
                    </Link>
                </header>

                {house && house.rooms.length > 0 && (
                    <>
                        <House rooms={house.rooms} matches={matches} waking={waking} perFloor={isPhone ? 2 : isWide ? 5 : 3} />
                        <div className="home-ground">
                            <p className="home-count">
                                <span><strong>{formatNumberForLanguage(summary.stats?.totalQuantity || 0, language)}</strong> {t('dashboard.stats.total_quantity')}</span>
                                {Boolean(summary.stats?.borrowedItemsCount) && (
                                    <span><strong>{formatNumberForLanguage(summary.stats!.borrowedItemsCount!, language)}</strong> {t('inventory.borrow.borrowed_badge')}</span>
                                )}
                            </p>
                            {unplaced && unplaced.count > 0 && (
                                <Link to="/items?room_id=none" className="doorstep">
                                    <span className="doorstep-stack" aria-hidden="true">
                                        {unplaced.items.slice(0, 3).map((item) => <ItemThumb key={item.id} src={item.thumbnail_path} icon={item.category_icon} paint="var(--paint-kraft)" />)}
                                    </span>
                                    <span>{t('house.doorstep', { count: unplaced.count, defaultValue: '{{count}} at the doorstep, waiting for a room' })}</span>
                                    <ChevronRight aria-hidden="true" />
                                </Link>
                            )}
                        </div>
                    </>
                )}
            </div>

            <div className={`home-below ${alertRows.length ? '' : 'is-single'}`}>
                {alertRows.length > 0 && (
                    <section aria-labelledby="home-attention">
                        <h2 id="home-attention" className="section-title">{t('house.attention_title', { defaultValue: 'Needs a look' })}</h2>
                        <ul className="home-alerts">
                            {alertRows.map(({ key, to, icon: Icon, tone, text }) => (
                                <li key={key} className={`is-${tone}`}>
                                    <Link to={to}><Icon /><span>{text}</span></Link>
                                    <button type="button" className="icon-btn" onClick={() => dismissAlert(key)} aria-label={t('common.close')}><X /></button>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}

                <section aria-labelledby="home-recent">
                    <div className="section-head">
                        <h2 id="home-recent" className="section-title">{t('dashboard.content.title')}</h2>
                        {totalItems > 0 && <Link to="/items" className="text-link">{t('dashboard.content.see_all')}</Link>}
                    </div>
                    {recentItems.length > 0 ? (
                        <ul className="home-recent">
                            {recentItems.map((item) => {
                                const added = item.created_at ? parseServerTimestamp(item.created_at) : null;
                                return (
                                    <li key={item.id}>
                                        <Link to={`/items/${item.id}/edit`} viewTransition>
                                            <ItemThumb
                                                src={item.thumbnail_path || item.photo_path}
                                                icon={item.category_icon}
                                                paint={item.room_id ? roomPaint({ id: item.room_id, name: item.room_name }) : undefined}
                                            />
                                            <span className="min-w-0 flex-1">
                                                <strong>{resolveVisibleItemTitle(item, t('dashboard.content.untitled_item'))}</strong>
                                                <small>
                                                    {item.active_borrow
                                                        ? t('inventory.borrow.borrowed_to', { name: item.active_borrow.borrower_display_name || t('inventory.borrow.unknown') })
                                                        : item.room_id
                                                            ? <RoomRef room={{ id: item.room_id, name: item.room_name }} />
                                                            : t('house.unplaced', { defaultValue: 'No room yet' })}
                                                </small>
                                            </span>
                                            {added && !Number.isNaN(added.getTime()) && (
                                                <time dateTime={added.toISOString()}>{formatDateForLanguage(added, language, { month: 'short', day: 'numeric' })}</time>
                                            )}
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    ) : (
                        <EmptyState
                            title={t('dashboard.content.empty_title')}
                            description={t('dashboard.content.empty_description')}
                            actions={<Link to="/items/new" className="btn-add"><Plus />{t('navigation.new_item')}</Link>}
                        />
                    )}
                </section>
            </div>
        </div>
    );
}
