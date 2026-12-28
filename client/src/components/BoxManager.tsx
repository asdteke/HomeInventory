import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import {
    Archive,
    ArchiveRestore,
    Box,
    Check,
    CircleCheck,
    Lock,
    Move,
    PackageMinus,
    Pencil,
    Plus,
    Printer,
    Rows3,
    SlidersHorizontal,
    Trash2,
    X
} from 'lucide-react';
import BackButton from './BackButton';
import BoxEditorDialog, { type BoxRecord } from './BoxEditorDialog';
import CreatableLocationSelect from './CreatableLocationSelect';
import FloatingToast from './FloatingToast';
import FullscreenImage from './FullscreenImage';
import ItemCard from './ItemCard';
import ItemThumb from './ItemThumb';
import ModalDialog, { ConfirmDialog } from './ModalDialog';
import { OrganizeBar } from './OrganizationHub';
import OverflowMenu, { type MenuAction } from './OverflowMenu';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import SearchInput from './SearchInput';
import SecureImage from './SecureImage';
import { useItemIndex, type IndexedItem } from '../hooks/useItemIndex';
import { glass } from '../lib/glass';
import { invalidateCache } from '../utils/apiCache';
import { getCategoryPresentation } from '../utils/categoryDisplay';
import { itemPlace } from '../utils/itemPlace';
import { getRoomPresentation } from '../utils/roomDisplay';

const MOSAIC_SIZE = 4;
const MAX_BULK_BOXES = 100;

function safeBoxLocationName(box?: BoxRecord | null) {
    return isBoxPublic(box)
        && box?.location_is_public !== undefined
        && !Boolean(box.location_is_public)
        ? null
        : box?.location_name;
}

function boxPlace(box: BoxRecord, language?: string) {
    return itemPlace({ room_id: box.room_id, room_name: box.room_name, location_name: safeBoxLocationName(box) }, language);
}

function isBoxPublic(box?: BoxRecord | null) {
    return box?.is_public === undefined ? true : Boolean(box.is_public);
}

function getBoxItemCount(box?: BoxRecord | null) {
    return Number(box?.total_item_count ?? box?.item_count ?? 0);
}

function canManageBox(box?: BoxRecord | null) {
    return Boolean(box?.can_manage ?? box?.can_edit);
}

function isLocationPublic(location: any) {
    return location?.is_public === undefined ? true : Boolean(location.is_public);
}

