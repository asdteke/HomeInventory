import { useSyncExternalStore } from 'react';
import { isLauncherShell } from '../utils/launcherShell';

interface InstallPrompt extends Event { prompt: () => Promise<unknown> }

let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();
const update = (next: InstallPrompt | null) => {
    prompt = next;
    listeners.forEach((listener) => listener());
};

// Tarayıcı bu olayı sayfa açılırken bir kez yollar; ayarlar açılana kadar burada bekler.
window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    update(event as InstallPrompt);
});
window.addEventListener('appinstalled', () => update(null));

const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const isAppleTouch = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** `prompt`: tek dokunuşla kurulur, `apple`: Safari'nin paylaş menüsünden kurulur, `null`: kurulu ya da kurulamaz. */
export function useInstall() {
    const mode = useSyncExternalStore(
        (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
        () => (isLauncherShell() || isInstalled() ? null : prompt ? 'prompt' : isAppleTouch() ? 'apple' : null)
    );
    const install = async () => {
        const current = prompt;
        if (!current) return;
        await current.prompt();
        update(null);
    };
    return { mode, install };
}
