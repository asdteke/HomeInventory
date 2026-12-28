import { useEffect, useState } from 'react';
import { fetchWithCache, getCachedData } from '../utils/apiCache';

export interface IndexedItem {
    id: number;
    name: string;
    quantity: number;
    min_quantity?: number;
    room_id: number | null;
    room_name: string;
    location_name: string;
    box_name: string;
    box_code: string;
    category_name: string;
    category_icon: string;
    thumbnail_path: string | null;
}

const URL = '/api/items/options';

/** Anında arama için hafif eşya dizini. */
export function useItemIndex(enabled = true): IndexedItem[] {
    const [items, setItems] = useState<IndexedItem[]>(() => getCachedData(URL)?.items || []);
    useEffect(() => {
        if (!enabled) return undefined;
        let active = true;
        fetchWithCache(URL, (data) => active && setItems(data.items || [])).catch(() => undefined);
        return () => { active = false; };
    }, [enabled]);
    return items;
}
