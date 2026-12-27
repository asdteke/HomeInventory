import { useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { DoorOpen, Pencil, Plus, Trash2 } from 'lucide-react';
import FloatingToast from './FloatingToast';
import ItemThumb from './ItemThumb';
import ModalDialog, { ConfirmDialog } from './ModalDialog';
import { OrganizeBar } from './OrganizationHub';
import OverflowMenu from './OverflowMenu';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import { fetchWithCache, getCachedData, hasCache, invalidateCache } from '../utils/apiCache';
import { getRoomPresentation } from '../utils/roomDisplay';

const ROOMS_URL = '/api/rooms';
const PREVIEWS_URL = '/api/items/room-previews';
const ITEM_CACHE_PATTERN = /^\/api\/items/;

export interface Room {
    id: number;
    name: string;
    description?: string;
    translations?: Record<string, { name: string; description?: string }>;
}

interface RoomPreview {
    id: number;
    count: number;
    items: Array<{ id: number; thumbnail_path?: string | null; category_icon?: string | null }>;
}

export default function RoomManager() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const [rooms, setRooms] = useState<Room[]>(() => getCachedData(ROOMS_URL)?.rooms || []);
    const [previews, setPreviews] = useState<RoomPreview[]>(() => getCachedData(PREVIEWS_URL)?.rooms || []);
    const [loading, setLoading] = useState(!hasCache(ROOMS_URL));
    const [editing, setEditing] = useState<Room | 'new' | null>(null);
    const [formData, setFormData] = useState({ name: '', description: '' });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [pendingDeleteRoom, setPendingDeleteRoom] = useState<Room | null>(null);
    const [deleteSubmitting, setDeleteSubmitting] = useState(false);
    const [toast, setToast] = useState<{ title: string; description?: string; tone?: 'success' | 'danger' | 'warning' } | null>(null);

    const fetchRooms = async () => {
        const [roomResult] = await Promise.allSettled([
            fetchWithCache(ROOMS_URL, (data) => setRooms(data.rooms || [])),
            fetchWithCache(PREVIEWS_URL, (data) => setPreviews(data.rooms || []))
        ]);
        if (roomResult.status === 'rejected') setToast({ title: t('rooms.load_error'), tone: 'danger' });
        setLoading(false);
    };

    useEffect(() => { void fetchRooms(); }, []);

    const refresh = () => {
        invalidateCache(ROOMS_URL);
        invalidateCache(ITEM_CACHE_PATTERN);
        return fetchRooms();
    };

    const openForm = (room: Room | 'new') => {
        const presentation = room === 'new' ? null : getRoomPresentation(room, language);
        setFormData({ name: presentation?.name || '', description: presentation?.description || '' });
        setError('');
        setEditing(room);
    };

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (saving || !editing) return;
        setError('');
        setSaving(true);
        try {
            if (editing === 'new') await axios.post(ROOMS_URL, formData);
            else await axios.put(`${ROOMS_URL}/${editing.id}`, formData);
            setEditing(null);
            await refresh();
        } catch (submitError: any) {
            setError(submitError.response?.data?.error || t('common.error'));
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        if (!pendingDeleteRoom) return;
        setDeleteSubmitting(true);
        try {
            await axios.delete(`${ROOMS_URL}/${pendingDeleteRoom.id}`);
            setRooms((current) => current.filter((room) => room.id !== pendingDeleteRoom.id));
            setToast({
                title: t('rooms.delete_success_title', { defaultValue: 'Room deleted' }),
                description: t('rooms.delete_success_body', { defaultValue: 'The room was removed and related items can now be reassigned.' })
            });
            void refresh();
        } catch (deleteError: any) {
            setToast({ title: t('common.error'), description: deleteError.response?.data?.error || t('rooms.delete_error'), tone: 'danger' });
        } finally {
            setPendingDeleteRoom(null);
            setDeleteSubmitting(false);
        }
    };

    if (loading) return <LoadingState title={t('common.loading')} />;

    // Hazır odaların açıklaması herkeste aynıdır; yalnız kullanıcının yazdığı gösterilir.
    const stockDescriptions = new Set(Object.values(t('rooms.defaults', { returnObjects: true, defaultValue: {} }) as Record<string, any>).map((entry) => entry?.description));
    const previewById = new Map(previews.map((preview) => [preview.id, preview]));
    const sortedRooms = [...rooms].sort((a, b) => (previewById.get(b.id)?.count || 0) - (previewById.get(a.id)?.count || 0));

    return (
        <>
            <h1 className="page-title-lg clear-top truncate">{t('rooms.title')}</h1>
            <OrganizeBar />

            {rooms.length === 0 ? (
                <EmptyState
                    title={t('rooms.empty_title', { defaultValue: 'No rooms yet' })}
                    description={t('rooms.empty_description', { defaultValue: 'Create rooms like kitchen, storage, or garage so item locations stay consistent and easier to search.' })}
                    actions={<button type="button" onClick={() => openForm('new')} className="btn-primary">{t('rooms.new_room')}</button>}
                />
            ) : (
                <div className="rooms mt-5">
                    {sortedRooms.map((room) => {
                        const { name, description } = getRoomPresentation(room, language);
                        const preview = previewById.get(room.id);
                        return (
                            <div key={room.id} className="tile-cell">
                                <PageLink to={`/items?room_id=${room.id}`} className="room-tile">
                                    <span className="room-mosaic" data-count={preview?.items.length || 0} aria-hidden="true">
                                        {preview?.items.map((item) => <ItemThumb key={item.id} src={item.thumbnail_path} icon={item.category_icon} />)}
                                        {!preview?.items.length && <DoorOpen className="mosaic-empty" />}
                                    </span>
                                    <strong className="truncate">{name}</strong>
                                    <small className="block truncate">{t('boxes.item_count', { count: preview?.count || 0 })}</small>
                                    {description && !stockDescriptions.has(description) && <small className="block truncate">{description}</small>}
                                </PageLink>
                                <OverflowMenu
                                    look="tile"
                                    label={t('boxes.more_actions_for', { name })}
                                    actions={[
                                        { label: t('common.edit'), icon: Pencil, onSelect: () => openForm(room) },
                                        { label: t('common.delete'), icon: Trash2, onSelect: () => setPendingDeleteRoom(room), danger: true }
                                    ]}
                                />
                            </div>
                        );
                    })}
                    <button type="button" className="tile-new" onClick={() => openForm('new')}><Plus aria-hidden="true" /><span>{t('rooms.new_room')}</span></button>
                </div>
            )}

            <ModalDialog
                isOpen={Boolean(editing)}
                title={editing === 'new' ? t('rooms.new_title') : t('rooms.edit_title')}
                onClose={() => !saving && setEditing(null)}
                footer={(
                    <>
                        <button type="button" onClick={() => setEditing(null)} disabled={saving} className="btn-secondary">{t('common.cancel')}</button>
                        <button type="submit" form="room-form" disabled={saving} className="btn-primary">{saving ? t('common.loading') : editing === 'new' ? t('common.add') : t('common.save')}</button>
                    </>
                )}
            >
                <form id="room-form" onSubmit={handleSubmit} className="form-stack">
                    <label className="field">
                        <span className="field-label">{t('rooms.name_label')}</span>
                        <input autoFocus type="text" value={formData.name} onChange={(event) => setFormData({ ...formData, name: event.target.value })} className="input-field" placeholder={t('rooms.name_placeholder')} aria-invalid={Boolean(error)} required />
                    </label>
                    <label className="field">
                        <span className="field-label">{t('rooms.description_label')}</span>
                        <input type="text" value={formData.description} onChange={(event) => setFormData({ ...formData, description: event.target.value })} className="input-field" placeholder={t('rooms.desc_placeholder')} />
                    </label>
                    {error && <p className="field-error" role="alert">{error}</p>}
                </form>
            </ModalDialog>

            <ConfirmDialog
                isOpen={Boolean(pendingDeleteRoom)}
                title={t('rooms.delete_title', { defaultValue: 'Delete this room?' })}
                description={<><strong>{pendingDeleteRoom ? getRoomPresentation(pendingDeleteRoom, language).name : ''}</strong><br />{t('rooms.delete_warning', { defaultValue: 'Items assigned here may need a new room so search, counts, and placement history stay trustworthy.' })}</>}
                confirmLabel={deleteSubmitting ? t('common.deleting', { defaultValue: 'Deleting...' }) : t('common.delete')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                tone="danger"
                confirming={deleteSubmitting}
                onClose={() => !deleteSubmitting && setPendingDeleteRoom(null)}
                onConfirm={handleDelete}
            />

            <FloatingToast open={Boolean(toast)} title={toast?.title} description={toast?.description} tone={toast?.tone} onClose={() => setToast(null)} />
        </>
    );
}
