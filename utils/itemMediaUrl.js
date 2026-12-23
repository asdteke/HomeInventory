import { normalizeStoredPath } from './mediaStorage.js';

/** Diskteki eşya görselinin, oturumla korunan adresi. */
export function buildItemMediaUrl(storedPath) {
    const normalized = normalizeStoredPath(storedPath);
    if (!normalized) {
        return null;
    }

    const parts = normalized.split('/');
    const filename = parts.at(-1);

    if (normalized.startsWith('uploads/invoices/thumbnails/')) {
        return `/api/items/media/invoice-thumbnail/${filename}`;
    }

    if (normalized.startsWith('uploads/invoices/')) {
        return `/api/items/media/invoice/${filename}`;
    }

    if (normalized.startsWith('uploads/thumbnails/')) {
        return `/api/items/media/thumbnail/${filename}`;
    }

    if (normalized.startsWith('uploads/')) {
        return `/api/items/media/photo/${filename}`;
    }

    return null;
}
