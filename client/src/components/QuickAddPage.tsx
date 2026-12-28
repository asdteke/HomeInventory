import { useEffect, useRef, useState, type ClipboardEvent, type DragEvent, type FormEvent, type KeyboardEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { ImagePlus, RotateCw, X } from 'lucide-react';
import BackButton from './BackButton';
import FloatingToast from './FloatingToast';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { useListMotion } from '../hooks/useListMotion';
import { fetchWithCache, getCachedData } from '../utils/apiCache';
import { getCategoryPresentation } from '../utils/categoryDisplay';
import { ACTION_REQUEST_TIMEOUT_MS, createRequestConfig, getRequestErrorMessage } from '../utils/httpRequests';
import { invalidateItemData } from '../utils/itemTrash';
import { itemPlace } from '../utils/itemPlace';
import { MAX_PHOTO_UPLOAD_MB, isPhotoUploadTooLarge } from '../utils/mediaLimits';
import { parseQuickEntries, type QuickEntry } from '../utils/quickAdd';
import { getRoomPresentation } from '../utils/roomDisplay';

interface Place { room_id: string; box_id: string; category_id: string }
interface Draft { key: number; file: File; url: string; name: string }
interface Added extends QuickEntry {
    key: number;
    place: Place;
    photo?: Draft;
    state: 'saving' | 'saved' | 'failed';
    item?: any;
}

const PLACE_KEY = 'quick_add_place';
const NO_PLACE: Place = { room_id: '', box_id: '', category_id: '' };

function rememberedPlace(): Place {
    try {
        return { ...NO_PLACE, ...JSON.parse(window.sessionStorage.getItem(PLACE_KEY) || '{}') };
    } catch {
        return NO_PLACE;
    }
}

function useCollection(url: string, key: string) {
    const [list, setList] = useState<any[]>(() => getCachedData(url)?.[key] || []);
    useEffect(() => { fetchWithCache(url, (data) => setList(data[key] || [])).catch(() => undefined); }, [url, key]);
    return list;
}

/** Yeri bir kez seç, sonra art arda yaz ya da fotoğrafları seçip adlarını ver. */
export default function QuickAddPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const rooms = useCollection('/api/rooms', 'rooms');
    const boxes = useCollection('/api/boxes', 'boxes');
    const categories = useCollection('/api/categories', 'categories');
    const [place, setPlace] = useState<Place>(rememberedPlace);
    const [text, setText] = useState('');
    const [drafts, setDrafts] = useState<Draft[]>([]);
    const [added, setAdded] = useState<Added[]>([]);
    const [toast, setToast] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);
    const filesRef = useRef<HTMLInputElement>(null);
    const nextKey = useRef(1);
    const queue = useRef<Promise<unknown>>(Promise.resolve());
    const urls = useRef(new Set<string>());

    useEffect(() => window.sessionStorage.setItem(PLACE_KEY, JSON.stringify(place)), [place]);
    useEffect(() => {
        const created = urls.current;
        return () => created.forEach((url) => URL.revokeObjectURL(url));
    }, []);

    const unsaved = drafts.length > 0 || added.some(({ state }) => state !== 'saved');
    useEffect(() => {
        if (!unsaved) return undefined;
        const warn = (event: BeforeUnloadEvent) => event.preventDefault();
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [unsaved]);

    const patch = (key: number, changes: Partial<Added>) => setAdded((current) => current.map((entry) => (entry.key === key ? { ...entry, ...changes } : entry)));

    // Sırayla kaydedilir: liste, yazıldığı düzende kalır.
    const save = (entry: Added) => {
        queue.current = queue.current.then(async () => {
            try {
                const data = new FormData();
                data.append('name', entry.name);
                data.append('quantity', String(entry.quantity));
                for (const [field, value] of Object.entries(entry.place)) if (value) data.append(field, value);
                if (entry.photo) data.append('photo', entry.photo.file);
                const response = await axios.post('/api/items', data, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS * 3 }));
                invalidateItemData();
                patch(entry.key, { state: 'saved', item: response.data.item });
            } catch (error) {
                patch(entry.key, { state: 'failed' });
                setToast(getRequestErrorMessage(error, t('common.server_error')));
            }
        });
    };
    const add = (entries: QuickEntry[], photo?: Draft) => {
        // A remembered room, box or category may have been deleted since: send only what the page shows as chosen.
        const known = (list: any[], id: string) => (list.some((entry) => String(entry.id) === id) ? id : '');
        const chosen: Place = { room_id: known(rooms, place.room_id), box_id: known(boxes, place.box_id), category_id: known(categories, place.category_id) };
        const rows = entries.map((entry): Added => ({ ...entry, key: photo?.key ?? nextKey.current++, place: chosen, photo, state: 'saving' }));
        setAdded((current) => [...rows.slice().reverse(), ...current]);
        rows.forEach(save);
    };

    const submit = (event: FormEvent) => {
        event.preventDefault();
        const entries = parseQuickEntries(text);
        if (!entries.length) return;
        add(entries);
        setText('');
        inputRef.current?.focus();
    };
    const paste = (event: ClipboardEvent) => {
        const files = Array.from(event.clipboardData.files);
        const lines = event.clipboardData.getData('text');
        if (files.length) {
            event.preventDefault();
            addPhotos(files);
        } else if (/\S\s*\r?\n\s*\S/.test(lines)) {
            event.preventDefault();
            add(parseQuickEntries(lines));
        }
    };

    const addPhotos = (files: File[]) => {
        const images = files.filter((file) => file.type.startsWith('image/'));
        const fitting = images.filter((file) => !isPhotoUploadTooLarge(file));
        if (fitting.length < images.length) setToast(t('items.messages.photo_too_large', { maxSizeMb: MAX_PHOTO_UPLOAD_MB }));
        if (!fitting.length) return;
        const next = fitting.map((file): Draft => {
            const url = URL.createObjectURL(file);
            urls.current.add(url);
            return { key: nextKey.current++, file, url, name: '' };
        });
        setDrafts((current) => [...current, ...next]);
        window.requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-draft="${next[0].key}"]`)?.focus());
    };
    const drop = (event: DragEvent) => {
        event.preventDefault();
        addPhotos(Array.from(event.dataTransfer.files));
    };
    const rename = (key: number, name: string) => setDrafts((current) => current.map((draft) => (draft.key === key ? { ...draft, name } : draft)));
    const discard = (key: number) => setDrafts((current) => current.filter((draft) => draft.key !== key));
    const commit = (draft: Draft) => {
        const [entry] = parseQuickEntries(draft.name);
        if (!entry) return;
        discard(draft.key);
        add([entry], draft);
    };
    const draftKey = (event: KeyboardEvent<HTMLInputElement>, draft: Draft) => {
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (!draft.name.trim()) return;
        const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('[data-draft]'));
        const next = inputs[inputs.indexOf(event.currentTarget) + 1] || inputs.find((input) => input !== event.currentTarget);
        commit(draft);
        (next || inputRef.current)?.focus();
    };

    const remove = async (entry: Added) => {
        if (entry.item) {
            try {
                await axios.delete(`/api/items/${entry.item.id}`, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));
                invalidateItemData();
            } catch (error) {
                setToast(getRequestErrorMessage(error, t('inventory.delete_error')));
                return;
            }
        }
        setAdded((current) => current.filter(({ key }) => key !== entry.key));
    };
    const retry = (entry: Added) => {
        patch(entry.key, { state: 'saving' });
        save(entry);
    };

    const listRef = useListMotion<HTMLDivElement>([drafts.map(({ key }) => key), added.map(({ key }) => key)].join('|'));
    const total = added.filter(({ state }) => state === 'saved').length;
    const select = (key: keyof Place, label: string, any: string, options: Array<[string | number, string]>) => (
        <select className={`input-field ${place[key] ? 'is-set' : ''}`} aria-label={label} value={options.some(([value]) => String(value) === place[key]) ? place[key] : ''} onChange={(event) => setPlace({ ...place, ...(key === 'box_id' && event.target.value ? { room_id: '' } : key === 'room_id' ? { box_id: '' } : {}), [key]: event.target.value })}>
            <option value="">{any}</option>
            {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>
    );

    return (
        <div ref={listRef} className="quick" onDragOver={(event) => event.preventDefault()} onDrop={drop}>
            <BackButton fallback="/items" />
            <h1 className="page-title-lg clear-top truncate beside-back">{t('items.quick.title', { defaultValue: 'Quick add' })}</h1>

            <div className="quick-place">
                {select('room_id', t('items.form.room'), t('items.form.room'), rooms.map((room) => [room.id, getRoomPresentation(room, language).name]))}
                {select('box_id', t('items.form.box'), t('items.form.box'), boxes.filter((box) => !box.archived_at).map((box) => [box.id, box.name]))}
                {select('category_id', t('items.form.category'), t('items.form.category'), categories.map((category) => [category.id, getCategoryPresentation(category, language).name]))}
            </div>

            <form className="shop-add" onSubmit={submit}>
                <div className="shop-field">
                    <input
                        ref={inputRef}
                        className="input-field"
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        onPaste={paste}
                        placeholder={t('items.quick.placeholder', { defaultValue: 'Batteries x4' })}
                        aria-label={t('items.form.name')}
                        autoComplete="off"
                        enterKeyHint="done"
                        maxLength={200}
                        // Bu sayfa yazmak için açılır.
                        autoFocus
                    />
                </div>
                <button type="submit" className="btn-primary" disabled={!text.trim()}>{t('common.add')}</button>
                <button type="button" className="btn-secondary quick-photos" onClick={() => filesRef.current?.click()}><ImagePlus />{t('items.quick.photos', { defaultValue: 'Photos' })}</button>
                <input ref={filesRef} type="file" accept="image/*" multiple className="hidden" onChange={(event) => { addPhotos(Array.from(event.target.files || [])); event.target.value = ''; }} />
            </form>
            {!added.length && !drafts.length && <p className="quiet quick-hint">{t('items.quick.hint', { defaultValue: 'You can paste a whole list, or pick many photos and name them one by one.' })}</p>}

            {drafts.length > 0 && (
                <ul className="quick-drafts">
                    {drafts.map((draft) => (
                        <li key={draft.key} data-move={String(draft.key)}>
                            <span className="photo"><img src={draft.url} alt="" /></span>
                            <input
                                className="input-field"
                                data-draft={draft.key}
                                value={draft.name}
                                onChange={(event) => rename(draft.key, event.target.value)}
                                onKeyDown={(event) => draftKey(event, draft)}
                                placeholder={t('items.form.name')}
                                aria-label={t('items.form.name')}
                                autoComplete="off"
                                enterKeyHint="next"
                                maxLength={200}
                            />
                            <button type="button" className="round" onClick={() => discard(draft.key)} aria-label={t('items.form.remove_photo')}><X /></button>
                        </li>
                    ))}
                </ul>
            )}

            {added.length > 0 && (
                <section className="quick-added">
                    <h2 aria-live="polite">{t('items.quick.added', { count: total, defaultValue: 'Added: {{count}}' })}</h2>
                    <ul>
                        {added.map((entry) => {
                            const body = (
                                <>
                                    {entry.photo
                                        ? <span className="photo is-small"><img src={entry.photo.url} alt="" /></span>
                                        : <ItemThumb className="is-small" icon={entry.item?.category_icon} />}
                                    <span className="line-copy">
                                        <strong>{entry.name}</strong>
                                        <small className={entry.state === 'failed' ? 'is-warn' : ''}>{entry.state === 'failed'
                                            ? t('items.quick.failed', { defaultValue: 'Not saved' })
                                            : entry.item ? itemPlace(entry.item, language) || t('house.unplaced') : t('common.saving')}</small>
                                    </span>
                                    {entry.quantity > 1 && <span className="line-side">{entry.quantity}</span>}
                                </>
                            );
                            return (
                                <li key={entry.key} className={`line ${entry.state === 'saving' ? 'is-saving' : ''}`} data-move={String(entry.key)}>
                                    {entry.item && !drafts.length ? <PageLink to={`/items/${entry.item.id}`} className="quick-link">{body}</PageLink> : <span className="quick-link">{body}</span>}
                                    <span className="line-acts">
                                        {entry.state === 'failed' && <button type="button" className="icon-btn is-filled" onClick={() => retry(entry)} aria-label={`${t('common.retry')}: ${entry.name}`}><RotateCw /></button>}
                                        {entry.state !== 'saving' && <button type="button" className="icon-btn" onClick={() => void remove(entry)} aria-label={`${t('common.delete')}: ${entry.name}`}><X /></button>}
                                    </span>
                                </li>
                            );
                        })}
                    </ul>
                </section>
            )}
            <FloatingToast open={Boolean(toast)} title={toast} tone="danger" onClose={() => setToast('')} />
        </div>
    );
}
