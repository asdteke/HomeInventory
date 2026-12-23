import axios from 'axios';
import { createRequestConfig } from './httpRequests';

// Korumalı görseller oturum çereziyle bir kez iner; geri dönüşte yeniden istenmez.
const LIMIT_BYTES = 48 * 1024 * 1024;
const ready = new Map<string, { url: string; size: number }>();
const pending = new Map<string, Promise<string>>();
let used = 0;
let generation = 0;

function drop(src: string) {
    const entry = ready.get(src);
    if (!entry) return;
    ready.delete(src);
    used -= entry.size;
    URL.revokeObjectURL(entry.url);
}

export function peekImage(src?: string | null): string | null {
    return (src && ready.get(src)?.url) || null;
}

export function loadImage(src: string): Promise<string> {
    const entry = ready.get(src);
    if (entry) {
        ready.delete(src);
        ready.set(src, entry);
        return Promise.resolve(entry.url);
    }
    const running = pending.get(src);
    if (running) return running;

    const startedIn = generation;
    const request = axios.get(src, createRequestConfig({ timeout: 10000, responseType: 'blob' }))
        .then(({ data }) => {
            if (startedIn !== generation) throw new Error('Image store was cleared');
            const url = URL.createObjectURL(data);
            ready.set(src, { url, size: data.size });
            used += data.size;
            for (const oldest of ready.keys()) {
                if (used <= LIMIT_BYTES || oldest === src) break;
                drop(oldest);
            }
            return url;
        })
        .finally(() => { if (pending.get(src) === request) pending.delete(src); });
    pending.set(src, request);
    return request;
}

/** Hesap ya da ev değişince önceki kişinin görselleri bellekte kalmaz. */
export function clearImages() {
    generation += 1;
    pending.clear();
    for (const src of [...ready.keys()]) drop(src);
}
