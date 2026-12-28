import axios from 'axios';
import { invalidateCache } from './apiCache';
import { ACTION_REQUEST_TIMEOUT_MS, createRequestConfig } from './httpRequests';
import { announceRestored } from '../lib/undoDelete';

/** Silme ve geri alma; kutu sayılarını, bakım ve alışveriş listesini, bildirimleri de değiştirir. */
export function invalidateItemData() {
    invalidateCache(/^\/api\/(items|boxes|maintenance|shopping|notifications)/);
}

export async function restoreItems(ids: number[]): Promise<number[]> {
    const { data } = await axios.post('/api/items/trash/restore', { item_ids: ids }, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));
    invalidateItemData();
    announceRestored(data.restoredIds);
    return data.restoredIds;
}
