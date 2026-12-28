import { useEffect, useRef } from 'react';

interface Watcher { onclose: (() => void) | null; destroy: () => void }

/** Dokunmatik cihazda geri tuşu ya da geri hareketi sayfadan çıkmaz, açık olanı kapatır. */
export function useBackToClose(onClose: (() => void) | undefined, active = true) {
    const closeRef = useRef(onClose);
    closeRef.current = onClose;
    useEffect(() => {
        const CloseWatcher = (window as unknown as { CloseWatcher?: new () => Watcher }).CloseWatcher;
        if (!active || !CloseWatcher || !window.matchMedia('(pointer: coarse)').matches) return undefined;
        let watcher: Watcher;
        const watch = () => {
            watcher = new CloseWatcher();
            // Pencere kapanmayı reddederse (kayıt sürüyorsa) bir sonraki geri hareketi de yakalanır.
            watcher.onclose = () => { watch(); closeRef.current?.(); };
        };
        watch();
        return () => { watcher.onclose = null; watcher.destroy(); };
    }, [active]);
}
