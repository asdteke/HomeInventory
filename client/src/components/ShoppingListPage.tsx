import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Minus, Plus, Trash2, X } from 'lucide-react';
import ItemThumb from './ItemThumb';
import { EmptyState, LoadingState } from './ProductUI';
import { ConfirmDialog } from './ModalDialog';
import { FloatingToastStack, ToastTone } from './FloatingToast';
import { useListMotion } from '../hooks/useListMotion';
import { useToastQueue } from '../hooks/useToastQueue';
import { fetchWithCache, getCachedData, hasCache, invalidateCache } from '../utils/apiCache';
import { itemPlace } from '../utils/itemPlace';

interface ShoppingItem {
    id: number;
    item_id?: number;
    item_name: string;
    quantity: number;
    is_completed: number;
    house_key?: string;
    created_at?: string;
}

interface SuggestionItem {
    item_id: number;
    item_name: string;
    current_quantity: number;
    min_quantity: number;
    suggested_quantity: number;
}

interface InventoryItem {
    id: number;
    name: string;
    quantity: number;
    min_quantity: number;
    room_id?: number | null;
    room_name?: string;
    location_name?: string;
    box_name?: string;
    thumbnail_path?: string | null;
    category_icon?: string | null;
}

/** İşaretin çizilip adın üstünün çizilmesine yetecek süre; satır bundan sonra yerine kayar. */
const SHOPPING_ITEM_EXIT_MS = 380;
const DISMISSED_STOCK_SUGGESTIONS_KEY = 'shopping_dismissed_stock_suggestions_v1';

function readDismissedStockSuggestionSignature() {
    if (typeof window === 'undefined') {
        return '';
    }

    return window.localStorage.getItem(DISMISSED_STOCK_SUGGESTIONS_KEY) || '';
}

const SHOPPING_URL = '/api/shopping';
const ITEM_OPTIONS_URL = '/api/items/options';
const ITEM_CACHE_PATTERN = /^\/api\/items/;
const DASHBOARD_SUMMARY_URL = '/api/items/dashboard-summary';
const NOTICES_URL = '/api/notifications';
const PICKER_LIMIT = 60;

