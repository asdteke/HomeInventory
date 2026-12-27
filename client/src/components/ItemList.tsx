import { useCallback, useEffect, useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useSearchParams } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Bell, Check, CircleCheck, Ellipsis, Grid3X3, List, Minus, Plus, QrCode, ShieldCheck, SlidersHorizontal, SquarePen, Tags, Trash2, X } from 'lucide-react';
import FloatingToast from './FloatingToast';
import ItemCard, { itemStatus } from './ItemCard';
import ItemThumb from './ItemThumb';
import ModalDialog, { ConfirmDialog } from './ModalDialog';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import SegmentedToggle from './SegmentedToggle';
import { useAuth } from '../context/AuthContext';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { glass } from '../lib/glass';
import { fetchWithCache, getCachedData, hasCache, invalidateCache } from '../utils/apiCache';
import { getCategoryPresentation } from '../utils/categoryDisplay';
import { ACTION_REQUEST_TIMEOUT_MS, createRequestConfig, getRequestErrorMessage } from '../utils/httpRequests';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { itemPlace } from '../utils/itemPlace';
import { getRoomPresentation } from '../utils/roomDisplay';

const ITEM_CACHE_PATTERN = /^\/api\/items/;
const DEFAULT_ITEM_SORT = 'updated_desc';
const VIEW_KEY = 'items_view';
const FILTER_KEYS = ['search', 'category_id', 'room_id', 'location_id', 'box_id', 'visibility', 'borrowed', 'stock', 'expiry', 'warranty', 'sort'] as const;
const EMPTY_BULK = { category_id: '', room_id: '', location_id: '', box_id: '', visibility: '' };

type FilterKey = typeof FILTER_KEYS[number];
type Option = [value: string, label: string];

/** Filtrelerin tek kaynağı adres çubuğudur; sorgu da ondan kurulur. */
function readQuery(searchParams: URLSearchParams) {
    const query = new URLSearchParams();
    for (const key of FILTER_KEYS) {
        const value = searchParams.get(key);
        if (value && !(key === 'sort' && value === DEFAULT_ITEM_SORT)) query.set(key, value);
    }
    return query.toString();
}

function useCollection(url: string, field: string) {
    const [list, setList] = useState<any[]>(() => getCachedData(url)?.[field] || []);
    useEffect(() => {
        let active = true;
        fetchWithCache(url, (data) => active && setList(data[field] || [])).catch(() => undefined);
        return () => { active = false; };
    }, [url, field]);
    return list;
}

