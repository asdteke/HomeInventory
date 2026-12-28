import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Trash2, Undo2 } from 'lucide-react';
import BackButton from './BackButton';
import FloatingToast from './FloatingToast';
import ItemThumb from './ItemThumb';
import { ConfirmDialog } from './ModalDialog';
import { EmptyState, LoadingState } from './ProductUI';
import { useListMotion } from '../hooks/useListMotion';
import { onRestored } from '../lib/undoDelete';
import { getRequestErrorMessage } from '../utils/httpRequests';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { restoreItems } from '../utils/itemTrash';
import { formatRelativeDay } from '../utils/relativeDay';

interface DeletedItem {
    id: number;
    name: string;
    quantity: number;
    thumbnail_path: string | null;
    deleted_at: string;
}

const URL = '/api/items/trash';

export default function DeletedItemsPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const [items, setItems] = useState<DeletedItem[] | null>(null);
    const [days, setDays] = useState(30);
    const [failure, setFailure] = useState('');
    const [toast, setToast] = useState('');
    const [busy, setBusy] = useState(false);
    /** Kalıcı silinecek eşya; `all` hepsini siler. */
    const [purging, setPurging] = useState<DeletedItem | 'all' | null>(null);

    const load = useCallback(async () => {
        try {
            const { data } = await axios.get(URL);
            setItems(data.items);
            setDays(data.retention_days);
        } catch (error) {
            setFailure(getRequestErrorMessage(error, t('common.server_error')));
        }
    }, [t]);
    useEffect(() => { void load(); }, [load]);
    useEffect(() => onRestored(() => void load()), [load]);

    const listRef = useListMotion<HTMLDivElement>((items || []).map((item) => item.id).join('|'));
    const closePurge = useCallback(() => setPurging(null), []);

    const run = async (action: () => Promise<unknown>, fallback: string) => {
        setBusy(true);
        try {
            await action();
        } catch (error) {
            setToast(getRequestErrorMessage(error, fallback));
        } finally {
            setBusy(false);
        }
    };
    const purge = () => run(async () => {
        await axios.post(`${URL}/purge`, purging === 'all' ? {} : { item_ids: [(purging as DeletedItem).id] });
        setPurging(null);
        await load();
    }, t('inventory.delete_error'));

    if (!items && !failure) return <LoadingState title={t('common.loading')} />;

    const nameOf = (item: DeletedItem) => resolveVisibleItemTitle(item, t('inventory.untitled_item'));
    const lastDay = (item: DeletedItem) => new Date(Date.parse(`${item.deleted_at.replace(' ', 'T')}Z`) + days * 86_400_000).toISOString();

    return (
        <div ref={listRef}>
            <BackButton fallback="/items" />
            <h1 className="page-title-lg clear-top truncate beside-back">{t('inventory.trash.title', { defaultValue: 'Recently deleted' })}</h1>
            {!items?.length ? (
                <EmptyState title={failure || t('inventory.trash.empty', { defaultValue: 'Nothing here' })} />
            ) : (
                <div className="trash">
                    <div className="trash-head">
                        <p className="quiet">{t('inventory.trash.note', { count: days, defaultValue: 'Items stay here for {{count}} days, then they are gone for good.' })}</p>
                        <button type="button" className="btn-ghost is-danger" disabled={busy} onClick={() => setPurging('all')}>{t('inventory.trash.empty_action', { defaultValue: 'Delete all' })}</button>
                    </div>
                    <ul>
                        {items.map((item) => (
                            <li key={item.id} className="line" data-move={String(item.id)}>
                                <ItemThumb className="is-small" src={item.thumbnail_path} />
                                <span className="line-copy">
                                    <strong>{nameOf(item)}</strong>
                                    <small>{formatRelativeDay(lastDay(item), language)}</small>
                                </span>
                                <span className="line-acts">
                                    <button type="button" className="btn-secondary btn-sm" disabled={busy} onClick={() => run(() => restoreItems([item.id]), t('inventory.trash.restore_error', { defaultValue: 'The item could not be put back' }))}>
                                        <Undo2 />{t('inventory.trash.restore', { defaultValue: 'Put back' })}
                                    </button>
                                    <button type="button" className="icon-btn is-danger" disabled={busy} onClick={() => setPurging(item)} aria-label={`${t('inventory.trash.purge', { defaultValue: 'Delete for good' })}: ${nameOf(item)}`}><Trash2 /></button>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            <ConfirmDialog
                isOpen={Boolean(purging)}
                title={purging && purging !== 'all' ? nameOf(purging) : t('inventory.trash.empty_action', { defaultValue: 'Delete all' })}
                description={t('inventory.trash.purge_confirm', { defaultValue: 'Photos and attached files are deleted too. This cannot be undone.' })}
                tone="danger"
                confirmLabel={t('inventory.trash.purge', { defaultValue: 'Delete for good' })}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                onClose={closePurge}
                onConfirm={purge}
                confirming={busy}
            />
            <FloatingToast open={Boolean(toast)} title={toast} tone="danger" onClose={() => setToast('')} />
        </div>
    );
}