export default function ShoppingListPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';

    // Initialize states from SWR cache
    const [items, setItems] = useState<ShoppingItem[]>(() => getCachedData(SHOPPING_URL)?.items || []);
    const [suggestions, setSuggestions] = useState<SuggestionItem[]>(() => getCachedData(SHOPPING_URL)?.suggestions || []);
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>(() => getCachedData(ITEM_OPTIONS_URL)?.items || []);

    const isInitiallyLoaded = hasCache(SHOPPING_URL) && hasCache(ITEM_OPTIONS_URL);
    const [loading, setLoading] = useState(!isInitiallyLoaded);
    const [completingIds, setCompletingIds] = useState<Set<number>>(new Set());

    // Form inputs
    const [itemName, setItemName] = useState('');
    const [quantity, setQuantity] = useState(1);
    const [addingItem, setAddingItem] = useState(false);
    const [selectedItemId, setSelectedItemId] = useState('');
    const [pickerOpen, setPickerOpen] = useState(false);
    const [activeOption, setActiveOption] = useState(-1);
    const inputRef = useRef<HTMLInputElement>(null);

    // Modal & Toast states
    const [deletingItem, setDeletingItem] = useState<ShoppingItem | null>(null);
    const [completedChoice, setCompletedChoice] = useState<boolean | null>(null);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [announcement, setAnnouncement] = useState('');
    // Sunucuya gidip henüz dönmemiş işaretler; araya giren yenileme bunları geri almasın.
    const pendingRef = useRef(new Map<number, Partial<ShoppingItem>>());
    const { toasts, showToast: enqueueToast, closeToast } = useToastQueue();
    const [isBulkAdding, setIsBulkAdding] = useState(false);
    const [dismissedStockSuggestionSignature, setDismissedStockSuggestionSignature] = useState(readDismissedStockSuggestionSignature);

    const showToast = (msg: string, type: ToastTone = 'success') => {
        enqueueToast({
            title: type === 'danger' ? t('common.error', { defaultValue: 'Something went wrong' }) : t('common.success', { defaultValue: 'Updated' }),
            description: msg,
            tone: type
        });
    };

    const fetchShoppingData = async () => {
        try {
            await Promise.all([
                fetchWithCache(SHOPPING_URL, (data) => {
                    setItems((data.items || []).map((item: ShoppingItem) => ({ ...item, ...pendingRef.current.get(item.id) })));
                    setSuggestions(data.suggestions || []);
                }),
                fetchWithCache(ITEM_OPTIONS_URL, (data) => {
                    setInventoryItems(data.items || []);
                })
            ]);
        } catch (error) {
            console.error('Fetch shopping list error:', error);
            showToast(t('shopping.toast.fetch_error', { defaultValue: 'Alışveriş listesi yüklenirken hata oluştu.' }), 'danger');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchShoppingData();
    }, []);

    const activeItems = useMemo(() => items.filter(item => item.is_completed === 0), [items]);
    const completedItems = useMemo(() => items.filter(item => item.is_completed === 1), [items]);
    const stockSuggestionSignature = useMemo(() => suggestions
        .map((suggestion) => [
            suggestion.item_id,
            suggestion.current_quantity,
            suggestion.min_quantity,
            suggestion.suggested_quantity
        ].join(':'))
        .sort()
        .join('|'), [suggestions]);
    const showStockSuggestions = suggestions.length > 0
        && dismissedStockSuggestionSignature !== stockSuggestionSignature;

    const dismissStockSuggestions = () => {
        setDismissedStockSuggestionSignature(stockSuggestionSignature);
        window.localStorage.setItem(DISMISSED_STOCK_SUGGESTIONS_KEY, stockSuggestionSignature);
    };

    const handleAddManualItem = async (e: React.FormEvent) => {
        e.preventDefault();

        const selectedItem = selectedItemId ? inventoryItems.find((item) => item.id.toString() === selectedItemId) : undefined;
        const name = selectedItem?.name || itemName.trim();
        if (!name) {
            showToast(t('shopping.toast.empty_name'), 'danger');
            inputRef.current?.focus();
            return;
        }
        const payload: { item_name: string; quantity: number; item_id?: number } = { item_name: name, quantity: Math.max(1, quantity) };
        if (selectedItem) payload.item_id = selectedItem.id;

        setPickerOpen(false);
        setAddingItem(true);
        try {
            await axios.post('/api/shopping', payload);
            setAnnouncement(t('shopping.toast.added'));
            setItemName('');
            setSelectedItemId('');
            setQuantity(1);
            invalidateCache(SHOPPING_URL);
            if (payload.item_id) {
                invalidateCache(DASHBOARD_SUMMARY_URL);
            }
            fetchShoppingData();
        } catch (error) {
            console.error('Add manual item error:', error);
            showToast(t('shopping.toast.add_error', { defaultValue: 'Ürün eklenirken bir hata oluştu.' }), 'danger');
        } finally {
            setAddingItem(false);
        }
    };

    const handleAddSuggestion = async (suggestion: SuggestionItem) => {
        try {
            await axios.post('/api/shopping', {
                item_id: suggestion.item_id,
                item_name: suggestion.item_name,
                quantity: suggestion.suggested_quantity
            });
            setAnnouncement(t('shopping.toast.added_suggestion', { name: suggestion.item_name }));
            invalidateCache(SHOPPING_URL);
            invalidateCache(DASHBOARD_SUMMARY_URL);
            fetchShoppingData();
        } catch (error) {
            console.error('Add suggestion error:', error);
            showToast(t('shopping.toast.add_error', { defaultValue: 'Ürün eklenirken bir hata oluştu.' }), 'danger');
        }
    };

    const handleBulkAddLowStock = async () => {
        if (suggestions.length === 0) return;
        setIsBulkAdding(true);
        try {
            const res = await axios.post('/api/shopping/add-low-stock');
            showToast(t('shopping.toast.bulk_added', {
                count: res.data.addedCount,
                defaultValue: `${res.data.addedCount} adet eksik stoklu ürün listeye eklendi.`
            }));
            invalidateCache(SHOPPING_URL);
            invalidateCache(DASHBOARD_SUMMARY_URL);
            fetchShoppingData();
        } catch (error) {
            console.error('Bulk add low stock error:', error);
            showToast(t('shopping.toast.bulk_error', { defaultValue: 'Eksik stoklu ürünler eklenirken hata oluştu.' }), 'danger');
        } finally {
            setIsBulkAdding(false);
        }
    };

    const patchItem = (id: number, patch: Partial<ShoppingItem>) => setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));

    const handleToggleComplete = async (item: ShoppingItem) => {
        if (completingIds.has(item.id)) return;
        const newStatus = item.is_completed === 1 ? 0 : 1;

        setEditingId(null);
        setCompletingIds((current) => new Set(current).add(item.id));
        const settle = () => setCompletingIds((current) => {
            const next = new Set(current);
            next.delete(item.id);
            return next;
        });
        let moved = false;
        const transitionTimer = window.setTimeout(() => {
            moved = true;
            pendingRef.current.set(item.id, { ...pendingRef.current.get(item.id), is_completed: newStatus });
            patchItem(item.id, { is_completed: newStatus });
            settle();
        }, SHOPPING_ITEM_EXIT_MS);

        try {
            await axios.put(`/api/shopping/${item.id}`, { is_completed: newStatus });
            // Satır yerine geçmeden listeyi yenileme; hareket yarıda kesilir.
            if (!moved) await new Promise((resolve) => { window.setTimeout(resolve, SHOPPING_ITEM_EXIT_MS); });
            pendingRef.current.delete(item.id);
            if (item.item_id) {
                invalidateCache(ITEM_CACHE_PATTERN);
                invalidateCache(NOTICES_URL);
            }
            invalidateCache(SHOPPING_URL);
            fetchShoppingData();
            setAnnouncement(t(newStatus === 1 ? 'shopping.toast.completed' : 'shopping.toast.reactivated', { name: item.item_name }));
        } catch (error) {
            console.error('Toggle complete error:', error);
            window.clearTimeout(transitionTimer);
            pendingRef.current.delete(item.id);
            patchItem(item.id, { is_completed: item.is_completed });
            settle();
            showToast(t('shopping.toast.update_error'), 'danger');
        }
    };

    const handleUpdateQuantity = async (item: ShoppingItem, delta: number) => {
        const newQty = Math.max(1, item.quantity + delta);
        if (newQty === item.quantity) return;

        const pending = { ...pendingRef.current.get(item.id), quantity: newQty };
        pendingRef.current.set(item.id, pending);
        patchItem(item.id, { quantity: newQty });
        // Art arda basışlarda yalnız son istek bekleyen değeri kaldırır.
        const release = () => pendingRef.current.get(item.id) === pending && pendingRef.current.delete(item.id);
        try {
            await axios.put(`/api/shopping/${item.id}`, { quantity: newQty });
            release();
            if (item.item_id && item.is_completed === 1) invalidateCache(ITEM_CACHE_PATTERN);
        } catch (error) {
            console.error('Update quantity error:', error);
            release();
            showToast(t('shopping.toast.update_error'), 'danger');
        }
        invalidateCache(SHOPPING_URL);
        fetchShoppingData();
    };

    const handleDeleteItem = async () => {
        if (!deletingItem) return;
        try {
            await axios.delete(`/api/shopping/${deletingItem.id}`);
            showToast(t('shopping.toast.deleted', { defaultValue: 'Ürün listeden silindi.' }));
            if (deletingItem.item_id) {
                invalidateCache(DASHBOARD_SUMMARY_URL);
            }
            invalidateCache(SHOPPING_URL);
            setDeletingItem(null);
            fetchShoppingData();
        } catch (error) {
            console.error('Delete item error:', error);
            showToast(t('shopping.toast.delete_error', { defaultValue: 'Silme işlemi sırasında hata oluştu.' }), 'danger');
        }
    };

    const handleClearCompleted = async () => {
        if (completedItems.length === 0) return;
        try {
            await Promise.all(completedItems.map(item => axios.delete(`/api/shopping/${item.id}`)));
            showToast(t('shopping.toast.cleared_completed', { defaultValue: 'Alınan ürünler temizlendi.' }));
            invalidateCache(SHOPPING_URL);
            fetchShoppingData();
        } catch (error) {
            console.error('Clear completed error:', error);
            showToast(t('shopping.toast.clear_error', { defaultValue: 'Temizleme sırasında hata oluştu.' }), 'danger');
        }
    };

    const itemsById = useMemo(() => new Map(inventoryItems.map((item) => [Number(item.id), item])), [inventoryItems]);
    const query = itemName.trim().toLocaleLowerCase(language);
    const options = useMemo(() => (pickerOpen && !selectedItemId
        ? inventoryItems.filter((item) => item.name.toLocaleLowerCase(language).includes(query)).slice(0, query ? 6 : PICKER_LIMIT)
        : []), [inventoryItems, language, pickerOpen, query, selectedItemId]);
    const isCompletedOpen = completedChoice ?? completedItems.length <= 8;
    const listRef = useListMotion<HTMLDivElement>([
        activeItems.map((item) => item.id), completedItems.map((item) => item.id), showStockSuggestions && stockSuggestionSignature, isCompletedOpen
    ].join('|'));
    const closeDelete = useCallback(() => setDeletingItem(null), []);

    const pickOption = (item: InventoryItem) => {
        setSelectedItemId(String(item.id));
        setItemName(item.name);
        setQuantity(Math.max(1, item.min_quantity - item.quantity));
        setPickerOpen(false);
        setActiveOption(-1);
        inputRef.current?.focus();
    };
    const handleComposerKey = (event: React.KeyboardEvent) => {
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            if (!pickerOpen) setPickerOpen(true);
            else if (options.length) setActiveOption((current) => (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length);
        } else if (event.key === 'Enter' && options[activeOption]) {
            event.preventDefault();
            pickOption(options[activeOption]);
        } else if (event.key === 'Escape') {
            setPickerOpen(false);
            setActiveOption(-1);
        }
    };

    if (loading) return <LoadingState title={t('common.loading')} />;

    const row = (item: ShoppingItem) => {
        const linked = item.item_id ? itemsById.get(Number(item.item_id)) : undefined;
        const done = item.is_completed === 1;
        const checked = completingIds.has(item.id) ? !done : done;
        const editing = editingId === item.id;
        return (
            <li key={item.id} className={`line shop-row ${checked ? 'is-checked' : ''} ${editing ? 'is-editing' : ''}`} data-move={`s${item.id}`} data-move-from={item.item_id ? `i${item.item_id}` : undefined}>
                <button type="button" role="checkbox" aria-checked={checked} className="shop-hit" onClick={() => handleToggleComplete(item)} aria-label={`${item.item_name}, ${item.quantity}`} title={t(done ? 'shopping.actions.reactivate_item' : 'shopping.actions.mark_completed')}>
                    <span className="shop-tick" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m6.5 12.5 3.8 3.8 7.2-8.1" pathLength="1" /></svg></span>
                    <span className="line-copy">
                        <strong><span className="shop-name">{item.item_name}</span></strong>
                        {linked && <small>{t('shopping.form.current_stock')}: {linked.quantity}</small>}
                    </span>
                    {linked && <ItemThumb className="is-small" src={linked.thumbnail_path} icon={linked.category_icon} />}
                </button>
                {done ? <span className="line-side">{item.quantity}</span> : (
                    <button type="button" className="shop-qty" aria-expanded={editing} aria-label={`${t('shopping.form.quantity')}: ${item.quantity}`} onClick={() => setEditingId(editing ? null : item.id)}>{item.quantity}</button>
                )}
                <div className={`shop-tools ${done ? 'is-open' : ''}`}>
                    {!done && (
                        <span className="stepper">
                            <button type="button" onClick={() => handleUpdateQuantity(item, -1)} disabled={item.quantity <= 1} aria-label={t('shopping.actions.decrease_qty')}><Minus /></button>
                            <output>{item.quantity}</output>
                            <button type="button" onClick={() => handleUpdateQuantity(item, 1)} aria-label={t('shopping.actions.increase_qty')}><Plus /></button>
                        </span>
                    )}
                    <button type="button" className="icon-btn is-danger" onClick={() => setDeletingItem(item)} aria-label={`${t('common.delete')}: ${item.item_name}`}><Trash2 /></button>
                </div>
            </li>
        );
    };

    return (
        <div ref={listRef}>
            <h1 className="page-title-lg clear-top truncate">{t('navigation.shopping')}</h1>
            <p className="sr-only" role="status">{announcement}</p>

            <form onSubmit={handleAddManualItem} noValidate className="shop-add" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setPickerOpen(false); }}>
                <div className="shop-field">
                    <input
                        ref={inputRef}
                        type="text"
                        role="combobox"
                        aria-expanded={options.length > 0}
                        aria-controls="shop-options"
                        aria-autocomplete="list"
                        aria-activedescendant={options[activeOption] ? `shop-option-${options[activeOption].id}` : undefined}
                        aria-label={t('shopping.form.item_name')}
                        autoComplete="off"
                        enterKeyHint="done"
                        className="input-field"
                        placeholder={t('shopping.form.item_name_placeholder')}
                        value={itemName}
                        onChange={(event) => { setItemName(event.target.value); setSelectedItemId(''); setActiveOption(-1); setPickerOpen(Boolean(event.target.value.trim())); }}
                        onKeyDown={handleComposerKey}
                    />
                    <button type="button" className="icon-btn" aria-label={t('shopping.form.select_inventory_item')} aria-expanded={pickerOpen} onClick={() => { if (selectedItemId) { setSelectedItemId(''); setItemName(''); } setPickerOpen(!pickerOpen); inputRef.current?.focus(); }}><ChevronDown /></button>
                    {options.length > 0 && (
                        <ul id="shop-options" role="listbox" aria-label={t('shopping.form.select_inventory_item')} className="menu shop-options">
                            {options.map((item, index) => (
                                <li key={item.id} id={`shop-option-${item.id}`} role="option" aria-selected={index === activeOption} className="palette-entry" onMouseDown={(event) => event.preventDefault()} onMouseEnter={() => setActiveOption(index)} onClick={() => pickOption(item)}>
                                    <ItemThumb src={item.thumbnail_path} icon={item.category_icon} />
                                    <span className="palette-copy"><strong>{item.name}</strong><small>{itemPlace(item, language)}</small></span>
                                    <span className="palette-meta">{t('shopping.form.current_stock')}: {item.quantity}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    {pickerOpen && inventoryItems.length === 0 && !query && <p className="menu shop-options p-4!">{t('shopping.form.no_inventory_items')}</p>}
                </div>
                <span className="stepper">
                    <button type="button" onClick={() => setQuantity(Math.max(1, quantity - 1))} disabled={quantity <= 1} aria-label={t('shopping.actions.decrease_qty')}><Minus /></button>
                    <input type="text" inputMode="numeric" value={quantity} onFocus={(event) => event.target.select()} onChange={(event) => setQuantity(Math.max(1, parseInt(event.target.value, 10) || 1))} aria-label={t('shopping.form.quantity')} />
                    <button type="button" onClick={() => setQuantity(quantity + 1)} aria-label={t('shopping.actions.increase_qty')}><Plus /></button>
                </span>
                <button type="submit" disabled={addingItem} className="btn-primary">{t('common.add')}</button>
            </form>

            <div className={`shop ${showStockSuggestions ? 'has-side' : ''}`}>
                <section className="shop-list" aria-label={t('shopping.sections.active_list')}>
                    {activeItems.length === 0 ? <EmptyState title={t('shopping.empty.title')} /> : <ul className="lines is-single">{activeItems.map(row)}</ul>}
                </section>

                {showStockSuggestions && (
                    <section className="shop-side" aria-labelledby="shop-low">
                        <div className="heading-row">
                            <h2 id="shop-low">{t('home.running_low', { defaultValue: 'Running low' })}</h2>
                            <button type="button" className="icon-btn" onClick={dismissStockSuggestions} aria-label={t('common.close')}><X /></button>
                        </div>
                        <div className="lines is-single">
                            {suggestions.map((suggestion) => {
                                const item = itemsById.get(Number(suggestion.item_id));
                                return (
                                    <div key={suggestion.item_id} className="line" data-move={`i${suggestion.item_id}`}>
                                        <ItemThumb className="is-small" src={item?.thumbnail_path} icon={item?.category_icon} />
                                        <span className="line-copy">
                                            <strong>{suggestion.item_name}</strong>
                                            <small title={t('shopping.suggestions.stock_status', { current: suggestion.current_quantity, min: suggestion.min_quantity })}><span className="is-warn">{suggestion.current_quantity}/{suggestion.min_quantity}</span></small>
                                        </span>
                                        <button type="button" className="btn-secondary btn-sm" onClick={() => handleAddSuggestion(suggestion)} aria-label={`${suggestion.item_name}: ${t('shopping.suggestions.add_qty', { qty: suggestion.suggested_quantity })}`}><Plus />{suggestion.suggested_quantity}</button>
                                    </div>
                                );
                            })}
                        </div>
                        <button type="button" onClick={handleBulkAddLowStock} disabled={isBulkAdding} className="btn-secondary w-full mt-4">{t('shopping.suggestions.add_all')}</button>
                    </section>
                )}

                {completedItems.length > 0 && (
                    <section className="shop-done" aria-labelledby="shop-done">
                        <div className="heading-row">
                            <h2><button type="button" id="shop-done" className="shop-fold" aria-expanded={isCompletedOpen} onClick={() => setCompletedChoice(!isCompletedOpen)}>{t('shopping.sections.completed_list', { count: completedItems.length })}<ChevronDown /></button></h2>
                            <button type="button" className="btn-ghost btn-sm" onClick={handleClearCompleted}>{t('common.clear')}</button>
                        </div>
                        {isCompletedOpen && <ul className="lines is-single">{completedItems.map(row)}</ul>}
                    </section>
                )}
            </div>

            <ConfirmDialog
                isOpen={!!deletingItem}
                title={t('shopping.modal.delete_title')}
                description={t('shopping.modal.delete_desc', { name: deletingItem?.item_name })}
                confirmLabel={t('common.delete')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                onClose={closeDelete}
                onConfirm={handleDeleteItem}
                tone="danger"
            />

            <FloatingToastStack toasts={toasts} onClose={closeToast} />
        </div>
    );
}