export default function BoxManager() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();
    const currentLanguage = i18n.resolvedLanguage || i18n.language;
    const [boxes, setBoxes] = useState<BoxRecord[]>([]);
    const [rooms, setRooms] = useState<any[]>([]);
    const [locations, setLocations] = useState<any[]>([]);
    const [categories, setCategories] = useState<any[]>([]);
    const [detailBox, setDetailBox] = useState<BoxRecord | null>(null);
    const [items, setItems] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [listSearch, setListSearch] = useState('');
    const [detailSearch, setDetailSearch] = useState('');
    const [occupancy, setOccupancy] = useState('');
    const [roomFilter, setRoomFilter] = useState('');
    const [locationFilter, setLocationFilter] = useState('');
    const [archiveView, setArchiveView] = useState<'active' | 'archived'>('active');
    const [filtersOpen, setFiltersOpen] = useState(false);
    const [categoryFilter, setCategoryFilter] = useState('');
    const [selectionMode, setSelectionMode] = useState(false);
    const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
    const [moveDestination, setMoveDestination] = useState('');
    const [movingItems, setMovingItems] = useState(false);
    const [selectingBoxes, setSelectingBoxes] = useState(false);
    const [selectedBoxIds, setSelectedBoxIds] = useState<Set<number>>(new Set());
    const [bulkAction, setBulkAction] = useState<'create' | 'move' | null>(null);
    const [bulkBoxText, setBulkBoxText] = useState('');
    const [bulkRoom, setBulkRoom] = useState('');
    const [bulkLocation, setBulkLocation] = useState('');
    const [bulkPublic, setBulkPublic] = useState(true);
    const [bulkReview, setBulkReview] = useState(false);
    const [bulkMoveTargets, setBulkMoveTargets] = useState<BoxRecord[]>([]);
    const [editorOpen, setEditorOpen] = useState(false);
    const [editingBox, setEditingBox] = useState<BoxRecord | null>(null);
    const [saving, setSaving] = useState(false);
    const [deleteBox, setDeleteBox] = useState<BoxRecord | null>(null);
    const [deleteDestination, setDeleteDestination] = useState('');
    const [deleteMode, setDeleteMode] = useState<'move' | 'unassign'>('move');
    const [placementOpen, setPlacementOpen] = useState(false);
    const [placementRoom, setPlacementRoom] = useState('');
    const [placementLocation, setPlacementLocation] = useState('');
    const [addItemsOpen, setAddItemsOpen] = useState(false);
    const [availableItems, setAvailableItems] = useState<any[]>([]);
    const [pickerSearch, setPickerSearch] = useState('');
    const [pickerSelected, setPickerSelected] = useState<Set<number>>(new Set());
    const [pickerLoading, setPickerLoading] = useState(false);
    const [toast, setToast] = useState<any>(null);

    const itemIndex = useItemIndex(!id);
    const previewsByCode = useMemo(() => {
        const groups = new Map<string, IndexedItem[]>();
        const byPhoto = [...itemIndex].sort((a, b) => Number(Boolean(b.thumbnail_path)) - Number(Boolean(a.thumbnail_path)));
        for (const item of byPhoto) {
            if (!item.box_code) continue;
            const group = groups.get(item.box_code) || [];
            if (group.length < MOSAIC_SIZE) groups.set(item.box_code, [...group, item]);
        }
        return groups;
    }, [itemIndex]);

    const getBoxActionError = (error: unknown, fallback: string) => {
        const status = axios.isAxiosError(error) ? error.response?.status : undefined;
        const errorCode = axios.isAxiosError(error)
            ? String(error.response?.data?.code || '').trim()
            : '';
        if (errorCode === 'BOX_CODE_DUPLICATE') return t('boxes.conflict_error');
        if (errorCode === 'BOX_STALE') return t('boxes.stale_error');
        if (errorCode === 'BOX_VISIBILITY_CONFLICT') return t('boxes.visibility_conflict_error');
        if (errorCode === 'BOX_DESTINATION_PRIVATE') return t('boxes.destination_private_error');
        if (errorCode === 'BOX_NOT_EMPTY') return t('boxes.not_empty_error');
        if (errorCode === 'BOX_PLACEMENT_CONFLICT') return t('boxes.conflict_error');
        if (status === 403) return t('boxes.permission_error');
        if (status === 409 || status === 412) return t('boxes.conflict_error');
        return fallback;
    };

    const loadOptions = async () => {
        const [boxResponse, roomResponse, locationResponse, categoryResponse] = await Promise.all([
            axios.get('/api/boxes?archived=include'),
            axios.get('/api/rooms'),
            axios.get('/api/locations'),
            axios.get('/api/categories')
        ]);
        setBoxes(boxResponse.data.boxes || []);
        setRooms(roomResponse.data.rooms || []);
        setLocations(locationResponse.data.locations || []);
        setCategories(categoryResponse.data.categories || []);
    };

    const loadDetail = async () => {
        if (!id) return;
        const params = new URLSearchParams();
        if (detailSearch.trim()) params.set('search', detailSearch.trim());
        if (categoryFilter) params.set('category_id', categoryFilter);
        const response = await axios.get(`/api/boxes/${id}${params.toString() ? `?${params}` : ''}`);
        setDetailBox(response.data.box);
        setItems(response.data.items || []);
        setSelectedIds((current) => new Set([...current].filter((itemId) =>
            (response.data.items || []).some((item: any) => item.id === itemId && item.can_edit)
        )));
    };

    const loadPage = async () => {
        setLoading(true);
        setLoadError('');
        try {
            await Promise.all([loadOptions(), id ? loadDetail() : Promise.resolve()]);
        } catch {
            const message = t('boxes.load_error');
            setLoadError(message);
            setToast({ title: t('common.error'), description: message, tone: 'danger' });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void loadPage();
    }, [id]);

    useEffect(() => {
        if (!id || loading) return;
        const timer = window.setTimeout(() => {
            loadDetail().catch(() => {
                const message = t('boxes.load_error');
                setToast({ title: t('common.error'), description: message, tone: 'danger' });
            });
        }, 250);
        return () => window.clearTimeout(timer);
    }, [categoryFilter, detailSearch]);

    useEffect(() => {
        setSelectionMode(false);
        setSelectedIds(new Set());
        setMoveDestination('');
        setDetailSearch('');
        setCategoryFilter('');
    }, [id]);

    const visibleBoxes = useMemo(() => {
        const normalizedSearch = listSearch.trim().toLocaleLowerCase();
        return boxes.filter((candidate) => {
            if (archiveView === 'active' ? candidate.archived : !candidate.archived) return false;
            if (roomFilter && String(candidate.room_id || '') !== roomFilter) return false;
            if (locationFilter && String(candidate.location_id || '') !== locationFilter) return false;
            const count = getBoxItemCount(candidate);
            if (occupancy === 'empty' && count !== 0) return false;
            if (occupancy === 'nonempty' && count === 0) return false;
            return !normalizedSearch || [candidate.name, candidate.code, candidate.note, candidate.room_name, safeBoxLocationName(candidate)]
                .some((value) => String(value || '').toLocaleLowerCase().includes(normalizedSearch));
        });
    }, [archiveView, boxes, listSearch, locationFilter, occupancy, roomFilter]);

    useEffect(() => {
        setSelectedBoxIds(new Set());
        setSelectingBoxes(false);
    }, [id, archiveView, roomFilter, locationFilter, occupancy, listSearch]);

    const bulkNames = useMemo(() => bulkBoxText.split(/\r?\n/).map((name) => name.trim()).filter(Boolean), [bulkBoxText]);
    const bulkNamesValid = bulkNames.length > 0 && bulkNames.length <= MAX_BULK_BOXES
        && bulkNames.every((name) => name.length <= 120);
    const selectedBoxes = visibleBoxes.filter((box) => selectedBoxIds.has(box.id)
        && !box.archived && canManageBox(box) && Boolean(box.updated_at));
    const bulkAllowsPrivateLocation = bulkAction === 'create'
        ? !bulkPublic
        : bulkMoveTargets.every((box) => !isBoxPublic(box));
    const bulkLocations = locations.filter((location) => bulkRoom && String(location.room_id || '') === bulkRoom
        && (bulkAllowsPrivateLocation || isLocationPublic(location)));

    const hasListFilters = Boolean(listSearch.trim() || roomFilter || locationFilter || occupancy);
    const activeBoxes = boxes.filter((candidate) => !candidate.archived);
    const destinationBoxes = activeBoxes.filter((candidate) => candidate.id !== Number(id || deleteBox?.id || 0));
    const deleteDestinationBoxes = destinationBoxes.filter((candidate) => (
        !deleteBox || !isBoxPublic(deleteBox) || isBoxPublic(candidate)
    ));
    const placementLocations = locations.filter((location) => (
        placementRoom && String(location.room_id || '') === placementRoom
        && (!isBoxPublic(detailBox) || isLocationPublic(location))
    ));
    const editableItems = items.filter((item) => item.can_edit);
    const pickerItems = useMemo(() => {
        const query = pickerSearch.trim().toLocaleLowerCase();
        return availableItems.filter((item) => {
            if (!item.can_edit || Number(item.box_id) === Number(id)) return false;
            return !query || [item.name, item.category_name, item.box_name, item.room_name, item.location_name]
                .some((value) => String(value || '').toLocaleLowerCase().includes(query));
        });
    }, [availableItems, id, pickerSearch]);

    const clearListFilters = () => {
        setListSearch('');
        setRoomFilter('');
        setLocationFilter('');
        setOccupancy('');
    };

    const openCreate = () => {
        setEditingBox(null);
        setEditorOpen(true);
    };

    const openBulkAction = (action: 'create' | 'move') => {
        setBulkBoxText('');
        setBulkRoom('');
        setBulkLocation('');
        setBulkPublic(true);
        setBulkReview(false);
        setBulkMoveTargets(action === 'move' ? selectedBoxes : []);
        setBulkAction(action);
    };

    const toggleSelectedBox = (boxId: number) => {
        setSelectedBoxIds((current) => {
            const next = new Set(current);
            if (next.has(boxId)) next.delete(boxId);
            else if (next.size < MAX_BULK_BOXES) next.add(boxId);
            return next;
        });
    };

    const saveBulkAction = async () => {
        if (!bulkAction || saving) return;
        const creating = bulkAction === 'create';
        if (creating ? !bulkReview || !bulkNamesValid : !bulkRoom || !bulkMoveTargets.length) return;
        setSaving(true);
        try {
            const placement = {
                room_id: bulkRoom ? Number(bulkRoom) : null,
                location_id: bulkLocation ? Number(bulkLocation) : null
            };
            if (creating) {
                await axios.post('/api/boxes/bulk-create', { ...placement, names: bulkNames, is_public: bulkPublic });
            } else {
                await axios.post('/api/boxes/bulk-move', {
                    ...placement,
                    boxes: bulkMoveTargets.map((box) => ({ id: box.id, expected_updated_at: box.updated_at }))
                });
                invalidateCache(/^\/api\/items/);
                setSelectedBoxIds(new Set());
                setSelectingBoxes(false);
            }
            invalidateCache(/^\/api\/boxes/);
            setBulkAction(null);
            setToast({
                title: creating ? t('box_batch.created') : t('box_batch.moved'),
                tone: 'success'
            });
            // A failed refresh must not present a completed create as unsent.
            void loadOptions().catch(() => setLoadError(t('boxes.load_error')));
        } catch (error) {
            const stale = axios.isAxiosError(error) && error.response?.data?.code === 'BOX_STALE';
            if (stale && !creating) {
                setBulkAction(null);
                setSelectedBoxIds(new Set());
                setSelectingBoxes(false);
                invalidateCache(/^\/api\/boxes/);
                void loadOptions().catch(() => setLoadError(t('boxes.load_error')));
            }
            setToast({
                title: t('common.error'),
                description: getBoxActionError(error, t(creating ? 'boxes.save_error' : 'boxes.move_box_error')),
                tone: 'danger'
            });
        } finally {
            setSaving(false);
        }
    };

    const openEdit = (candidate: BoxRecord) => {
        setEditingBox(candidate);
        setEditorOpen(true);
    };

    const saveBox = async (payload: FormData) => {
        setSaving(true);
        try {
            if (editingBox) await axios.put(`/api/boxes/${editingBox.id}`, payload);
            else await axios.post('/api/boxes', payload);
            invalidateCache(/^\/api\/boxes/);
            await Promise.all([loadOptions(), id ? loadDetail() : Promise.resolve()]);
            setEditorOpen(false);
            setToast({
                title: editingBox ? t('boxes.updated_title') : t('boxes.created_title'),
                description: editingBox ? t('boxes.updated_body') : t('boxes.created_body'),
                tone: 'success'
            });
        } catch (error) {
            setToast({ title: t('common.error'), description: getBoxActionError(error, t('boxes.save_error')), tone: 'danger' });
        } finally {
            setSaving(false);
        }
    };

    const toggleArchive = async (candidate: BoxRecord) => {
        setSaving(true);
        try {
            await axios.patch(`/api/boxes/${candidate.id}/archive`, { archived: !candidate.archived });
            await Promise.all([loadOptions(), id ? loadDetail() : Promise.resolve()]);
            setToast({
                title: candidate.archived ? t('boxes.restored_title') : t('boxes.archived_title'),
                description: candidate.archived ? t('boxes.restored_body') : t('boxes.archived_body'),
                tone: 'success'
            });
        } catch (error) {
            setToast({ title: t('common.error'), description: getBoxActionError(error, t('boxes.archive_error')), tone: 'danger' });
        } finally {
            setSaving(false);
        }
    };

    const openDelete = (candidate: BoxRecord) => {
        setDeleteBox(candidate);
        setDeleteDestination('');
        setDeleteMode('move');
    };

    const openPlacement = (candidate: BoxRecord) => {
        const selectedLocation = locations.find((location) => (
            String(location.id) === String(candidate.location_id || '')
        ));
        setPlacementRoom(candidate.room_id ? String(candidate.room_id) : '');
        setPlacementLocation(
            candidate.location_id && (!isBoxPublic(candidate) || isLocationPublic(selectedLocation))
                ? String(candidate.location_id)
                : ''
        );
        setPlacementOpen(true);
    };

    const savePlacement = async () => {
        if (!detailBox || saving || !canManageBox(detailBox)) return;
        setSaving(true);
        try {
            const payload = new FormData();
            payload.append('room_id', placementRoom);
            payload.append('location_id', placementLocation);
            if (detailBox.updated_at) payload.append('expected_updated_at', detailBox.updated_at);
            await axios.put(`/api/boxes/${detailBox.id}`, payload);
            invalidateCache(/^\/api\/items/);
            invalidateCache(/^\/api\/boxes/);
            setPlacementOpen(false);
            await Promise.all([loadOptions(), loadDetail()]);
            setToast({
                title: t('boxes.moved_title'),
                description: t('boxes.moved_body'),
                tone: 'success'
            });
        } catch (error) {
            setToast({ title: t('common.error'), description: getBoxActionError(error, t('boxes.move_box_error')), tone: 'danger' });
        } finally {
            setSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteBox || saving) return;
        if (getBoxItemCount(deleteBox) > 0 && deleteMode === 'move' && !deleteDestination) return;
        setSaving(true);
        try {
            await axios.delete(`/api/boxes/${deleteBox.id}`, {
                data: deleteMode === 'move'
                    ? { destination_box_id: deleteDestination || null }
                    : { confirm_unassign: true }
            });
            const deletedId = deleteBox.id;
            setDeleteBox(null);
            await loadOptions();
            if (Number(id) === deletedId) navigate('/organize/boxes', { replace: true });
            setToast({ title: t('boxes.deleted_title'), description: t('boxes.deleted_body'), tone: 'success' });
        } catch (error) {
            setToast({ title: t('common.error'), description: getBoxActionError(error, t('boxes.delete_error')), tone: 'danger' });
        } finally {
            setSaving(false);
        }
    };

    const openAddItems = async () => {
        setAddItemsOpen(true);
        setPickerLoading(true);
        setPickerSelected(new Set());
        setPickerSearch('');
        try {
            const response = await axios.get('/api/items?sort=updated_desc');
            setAvailableItems(response.data.items || []);
        } catch {
            setToast({ title: t('common.error'), description: t('boxes.available_items_error', { defaultValue: 'Items could not be loaded.' }), tone: 'danger' });
        } finally {
            setPickerLoading(false);
        }
    };

    const assignExistingItems = async () => {
        if (!id || !pickerSelected.size || saving) return;
        setSaving(true);
        try {
            await axios.post(`/api/boxes/${id}/items`, { item_ids: [...pickerSelected] });
            invalidateCache(/^\/api\/items/);
            invalidateCache(/^\/api\/boxes/);
            setAddItemsOpen(false);
            await Promise.all([loadOptions(), loadDetail()]);
            setToast({
                title: t('boxes.items_added_title', { defaultValue: 'Items added' }),
                description: t('boxes.items_added_body', { count: pickerSelected.size, defaultValue: '{{count}} items are now in this box.' }),
                tone: 'success'
            });
        } catch (error) {
            setToast({ title: t('common.error'), description: getBoxActionError(error, t('boxes.move_error')), tone: 'danger' });
        } finally {
            setSaving(false);
        }
    };

    const updateSelectedBox = async (destination: string | null) => {
        if (!selectedIds.size || saving) return;
        setSaving(true);
        try {
            await axios.post('/api/items/bulk', {
                action: 'update',
                item_ids: [...selectedIds],
                payload: { box_id: destination }
            });
            invalidateCache(/^\/api\/items/);
            invalidateCache(/^\/api\/boxes/);
            setSelectedIds(new Set());
            setSelectionMode(false);
            setMoveDestination('');
            setMovingItems(false);
            await Promise.all([loadOptions(), loadDetail()]);
            setToast({
                title: destination ? t('boxes.items_moved_title') : t('boxes.items_unassigned_title', { defaultValue: 'Items removed from box' }),
                description: destination ? t('boxes.items_moved_body') : t('boxes.items_unassigned_body', { defaultValue: 'The items remain in inventory with their current room and location.' }),
                tone: 'success'
            });
        } catch (error) {
            setToast({ title: t('common.error'), description: getBoxActionError(error, t('boxes.move_error')), tone: 'danger' });
        } finally {
            setSaving(false);
        }
    };

    const toggleItem = (itemId: number) => {
        setSelectedIds((current) => {
            const next = new Set(current);
            if (next.has(itemId)) next.delete(itemId);
            else next.add(itemId);
            return next;
        });
    };

    if (loading) return <LoadingState title={t('boxes.loading')} />;

    if (loadError && (!id || !detailBox)) {
        return (
            <div role="alert">
                <EmptyState
                    title={t('boxes.load_error')}
                    actions={<button type="button" onClick={() => void loadPage()} className="btn-primary">{t('common.retry', { defaultValue: 'Try again' })}</button>}
                />
            </div>
        );
    }

    const roomOptions = rooms.map((room) => <option key={room.id} value={room.id}>{getRoomPresentation(room, currentLanguage).name}</option>);

    const renderDialogs = () => {
        const deleteItemCount = getBoxItemCount(deleteBox);
        return (
            <>
                <BoxEditorDialog
                    open={editorOpen}
                    box={editingBox}
                    boxes={boxes}
                    rooms={rooms}
                    locations={locations}
                    saving={saving}
                    onClose={() => setEditorOpen(false)}
                    onSave={saveBox}
                    onLocationCreated={(location) => setLocations((current) => [...current, location])}
                    onError={(description) => setToast({ title: t('common.error'), description, tone: 'danger' })}
                />
                <ModalDialog
                    isOpen={addItemsOpen}
                    title={t('boxes.add_items_title', { defaultValue: 'Add items to this box' })}
                    onClose={() => setAddItemsOpen(false)}
                    widthClassName="max-w-xl"
                    footer={(
                        <>
                            <PageLink
                                to={`/items/new?${new URLSearchParams({
                                    box_id: String(id),
                                    ...(detailBox?.room_id ? { room_id: String(detailBox.room_id) } : {}),
                                    ...(detailBox?.location_id ? { location_id: String(detailBox.location_id) } : {}),
                                    is_public: isBoxPublic(detailBox) ? 'true' : 'false',
                                    return_to: `/organize/boxes/${id}`
                                }).toString()}`}
                                className="btn-secondary"
                            >
                                {t('boxes.create_new_item', { defaultValue: 'Create new item' })}
                            </PageLink>
                            <button type="button" onClick={assignExistingItems} disabled={!pickerSelected.size || saving} className="btn-primary">
                                {saving ? t('common.loading') : t('boxes.add_selected', { count: pickerSelected.size, defaultValue: 'Add selected ({{count}})' })}
                            </button>
                        </>
                    )}
                >
                    <SearchInput value={pickerSearch} onChange={setPickerSearch} label={t('boxes.search_available_items', { defaultValue: 'Search available items' })} />
                    {pickerLoading ? (
                        <LoadingState title={t('boxes.loading_items', { defaultValue: 'Loading items...' })} />
                    ) : pickerItems.length === 0 ? (
                        <p className="py-10 text-center text-(--hi-text-soft)">{pickerSearch ? t('boxes.no_available_matches', { defaultValue: 'No owned items match this search.' }) : t('boxes.no_available_items', { defaultValue: 'There are no other owned items to add.' })}</p>
                    ) : (
                        <div className="picker-list">
                            {pickerItems.map((item) => {
                                const selected = pickerSelected.has(item.id);
                                return (
                                    <button
                                        key={item.id}
                                        type="button"
                                        role="checkbox"
                                        aria-checked={selected}
                                        className="item-row"
                                        onClick={() => setPickerSelected((current) => {
                                            const next = new Set(current);
                                            if (selected) next.delete(item.id);
                                            else next.add(item.id);
                                            return next;
                                        })}
                                    >
                                        <ItemThumb className="is-small" src={item.thumbnail_path || item.photo_path} icon={item.category_icon} />
                                        <span className="item-row-copy">
                                            <strong>
                                                {item.name}
                                                {item.is_public !== undefined && !Boolean(item.is_public) && <Lock className="ms-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-label={t('boxes.private_item_badge')} />}
                                            </strong>
                                            <small>
                                                {item.box_name
                                                    ? t('boxes.current_box', { box: `${item.box_code} · ${item.box_name}`, defaultValue: 'Currently in {{box}}' })
                                                    : itemPlace(item, currentLanguage) || t('boxes.no_box', { defaultValue: 'Not in a box' })}
                                            </small>
                                        </span>
                                        <span className="pick" data-checked={selected}><Check aria-hidden="true" /></span>
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </ModalDialog>
                <ModalDialog
                    isOpen={movingItems && selectedIds.size > 0}
                    title={t('boxes.move_selected', { count: selectedIds.size })}
                    onClose={() => setMovingItems(false)}
                    footer={(
                        <>
                            <button type="button" onClick={() => setMovingItems(false)} className="btn-secondary">{t('common.cancel')}</button>
                            <button type="button" onClick={() => void updateSelectedBox(moveDestination)} disabled={!moveDestination || saving} className="btn-primary">
                                {saving ? t('common.loading') : t('boxes.move_selected', { count: selectedIds.size })}
                            </button>
                        </>
                    )}
                >
                    <select value={moveDestination} onChange={(event) => setMoveDestination(event.target.value)} className="input-field" aria-label={t('boxes.choose_destination')}>
                        <option value="">{t('boxes.choose_destination')}</option>
                        {destinationBoxes.map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>
                                {candidate.code} · {candidate.name}{isBoxPublic(candidate) ? '' : ` · ${t('boxes.visibility_private')}`}
                            </option>
                        ))}
                    </select>
                </ModalDialog>
                <ModalDialog
                    isOpen={placementOpen}
                    title={t('boxes.move_box_title', { name: detailBox?.name })}
                    description={t('boxes.move_box_contents_help')}
                    onClose={() => setPlacementOpen(false)}
                    footer={(
                        <>
                            <button type="button" onClick={() => setPlacementOpen(false)} className="btn-secondary">{t('common.cancel')}</button>
                            <button type="button" onClick={() => void savePlacement()} disabled={saving} className="btn-primary">
                                {saving ? t('common.loading') : t('boxes.move_box')}
                            </button>
                        </>
                    )}
                >
                    <div className="form-stack">
                        <label className="field">
                            <span className="field-label">{t('items.form.room')}</span>
                            <select
                                value={placementRoom}
                                onChange={(event) => {
                                    setPlacementRoom(event.target.value);
                                    setPlacementLocation('');
                                }}
                                className="input-field"
                            >
                                <option value="">{t('boxes.no_room')}</option>
                                {roomOptions}
                            </select>
                        </label>
                        {placementRoom && (
                            <div className="field">
                                <span className="field-label">{t('items.form.location')}</span>
                                <CreatableLocationSelect
                                    roomId={placementRoom}
                                    value={placementLocation}
                                    locations={placementLocations}
                                    allowPrivate={!isBoxPublic(detailBox)}
                                    onChange={setPlacementLocation}
                                    onCreated={(location) => {
                                        setLocations((current) => [...current, location]);
                                        setPlacementLocation(String(location.id));
                                    }}
                                    onError={(message) => setToast({
                                        title: t('common.error'),
                                        description: message,
                                        tone: 'danger'
                                    })}
                                />
                            </div>
                        )}
                    </div>
                </ModalDialog>
                <ModalDialog
                    isOpen={Boolean(bulkAction)}
                    title={bulkAction === 'move' ? t('box_batch.move') : t('box_batch.create')}
                    description={bulkAction === 'move' ? t('boxes.move_box_contents_help') : undefined}
                    onClose={() => { if (!saving) setBulkAction(null); }}
                    footer={(
                        <>
                            {bulkAction === 'create' && bulkReview
                                ? <button type="button" disabled={saving} onClick={() => setBulkReview(false)} className="btn-secondary">{t('common.back')}</button>
                                : <button type="button" disabled={saving} onClick={() => setBulkAction(null)} className="btn-secondary">{t('common.cancel')}</button>}
                            <button
                                type="button"
                                className="btn-primary"
                                disabled={saving || (bulkAction === 'create' ? !bulkNamesValid : !bulkRoom || !bulkMoveTargets.length)}
                                onClick={() => {
                                    if (bulkAction === 'create' && !bulkReview) setBulkReview(true);
                                    else void saveBulkAction();
                                }}
                            >
                                {saving ? t('common.loading') : bulkAction === 'move'
                                    ? t('box_batch.move')
                                    : bulkReview ? t('box_batch.create') : t('box_batch.preview')}
                            </button>
                        </>
                    )}
                >
                    <div className="form-stack">
                        {bulkAction === 'create' && !bulkReview && (
                            <label className="field">
                                <span className="field-label">{t('box_batch.names_help')}</span>
                                <textarea
                                    value={bulkBoxText}
                                    onChange={(event) => setBulkBoxText(event.target.value)}
                                    className="input-field min-h-32"
                                    maxLength={25000}
                                    disabled={saving}
                                    aria-invalid={bulkNames.length > 0 && !bulkNamesValid}
                                />
                                {bulkNames.length > 0 && !bulkNamesValid && <span className="field-error" role="alert">{t('box_batch.names_invalid')}</span>}
                            </label>
                        )}
                        {((bulkAction === 'create' && bulkReview) || bulkAction === 'move') && (
                            <ol className="max-h-40 list-decimal overflow-auto break-words ps-6">
                                {(bulkAction === 'move' ? bulkMoveTargets.map((box) => box.name) : bulkNames)
                                    .map((name, index) => <li key={index}>{name}</li>)}
                            </ol>
                        )}
                        <div className="form-pair">
                            <label className="field">
                                <span className="field-label">{t('items.form.room')}</span>
                                <select
                                    value={bulkRoom}
                                    disabled={saving || bulkReview}
                                    onChange={(event) => { setBulkRoom(event.target.value); setBulkLocation(''); }}
                                    className="input-field"
                                >
                                    <option value="" disabled={bulkAction === 'move'}>{bulkAction === 'move' ? t('box_batch.choose_room') : t('boxes.no_room')}</option>
                                    {roomOptions}
                                </select>
                            </label>
                            <label className="field">
                                <span className="field-label">{t('items.form.location')}</span>
                                <select value={bulkLocation} onChange={(event) => setBulkLocation(event.target.value)} disabled={saving || bulkReview || !bulkRoom} className="input-field">
                                    <option value="">{t('boxes.no_location')}</option>
                                    {bulkLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
                                </select>
                            </label>
                        </div>
                        {bulkAction === 'create' && (
                            <label className="field">
                                <span className="field-label">{t('boxes.visibility_label')}</span>
                                <select
                                    value={bulkPublic ? 'shared' : 'private'}
                                    disabled={saving || bulkReview}
                                    onChange={(event) => { setBulkPublic(event.target.value === 'shared'); setBulkLocation(''); }}
                                    className="input-field"
                                >
                                    <option value="shared">{t('boxes.visibility_shared')}</option>
                                    <option value="private">{t('boxes.visibility_private')}</option>
                                </select>
                            </label>
                        )}
                    </div>
                </ModalDialog>
                <ConfirmDialog
                    isOpen={Boolean(deleteBox)}
                    title={t('boxes.delete_title', { name: deleteBox?.name })}
                    description={deleteItemCount ? t('boxes.delete_nonempty_description', { count: deleteItemCount }) : t('boxes.delete_empty_description')}
                    confirmLabel={saving ? t('common.loading') : t('common.delete')}
                    confirmButtonClassName="btn-danger"
                    confirmDisabled={deleteItemCount > 0 && deleteMode === 'move' && !deleteDestination}
                    confirming={saving}
                    onClose={() => setDeleteBox(null)}
                    onConfirm={confirmDelete}
                    tone="danger"
                >
                    {deleteItemCount > 0 && (
                        <div className="form-stack">
                            <label className="radio-row">
                                <input type="radio" name="box_delete_mode" checked={deleteMode === 'move'} onChange={() => setDeleteMode('move')} />
                                <span>{t('boxes.delete_move')}</span>
                            </label>
                            {deleteMode === 'move' && (
                                <div className="field ps-8">
                                    <select value={deleteDestination} onChange={(event) => setDeleteDestination(event.target.value)} className="input-field" aria-label={t('boxes.choose_destination')}>
                                        <option value="">{t('boxes.choose_destination')}</option>
                                        {deleteDestinationBoxes.map((candidate) => (
                                            <option key={candidate.id} value={candidate.id}>{candidate.code} · {candidate.name}</option>
                                        ))}
                                    </select>
                                    {deleteBox && isBoxPublic(deleteBox) && <span className="field-hint">{t('boxes.shared_destination_help')}</span>}
                                </div>
                            )}
                            <label className="radio-row">
                                <input type="radio" name="box_delete_mode" checked={deleteMode === 'unassign'} onChange={() => setDeleteMode('unassign')} />
                                <span>{t('boxes.delete_unassign')}<small>{t('boxes.delete_unassign_help')}</small></span>
                            </label>
                        </div>
                    )}
                </ConfirmDialog>
                {toast && <FloatingToast {...toast} onClose={() => setToast(null)} />}
            </>
        );
    };

    const boxActions = (candidate: BoxRecord, withLabel = false): Array<MenuAction | false | undefined> => [
        withLabel && { label: t('boxes.print_label'), icon: Printer, to: `/box-labels?box_id=${candidate.id}` },
        canManageBox(candidate) && { label: t('common.edit'), icon: Pencil, onSelect: () => openEdit(candidate) },
        candidate.can_archive && {
            label: candidate.archived ? t('boxes.restore') : t('boxes.archive'),
            icon: candidate.archived ? ArchiveRestore : Archive,
            onSelect: () => void toggleArchive(candidate),
            disabled: saving
        },
        candidate.can_delete && { label: t('common.delete'), icon: Trash2, onSelect: () => openDelete(candidate), danger: true }
    ];

    if (id && detailBox) {
        const hasContentFilters = Boolean(detailSearch.trim() || categoryFilter);
        const totalItemCount = getBoxItemCount(detailBox);
        const hiddenItemCount = Math.max(0, Number(
            detailBox.hidden_item_count
            ?? (totalItemCount - Number(detailBox.visible_item_count ?? totalItemCount))
        ));
        const detailCanManage = canManageBox(detailBox);
        const place = boxPlace(detailBox, currentLanguage);
        return (
            <div data-hero-page>
                <BackButton fallback="/organize/boxes" />

                <header className="sub-head">
                    {(detailBox.photo_path || detailBox.thumbnail_path) && (
                        <FullscreenImage src={detailBox.photo_path || detailBox.thumbnail_path || ''} secure alt={detailBox.name} className="photo">
                            <SecureImage src={detailBox.thumbnail_path || detailBox.photo_path} alt="" />
                        </FullscreenImage>
                    )}
                    <div className="item-title min-w-0 flex-1">
                        <h1>{detailBox.name}</h1>
                        <p>
                            {place || t('boxes.location_unknown')}, {t('boxes.item_count', { count: totalItemCount })}
                        </p>
                        <p className="sub-meta">
                            <span className="code">{detailBox.code}</span>
                            {!isBoxPublic(detailBox) && <span><Lock aria-hidden="true" />{t('boxes.visibility_private')}</span>}
                            {detailBox.archived && <span><Archive aria-hidden="true" />{t('boxes.archived_badge')}</span>}
                        </p>
                    </div>
                </header>
                {detailBox.note && <p className="item-note max-w-[62ch]">{detailBox.note}</p>}

                <div className="page-actions mt-5">
                    {!detailBox.archived && <button type="button" onClick={openAddItems} className="btn-primary">{t('boxes.add_items', { defaultValue: 'Add items' })}</button>}
                    {!detailBox.archived && detailCanManage && <button type="button" onClick={() => openPlacement(detailBox)} className="btn-secondary">{t('boxes.move_box')}</button>}
                    <OverflowMenu look="plain" label={t('boxes.more_actions', { defaultValue: 'More box actions' })} actions={boxActions(detailBox, true)} />
                </div>

                {(items.length > 0 || hasContentFilters) && (
                    <div className="content-tools">
                        <SearchInput value={detailSearch} onChange={setDetailSearch} label={t('boxes.search_contents')} />
                        <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="input-field" aria-label={t('inventory.category_filter_label')}>
                            <option value="">{t('inventory.all_categories')}</option>
                            {categories.map((category) => <option key={category.id} value={category.id}>{getCategoryPresentation(category, currentLanguage).name}</option>)}
                        </select>
                        {editableItems.length > 0 && (
                            <button
                                type="button"
                                onClick={() => {
                                    setSelectionMode((current) => !current);
                                    setSelectedIds(new Set());
                                }}
                                className="btn-secondary"
                            >
                                {selectionMode ? t('common.cancel') : t('boxes.select', { defaultValue: 'Select' })}
                            </button>
                        )}
                    </div>
                )}

                {items.length === 0 && (hasContentFilters || hiddenItemCount === 0) ? (
                    <EmptyState
                        title={hasContentFilters ? t('boxes.no_content_matches_title', { defaultValue: 'No items match' }) : t('boxes.empty_contents_title_v2', { defaultValue: 'This box is ready' })}
                        description={hasContentFilters ? undefined : t('boxes.empty_contents_body_v2', { defaultValue: 'Add existing items or create a new item directly in this box.' })}
                        actions={hasContentFilters && <button type="button" onClick={() => { setDetailSearch(''); setCategoryFilter(''); }} className="btn-secondary">{t('boxes.clear_filters', { defaultValue: 'Clear filters' })}</button>}
                    />
                ) : items.length > 0 && (
                    <div className={`item-grid ${selectionMode ? 'is-picking' : ''}`}>
                        {items.map((item) => {
                            const selected = selectedIds.has(item.id);
                            const toggle = () => {
                                setSelectionMode(true);
                                toggleItem(item.id);
                            };
                            return (
                                <div
                                    key={item.id}
                                    className={`item-cell ${selected ? 'is-picked' : ''}`}
                                    // Seçim açıkken karta basmak sayfayı açmaz, eşyayı seçer.
                                    onClickCapture={(event) => {
                                        if (!selectionMode || (event.target as HTMLElement).closest('button')) return;
                                        event.preventDefault();
                                        event.stopPropagation();
                                        if (item.can_edit) toggle();
                                    }}
                                >
                                    <ItemCard item={item} showQuantity />
                                    {item.can_edit && (
                                        <button type="button" role="checkbox" aria-checked={selected} aria-label={t('boxes.select_item', { name: item.name })} className="pick" onClick={toggle}>
                                            <Check aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
                {hiddenItemCount > 0 && (
                    <div className="notice mt-8" role="note">
                        <Lock aria-hidden="true" />
                        <div>
                            <p className="font-semibold">{t('boxes.private_items_summary', { count: hiddenItemCount })}</p>
                            <p>{t('boxes.private_items_help')}</p>
                        </div>
                    </div>
                )}

                {selectionMode && selectedIds.size > 0 && (
                    <div className="bulk-bar glass" ref={glass} role="region" aria-label={t('boxes.selected_items', { count: selectedIds.size, defaultValue: '{{count}} selected items' })}>
                        <span>{t('boxes.selected_count', { count: selectedIds.size, defaultValue: '{{count}} selected' })}</span>
                        <button type="button" onClick={() => { setMoveDestination(''); setMovingItems(true); }} disabled={saving}><Move aria-hidden="true" />{t('common.move', { defaultValue: 'Move' })}</button>
                        <button type="button" onClick={() => void updateSelectedBox(null)} disabled={saving}><PackageMinus aria-hidden="true" />{t('boxes.remove_from_box', { defaultValue: 'Remove from box' })}</button>
                        <button type="button" className="is-optional" onClick={() => { setSelectionMode(false); setSelectedIds(new Set()); }} aria-label={t('common.cancel')}><X aria-hidden="true" /></button>
                    </div>
                )}
                {renderDialogs()}
            </div>
        );
    }

    const canSelectBoxes = archiveView === 'active' && visibleBoxes.some((box) => canManageBox(box) && Boolean(box.updated_at));

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('boxes.title')}</h1>

            <OrganizeBar>
                <button type="button" ref={glass} className={`round glass ${hasListFilters || archiveView === 'archived' ? 'is-active' : ''}`} onClick={() => setFiltersOpen((current) => !current)} aria-expanded={filtersOpen} aria-label={t('common.filter')}>
                    <SlidersHorizontal />
                </button>
                <OverflowMenu
                    label={t('boxes.more_actions', { defaultValue: 'More box actions' })}
                    actions={[
                        { label: t('boxes.new_box'), icon: Plus, onSelect: openCreate },
                        { label: t('box_batch.create'), icon: Rows3, onSelect: () => openBulkAction('create') },
                        canSelectBoxes && { label: t('box_batch.select'), icon: CircleCheck, onSelect: () => { setSelectingBoxes(true); setSelectedBoxIds(new Set()); } },
                        { label: t('boxes.print_labels'), icon: Printer, to: '/box-labels' }
                    ]}
                />
            </OrganizeBar>

            {filtersOpen && (
                <div className="filter-panel">
                    <SearchInput value={listSearch} onChange={setListSearch} label={t('boxes.search')} placeholder={t('common.search')} />
                    <select value={archiveView} onChange={(event) => setArchiveView(event.target.value as 'active' | 'archived')} className="input-field" aria-label={t('boxes.archive_view', { defaultValue: 'Box status' })}>
                        <option value="active">{t('boxes.active', { defaultValue: 'Active' })}</option>
                        <option value="archived">{t('boxes.archived_badge')}</option>
                    </select>
                    <select value={roomFilter} onChange={(event) => { setRoomFilter(event.target.value); setLocationFilter(''); }} className="input-field" aria-label={t('items.form.room')}>
                        <option value="">{t('inventory.all_rooms')}</option>
                        {roomOptions}
                    </select>
                    <select value={locationFilter} onChange={(event) => setLocationFilter(event.target.value)} className="input-field" aria-label={t('items.form.location')}>
                        <option value="">{t('inventory.all_locations')}</option>
                        {locations.filter((location) => !roomFilter || String(location.room_id || '') === roomFilter).map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}
                    </select>
                    <select value={occupancy} onChange={(event) => setOccupancy(event.target.value)} className="input-field" aria-label={t('boxes.occupancy', { defaultValue: 'Contents' })}>
                        <option value="">{t('boxes.all_occupancy')}</option>
                        <option value="nonempty">{t('boxes.nonempty')}</option>
                        <option value="empty">{t('boxes.empty')}</option>
                    </select>
                    {hasListFilters && <button type="button" onClick={clearListFilters} className="btn-secondary">{t('boxes.clear_filters', { defaultValue: 'Clear filters' })}</button>}
                </div>
            )}

            {visibleBoxes.length === 0 ? (
                <EmptyState
                    title={hasListFilters
                        ? t('boxes.no_matches_title', { defaultValue: 'No boxes match' })
                        : archiveView === 'archived' ? t('boxes.no_archived_title') : t('boxes.empty_title')}
                    description={hasListFilters
                        ? undefined
                        : archiveView === 'archived' ? t('boxes.no_archived_body') : t('boxes.empty_body_v2', { defaultValue: 'Create a box when a real group of items needs one. Nothing else in inventory changes.' })}
                    actions={hasListFilters
                        ? <button type="button" onClick={clearListFilters} className="btn-secondary">{t('boxes.clear_filters', { defaultValue: 'Clear filters' })}</button>
                        : archiveView === 'active' && <button type="button" onClick={openCreate} className="btn-primary">{t('boxes.new_box')}</button>}
                />
            ) : (
                <div className={`rooms mt-5 ${selectingBoxes ? 'is-picking' : ''}`}>
                    {visibleBoxes.map((candidate) => {
                        const selected = selectedBoxIds.has(candidate.id);
                        const selectable = canManageBox(candidate) && Boolean(candidate.updated_at)
                            && (selected || selectedBoxes.length < MAX_BULK_BOXES);
                        const place = boxPlace(candidate, currentLanguage) || t('boxes.location_unknown');
                        const photo = candidate.thumbnail_path || candidate.photo_path;
                        const previews = previewsByCode.get(candidate.code) || [];
                        return (
                            <div
                                key={candidate.id}
                                className={`tile-cell ${selected ? 'is-picked' : ''}`}
                                onClickCapture={(event) => {
                                    if (!selectingBoxes || (event.target as HTMLElement).closest('button')) return;
                                    event.preventDefault();
                                    event.stopPropagation();
                                    if (selectable) toggleSelectedBox(candidate.id);
                                }}
                            >
                                <PageLink to={`/organize/boxes/${candidate.id}`} className="room-tile">
                                    <span className="room-mosaic" data-count={photo ? 1 : previews.length} aria-hidden="true">
                                        {photo
                                            ? <ItemThumb src={photo} />
                                            : previews.map((item) => <ItemThumb key={item.id} src={item.thumbnail_path} icon={item.category_icon} />)}
                                        {!photo && previews.length === 0 && <Box className="mosaic-empty" />}
                                    </span>
                                    <strong className="truncate">
                                        {candidate.name}
                                        {!isBoxPublic(candidate) && <Lock className="ms-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-label={t('boxes.visibility_private')} />}
                                    </strong>
                                    <small className="block truncate">{place}</small>
                                    <small className="block truncate"><span className="code">{candidate.code}</span>, {t('boxes.item_count', { count: getBoxItemCount(candidate) })}</small>
                                </PageLink>
                                {selectingBoxes ? selectable && (
                                    <button type="button" role="checkbox" aria-checked={selected} aria-label={candidate.name} className="pick" onClick={() => toggleSelectedBox(candidate.id)}><Check aria-hidden="true" /></button>
                                ) : (
                                    <OverflowMenu look="tile" label={t('boxes.more_actions_for', { name: candidate.name, defaultValue: 'More actions for {{name}}' })} actions={boxActions(candidate)} />
                                )}
                            </div>
                        );
                    })}
                    {archiveView === 'active' && !hasListFilters && !selectingBoxes && (
                        <button type="button" className="tile-new" onClick={openCreate}><Plus aria-hidden="true" /><span>{t('boxes.new_box')}</span></button>
                    )}
                </div>
            )}

            {selectingBoxes && (
                <div className="bulk-bar glass" ref={glass} role="region" aria-label={t('box_batch.select')}>
                    <span>{t('boxes.selected_count', { count: selectedBoxes.length, defaultValue: '{{count}} selected' })}</span>
                    <button type="button" onClick={() => openBulkAction('move')} disabled={!selectedBoxes.length}><Move aria-hidden="true" />{t('common.move', { defaultValue: 'Move' })}</button>
                    <button type="button" onClick={() => { setSelectingBoxes(false); setSelectedBoxIds(new Set()); }}>{t('common.cancel')}</button>
                </div>
            )}
            {renderDialogs()}
        </>
    );
}
