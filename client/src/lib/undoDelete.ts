const DELETED = 'items:deleted';
const RESTORED = 'items:restored';

export interface DeletedItems {
    ids: number[];
    /** Tek eşya silindiyse adı. */
    name?: string;
}

function subscribe<T>(type: string, run: (detail: T) => void) {
    const listener = (event: Event) => run((event as CustomEvent<T>).detail);
    window.addEventListener(type, listener);
    return () => window.removeEventListener(type, listener);
}

/** Silmenin ardından sayfa değişse bile geri alma bildirimi ekranda kalır; bildirimi Layout gösterir. */
export const announceDeleted = (detail: DeletedItems) => window.dispatchEvent(new CustomEvent(DELETED, { detail }));
export const onDeleted = (run: (detail: DeletedItems) => void) => subscribe(DELETED, run);

export const announceRestored = (ids: number[]) => window.dispatchEvent(new CustomEvent(RESTORED, { detail: ids }));
export const onRestored = (run: (ids: number[]) => void) => subscribe(RESTORED, run);
