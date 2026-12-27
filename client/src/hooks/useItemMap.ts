import { useMemo } from 'react';
import { useItemIndex, type IndexedItem } from './useItemIndex';

/** Yalnız eşya kimliği taşıyan kayıtlara fotoğraf ve yer bilgisi bulmak için. */
export function useItemMap(): Map<number, IndexedItem> {
    const items = useItemIndex();
    return useMemo(() => new Map(items.map((item) => [Number(item.id), item])), [items]);
}