export default function ItemList() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const query = readQuery(searchParams);
    const url = query ? `/api/items?${query}` : '/api/items';

    const [items, setItems] = useState<any[]>(() => getCachedData(url)?.items || []);
    const [loading, setLoading] = useState(() => !hasCache(url));
    const [refreshing, setRefreshing] = useState(false);
    const categories = useCollection('/api/categories', 'categories');
    const rooms = useCollection('/api/rooms', 'rooms');
    const locations = useCollection('/api/locations', 'locations');
    const boxes = useCollection('/api/boxes', 'boxes');

    const [view, setView] = useState<'grid' | 'list'>(() => (window.localStorage.getItem(VIEW_KEY) === 'list' ? 'list' : 'grid'));
    const [filtersOpen, setFiltersOpen] = useState(false);
    const isPhone = useMediaQuery('(max-width: 640px)');
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);
    const [picking, setPicking] = useState(false);
    const [selectedItemIds, setSelectedItemIds] = useState<Set<number>>(new Set());
    const [bulkEditing, setBulkEditing] = useState(false);
    const [bulkSubmitting, setBulkSubmitting] = useState(false);
    const [pendingBulkDelete, setPendingBulkDelete] = useState(false);
    const [bulk, setBulk] = useState(EMPTY_BULK);
    const [stockAdjustingIds, setStockAdjustingIds] = useState<Set<number>>(new Set());
    const [toast, setToast] = useState<{ title: string; description: string; tone?: string } | null>(null);

    const filter = (key: FilterKey) => searchParams.get(key) || '';
    const setFilters = (changes: Partial<Record<FilterKey, string>>) => setSearchParams((current) => {
        const next = new URLSearchParams(current);
        for (const [key, value] of Object.entries(changes)) {
            if (value) next.set(key, value);
            else next.delete(key);
        }
        return next;
    }, { replace: true });

    // Hızlı yazarken eski sorgunun geç gelen yanıtı yeni listeyi ezmesin.
    const latestUrlRef = useRef(url);
    latestUrlRef.current = url;
    const load = useCallback(async () => {
        setRefreshing(true);
        try {
            await fetchWithCache(url, (data) => { if (latestUrlRef.current === url) setItems(data.items || []); });
        } catch (error) {
            if (latestUrlRef.current !== url) return;
            console.error(error);
            setToast({ title: t('common.error', { defaultValue: 'Error' }), description: getRequestErrorMessage(error, t('items.load_error')), tone: 'danger' });
        } finally {
            if (latestUrlRef.current === url) {
                setRefreshing(false);
                setLoading(false);
            }
        }
    }, [url, t]);

    const firstLoadRef = useRef(true);
    useEffect(() => {
        const timer = window.setTimeout(load, firstLoadRef.current || hasCache(url) ? 0 : 160);
        firstLoadRef.current = false;
        return () => window.clearTimeout(timer);
    }, [load, url]);

    useEffect(() => {
        if (!menuOpen) return undefined;
        const close = (event: Event) => {
            if (event instanceof KeyboardEvent ? event.key === 'Escape' : !menuRef.current?.contains(event.target as Node)) setMenuOpen(false);
        };
        document.addEventListener('mousedown', close);
        document.addEventListener('keydown', close);
        return () => {
            document.removeEventListener('mousedown', close);
            document.removeEventListener('keydown', close);
        };
    }, [menuOpen]);

    const canEdit = useCallback((item: any) => (item.can_edit !== undefined ? Boolean(item.can_edit) : item.user_id === user?.id), [user?.id]);
    const editableItems = useMemo(() => items.filter(canEdit), [items, canEdit]);
    const selectedEditableItems = useMemo(() => editableItems.filter((item) => selectedItemIds.has(item.id)), [editableItems, selectedItemIds]);
    const selectedCount = selectedEditableItems.length;
    const isPicking = picking || selectedCount > 0;
    const allSelected = editableItems.length > 0 && selectedCount === editableItems.length;
    // Kutudaki eşyanın yeri kutusundan gelir; toplu işlem onu ayrı bir odaya koyamaz.
    const bulkPlacementLocked = bulk.box_id ? bulk.box_id !== '__NONE__' : selectedEditableItems.some((item) => item.box_id);

    const toggleItem = (id: number) => setSelectedItemIds((current) => {
        const next = new Set(current);
        if (!next.delete(id)) next.add(id);
        return next;
    });
    const stopPicking = () => {
        setPicking(false);
        setSelectedItemIds(new Set());
    };

    const handleBulkUpdate = async () => {
        if (!selectedCount || bulkSubmitting) {
            return;
        }

        const payload: Record<string, any> = {};
        if (bulk.category_id) payload.category_id = bulk.category_id;
        if (!bulkPlacementLocked && bulk.room_id) payload.room_id = bulk.room_id;
        if (!bulkPlacementLocked && bulk.location_id) payload.location_id = bulk.location_id;
        if (bulk.box_id) payload.box_id = bulk.box_id === '__NONE__' ? '' : bulk.box_id;
        if (bulk.visibility) payload.is_public = bulk.visibility === 'public';

        if (!Object.keys(payload).length) {
            setToast({
                title: t('common.error', { defaultValue: 'Error' }),
                description: t('inventory.bulk.no_fields', { defaultValue: 'Toplu işlem için en az bir alan seçin.' }),
                tone: 'warning'
            });
            return;
        }

        setBulkSubmitting(true);
        try {
            const response = await axios.post('/api/items/bulk', {
                action: 'update',
                item_ids: selectedEditableItems.map((item) => item.id),
                payload
            }, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));

            invalidateCache(ITEM_CACHE_PATTERN);
            await load();
            stopPicking();
            setBulkEditing(false);
            setBulk(EMPTY_BULK);
            setToast({
                title: t('inventory.bulk.updated_title', { defaultValue: 'Toplu güncelleme tamamlandı' }),
                description: t('inventory.bulk.updated_body', {
                    count: response.data?.updatedCount || selectedCount,
                    skipped: response.data?.skippedCount || 0,
                    defaultValue: '{{count}} eşya güncellendi. {{skipped}} eşya atlandı.'
                }),
                tone: 'success'
            });
        } catch (error) {
            setToast({
                title: t('common.error', { defaultValue: 'Error' }),
                description: getRequestErrorMessage(error, t('inventory.bulk.update_error', { defaultValue: 'Toplu güncelleme tamamlanamadı.' })),
                tone: 'danger'
            });
        } finally {
            setBulkSubmitting(false);
        }
    };

    const handleBulkDelete = async () => {
        if (!selectedCount || bulkSubmitting) {
            return;
        }

        setPendingBulkDelete(false);
        setBulkSubmitting(true);
        try {
            const response = await axios.post('/api/items/bulk', {
                action: 'delete',
                item_ids: selectedEditableItems.map((item) => item.id)
            }, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));

            invalidateCache(ITEM_CACHE_PATTERN);
            await load();
            stopPicking();
            setToast({
                title: t('inventory.bulk.deleted_title', { defaultValue: 'Toplu silme tamamlandı' }),
                description: t('inventory.bulk.deleted_body', {
                    count: response.data?.updatedCount || selectedCount,
                    skipped: response.data?.skippedCount || 0,
                    defaultValue: '{{count}} eşya silindi. {{skipped}} eşya atlandı.'
                }),
                tone: 'success'
            });
        } catch (error) {
            setToast({
                title: t('common.error', { defaultValue: 'Error' }),
                description: getRequestErrorMessage(error, t('inventory.bulk.delete_error', { defaultValue: 'Toplu silme tamamlanamadı.' })),
                tone: 'danger'
            });
        } finally {
            setBulkSubmitting(false);
        }
    };

    const handleStockAdjust = async (item: any, delta: number) => {
        if (!item?.id || stockAdjustingIds.has(item.id)) {
            return;
        }

        setStockAdjustingIds((current) => new Set(current).add(item.id));
        try {
            const response = await axios.post(`/api/items/${item.id}/stock-adjust`, {
                delta
            }, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));

            invalidateCache(ITEM_CACHE_PATTERN);
            if (response.data?.item) {
                setItems((currentItems) => currentItems.map((currentItem) => (
                    currentItem.id === item.id ? response.data.item : currentItem
                )));
            }
        } catch (error) {
            setToast({
                title: t('common.error', { defaultValue: 'Error' }),
                description: getRequestErrorMessage(error, t('inventory.stock_adjust_error', { defaultValue: 'Stok güncellenemedi.' })),
                tone: 'danger'
            });
        } finally {
            setStockAdjustingIds((current) => {
                const next = new Set(current);
                next.delete(item.id);
                return next;
            });
        }
    };

    const roomName = (room: any) => getRoomPresentation(room, language).name;
    const categoryName = (category: any) => getCategoryPresentation(category, language).name;
    const roomLocations = (roomId: string) => locations.filter((location) => !roomId || String(location.room_id || '') === roomId);

    const filterFields: Array<{ key: FilterKey; label: string; any: string; options: Option[] }> = [
        { key: 'room_id', label: t('inventory.room_filter_label'), any: t('inventory.all_rooms'), options: [...rooms.map((room): Option => [String(room.id), roomName(room)]), ['none', t('house.unplaced', { defaultValue: 'No room yet' })]] },
        { key: 'location_id', label: t('inventory.location_filter_label'), any: t('inventory.all_locations'), options: roomLocations(filter('room_id')).map((location): Option => [String(location.id), location.name]) },
        { key: 'box_id', label: t('inventory.box_filter_label'), any: t('inventory.all_boxes'), options: boxes.map((box): Option => [String(box.id), `${box.code} · ${box.name}`]) },
        { key: 'visibility', label: t('inventory.visibility_filter_label'), any: t('inventory.visibility_all'), options: [['public', t('items.form.visibility_public')], ['private', t('items.form.visibility_private')], ['mine', t('inventory.visibility_mine')], ['others', t('inventory.visibility_others')]] },
        { key: 'borrowed', label: t('inventory.borrow_filter_label'), any: t('inventory.borrow_filter_all'), options: [['borrowed', t('inventory.borrow.borrowed_badge')], ['available', t('inventory.borrow.available')], ['overdue', t('inventory.borrow.overdue_badge')]] },
        { key: 'stock', label: t('inventory.stock_filter_label'), any: t('inventory.stock_filter_all'), options: [['low', t('items.status.low_stock')], ['ok', t('inventory.stock_filter_ok')]] },
        { key: 'expiry', label: t('inventory.expiry_filter_label'), any: t('inventory.expiry_filter_all'), options: [['expired', t('items.status.expired')], ['close', t('items.status.close_to_expiry')], ['dated', t('inventory.expiry_filter_dated')], ['none', t('inventory.expiry_filter_none')]] },
        { key: 'warranty', label: t('inventory.warranty_filter_label'), any: t('inventory.warranty_filter_all'), options: [['expired', t('inventory.warranty_filter_expired')], ['close', t('inventory.warranty_filter_close')], ['active', t('inventory.warranty_filter_active')], ['none', t('inventory.warranty_filter_none')]] }
    ];
    const sortOptions = ['updated_desc', 'updated_asc', 'created_desc', 'created_asc', 'name_asc', 'name_desc', 'quantity_desc', 'quantity_asc', 'expiry_asc', 'expiry_desc'];
    const activeFields = filterFields.filter(({ key }) => filter(key));
    const isFiltered = activeFields.length > 0 || Boolean(filter('search') || filter('category_id'));
    const clearFilters = () => setFilters(Object.fromEntries(FILTER_KEYS.filter((key) => key !== 'sort').map((key) => [key, ''])));

    const closeFilters = useCallback(() => setFiltersOpen(false), []);
    const filterSelects = filterFields.map(({ key, label, any, options }) => (
        <select key={key} className={`input-field ${filter(key) ? 'is-set' : ''}`} aria-label={label} value={filter(key)} onChange={(event) => setFilters(key === 'room_id' ? { room_id: event.target.value, location_id: '' } : { [key]: event.target.value })}>
            <option value="">{any}</option>
            {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
    ));

    if (loading) return <LoadingState title={t('common.loading')} />;

    const renderPick = (item: any) => canEdit(item) && (
        <button
            type="button"
            role="checkbox"
            aria-checked={selectedItemIds.has(item.id)}
            aria-label={`${t('common.select')}: ${resolveVisibleItemTitle(item, t('inventory.untitled_item'))}`}
            className="pick"
            onClick={() => toggleItem(item.id)}
        >
            <Check aria-hidden="true" />
        </button>
    );
    // Seçim açıkken karta basmak sayfayı açmaz, eşyayı seçer.
    const pickOnClick = (item: any) => (event: ReactMouseEvent) => {
        if (!isPicking || (event.target as HTMLElement).closest('button')) return;
        event.preventDefault();
        event.stopPropagation();
        if (canEdit(item)) toggleItem(item.id);
    };

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('inventory.title')}</h1>

            <div className="filter-bar clear-top">
                <div className="chips glass" ref={glass}>
                    <div role="group" aria-label={t('inventory.category_filter_label')}>
                        <button type="button" aria-pressed={!filter('category_id')} onClick={() => setFilters({ category_id: '' })}>{t('common.all')}</button>
                        {categories.map((category) => (
                            <button key={category.id} type="button" aria-pressed={filter('category_id') === String(category.id)} onClick={() => setFilters({ category_id: filter('category_id') === String(category.id) ? '' : String(category.id) })}>
                                {categoryName(category)}
                            </button>
                        ))}
                    </div>
                </div>
                <button type="button" ref={glass} className={`round glass ${activeFields.length ? 'is-active' : ''}`} onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen} aria-label={t('common.filter')}>
                    <SlidersHorizontal />
                </button>
                <div className="filter-more" ref={menuRef}>
                    <button type="button" ref={glass} className="round glass" onClick={() => setMenuOpen(!menuOpen)} aria-expanded={menuOpen} aria-label={t('navigation.menu')}><Ellipsis /></button>
                    {menuOpen && (
                        <div className="menu">
                            <div className="shell-pref">
                                <SegmentedToggle
                                    ariaLabel={t('inventory.view_mode', { defaultValue: 'Item layout' })}
                                    value={view}
                                    onChange={(next) => { setView(next as 'grid' | 'list'); window.localStorage.setItem(VIEW_KEY, next); }}
                                    fullWidth
                                    options={[{ value: 'grid', label: t('inventory.grid_view'), icon: Grid3X3 }, { value: 'list', label: t('inventory.list_view'), icon: List }]}
                                />
                            </div>
                            <label className="shell-pref">
                                <span>{t('inventory.sort_label')}</span>
                                <select className="input-field" value={filter('sort') || DEFAULT_ITEM_SORT} onChange={(event) => setFilters({ sort: event.target.value === DEFAULT_ITEM_SORT ? '' : event.target.value })}>
                                    {sortOptions.map((option) => <option key={option} value={option}>{t(`inventory.sort_${option}`)}</option>)}
                                </select>
                            </label>
                            {editableItems.length > 0 && <button type="button" className="menu-item" onClick={() => { setPicking(true); setMenuOpen(false); }}><CircleCheck />{t('common.select')}</button>}
                            <hr />
                            <PageLink className="menu-item" to={query ? `/qr-labels?${query}` : '/qr-labels'}><QrCode />{t('inventory.qr_labels.open')}</PageLink>
                            <PageLink className="menu-item" to="/storage-labels"><Tags />{t('storage_labels.title')}</PageLink>
                            <PageLink className="menu-item" to="/service"><ShieldCheck />{t('navigation.service')}</PageLink>
                            <PageLink className="menu-item" to="/notifications"><Bell />{t('navigation.notifications')}</PageLink>
                        </div>
                    )}
                </div>
            </div>

            {filtersOpen && !isPhone && <div className="filter-panel">{filterSelects}</div>}
            <ModalDialog
                isOpen={filtersOpen && isPhone}
                title={t('common.filter')}
                onClose={closeFilters}
                footer={(
                    <>
                        {isFiltered && <button type="button" className="btn-secondary" onClick={clearFilters}>{t('common.clear')}</button>}
                        <button type="button" className="btn-primary" onClick={closeFilters}>{t('inventory.show_results', { count: items.length, defaultValue: 'Show {{count}} items' })}</button>
                    </>
                )}
            >
                <div className="grid gap-2">{filterSelects}</div>
            </ModalDialog>

            {(activeFields.length > 0 || filter('search')) && (
                <div className="filter-tokens">
                    {filter('search') && <button type="button" onClick={() => setFilters({ search: '' })}>“{filter('search')}”<X aria-label={t('dashboard.filters.remove')} /></button>}
                    {activeFields.map(({ key, options, any }) => (
                        <button key={key} type="button" onClick={() => setFilters(key === 'room_id' ? { room_id: '', location_id: '' } : { [key]: '' })}>
                            {options.find(([value]) => value === filter(key))?.[1] || any}<X aria-label={t('dashboard.filters.remove')} />
                        </button>
                    ))}
                </div>
            )}

            {items.length === 0 && !refreshing ? (
                <EmptyState
                    title={isFiltered ? t('inventory.empty_filter_title') : t('inventory.empty_title')}
                    description={isFiltered ? t('inventory.empty_filter') : t('inventory.empty_msg')}
                    actions={isFiltered
                        ? <button type="button" className="btn-secondary" onClick={clearFilters}>{t('dashboard.filters.remove')}</button>
                        : <PageLink to="/items/new" className="btn-primary"><Plus />{t('navigation.new_item')}</PageLink>}
                />
            ) : view === 'grid' ? (
                <div className={`item-grid ${isPicking ? 'is-picking' : ''}`} aria-busy={refreshing && !items.length}>
                    {items.map((item) => (
                        <div key={item.id} className={`item-cell ${selectedItemIds.has(item.id) ? 'is-picked' : ''}`} onClickCapture={pickOnClick(item)}>
                            <ItemCard item={item} showQuantity />
                            {renderPick(item)}
                        </div>
                    ))}
                </div>
            ) : (
                <div className="item-rows" aria-busy={refreshing && !items.length}>
                    {items.map((item) => {
                        const status = itemStatus(item, t);
                        return (
                            <div key={item.id} className="item-row" onClickCapture={pickOnClick(item)}>
                                {isPicking && renderPick(item)}
                                <PageLink to={`/items/${item.id}`} state={{ item }} heroId={item.id}>
                                    <ItemThumb className="is-small" src={item.thumbnail_path || item.photo_path} icon={item.category_icon} heroId={item.id} />
                                    <span className="item-row-copy">
                                        <strong>{resolveVisibleItemTitle(item, t('inventory.untitled_item'))}</strong>
                                        <small>{itemPlace(item, language)}</small>
                                    </span>
                                    <span className={`item-row-side ${status?.warning ? 'is-warn' : ''}`}>{status?.label || (item.category_name ? categoryName({ id: item.category_id, name: item.category_name }) : '')}</span>
                                </PageLink>
                                {canEdit(item) ? (
                                    <span className="stepper is-small">
                                        <button type="button" onClick={() => handleStockAdjust(item, -1)} disabled={stockAdjustingIds.has(item.id) || Number(item.quantity || 0) <= 0} aria-label={t('inventory.stock_decrease')}><Minus /></button>
                                        <output>{item.quantity}</output>
                                        <button type="button" onClick={() => handleStockAdjust(item, 1)} disabled={stockAdjustingIds.has(item.id)} aria-label={t('inventory.stock_increase')}><Plus /></button>
                                    </span>
                                ) : <span className="tabular-nums">{item.quantity}</span>}
                            </div>
                        );
                    })}
                </div>
            )}

            {isPicking && (
                <div className="bulk-bar glass" ref={glass} role="toolbar" aria-label={t('common.select')}>
                    <span aria-live="polite">{selectedCount} {t('inventory.bulk.selected_short')}</span>
                    <button type="button" className="is-optional" onClick={() => setSelectedItemIds(allSelected ? new Set() : new Set(editableItems.map((item) => item.id)))}>
                        {allSelected ? t('common.clear') : t('common.all')}
                    </button>
                    <button type="button" disabled={!selectedCount} onClick={() => setBulkEditing(true)}><SquarePen />{t('common.edit')}</button>
                    <button type="button" disabled={!selectedCount} onClick={() => setPendingBulkDelete(true)} aria-label={t('common.delete')}><Trash2 /></button>
                    <button type="button" onClick={stopPicking} aria-label={t('common.close')}><X /></button>
                </div>
            )}

            <ModalDialog
                isOpen={bulkEditing}
                title={`${selectedCount} ${t('inventory.bulk.selected_short')}`}
                onClose={() => !bulkSubmitting && setBulkEditing(false)}
                footer={(
                    <>
                        <button type="button" className="btn-secondary" onClick={() => setBulkEditing(false)} disabled={bulkSubmitting}>{t('common.cancel')}</button>
                        <button type="button" className="btn-primary" onClick={handleBulkUpdate} disabled={bulkSubmitting}>{bulkSubmitting ? t('common.loading') : t('inventory.bulk.apply')}</button>
                    </>
                )}
            >
                <div className="grid gap-2.5">
                    <select className="input-field" aria-label={t('items.form.category')} value={bulk.category_id} onChange={(event) => setBulk({ ...bulk, category_id: event.target.value })}>
                        <option value="">{t('inventory.bulk.keep_category')}</option>
                        {categories.map((category) => <option key={category.id} value={category.id}>{categoryName(category)}</option>)}
                    </select>
                    <select className="input-field" aria-label={t('items.form.box')} value={bulk.box_id} onChange={(event) => setBulk({ ...bulk, box_id: event.target.value, ...(event.target.value && event.target.value !== '__NONE__' ? { room_id: '', location_id: '' } : {}) })}>
                        <option value="">{t('inventory.bulk.keep_box')}</option>
                        <option value="__NONE__">{t('items.form.no_box')}</option>
                        {boxes.map((box) => <option key={box.id} value={box.id}>{box.code} · {box.name}</option>)}
                    </select>
                    <select className="input-field" aria-label={t('items.form.room')} disabled={bulkPlacementLocked} value={bulkPlacementLocked ? '' : bulk.room_id} onChange={(event) => setBulk({ ...bulk, room_id: event.target.value, location_id: '' })}>
                        <option value="">{bulkPlacementLocked ? t('inventory.bulk.room_follows_box') : t('inventory.bulk.keep_room')}</option>
                        {rooms.map((room) => <option key={room.id} value={room.id}>{roomName(room)}</option>)}
                    </select>
                    <select className="input-field" aria-label={t('items.form.location')} disabled={bulkPlacementLocked} value={bulkPlacementLocked ? '' : bulk.location_id} onChange={(event) => setBulk({ ...bulk, location_id: event.target.value })}>
                        <option value="">{bulkPlacementLocked ? t('inventory.bulk.location_follows_box') : t('inventory.bulk.keep_location')}</option>
                        {roomLocations(bulk.room_id).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
                    </select>
                    <select className="input-field" aria-label={t('items.form.visibility')} value={bulk.visibility} onChange={(event) => setBulk({ ...bulk, visibility: event.target.value })}>
                        <option value="">{t('inventory.bulk.keep_visibility')}</option>
                        <option value="public">{t('items.form.visibility_public')}</option>
                        <option value="private">{t('items.form.visibility_private')}</option>
                    </select>
                </div>
            </ModalDialog>

            <ConfirmDialog
                isOpen={pendingBulkDelete}
                title={t('inventory.bulk.delete_title')}
                description={t('inventory.bulk.delete_description', { count: selectedCount })}
                tone="danger"
                confirmLabel={t('common.delete')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                onClose={() => setPendingBulkDelete(false)}
                onConfirm={handleBulkDelete}
                confirming={bulkSubmitting}
            />

            <FloatingToast open={Boolean(toast)} title={toast?.title} description={toast?.description} tone={toast?.tone} onClose={() => setToast(null)} />
        </>
    );
}
