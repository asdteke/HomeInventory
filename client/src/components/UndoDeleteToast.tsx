import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import FloatingToast from './FloatingToast';
import { onDeleted, type DeletedItems } from '../lib/undoDelete';
import { transitionPage } from '../lib/pageTransition';
import { getRequestErrorMessage } from '../utils/httpRequests';
import { restoreItems } from '../utils/itemTrash';

const UNDO_MS = 8000;

/** "Matkap silindi · Geri al": silinen eşya buradan tek dokunuşla döner. */
export default function UndoDeleteToast() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const [deleted, setDeleted] = useState<(DeletedItems & { key: number }) | null>(null);
    const [failure, setFailure] = useState('');

    useEffect(() => onDeleted((detail) => {
        setFailure('');
        setDeleted({ ...detail, key: Date.now() });
    }), []);

    const undo = async ({ ids, name }: DeletedItems) => {
        try {
            const [restored] = await restoreItems(ids);
            if (name) transitionPage(() => navigate(`/items/${restored}`));
        } catch (error) {
            setFailure(getRequestErrorMessage(error, t('inventory.trash.restore_error', { defaultValue: 'The item could not be put back' })));
        }
    };

    if (failure) return <FloatingToast title={failure} tone="danger" onClose={() => setFailure('')} />;
    if (!deleted) return null;
    return (
        <FloatingToast
            key={deleted.key}
            title={deleted.name
                ? t('inventory.trash.deleted_one', { name: deleted.name, defaultValue: '{{name}} deleted' })
                : t('inventory.trash.deleted_many', { count: deleted.ids.length, defaultValue: 'Items deleted: {{count}}' })}
            tone="info"
            duration={UNDO_MS}
            actionLabel={t('common.undo', { defaultValue: 'Undo' })}
            onAction={() => void undo(deleted)}
            onClose={() => setDeleted((current) => (current?.key === deleted.key ? null : current))}
        />
    );
}
