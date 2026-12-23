import { useEffect, type RefObject } from 'react';

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Pencere açıkken odak içeride kalır, sayfa kaymaz; kapanınca odak eski yerine döner. İlk odak `data-autofocus` öğesine gider. */
export function useDialogFocus(ref: RefObject<HTMLElement | null>, isOpen = true) {
    useEffect(() => {
        const dialog = ref.current;
        if (!isOpen || !dialog) return undefined;

        const previous = document.activeElement as HTMLElement | null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        (dialog.querySelector<HTMLElement>('[data-autofocus]') || dialog).focus({ preventScroll: true });

        const trap = (event: KeyboardEvent) => {
            if (event.key !== 'Tab') return;
            const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => element.offsetParent !== null);
            if (!focusable.length) return;
            const first = focusable[0];
            const last = focusable[focusable.length - 1];
            if (event.shiftKey && (document.activeElement === first || document.activeElement === dialog)) {
                event.preventDefault();
                last.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first.focus();
            }
        };
        dialog.addEventListener('keydown', trap);
        return () => {
            dialog.removeEventListener('keydown', trap);
            document.body.style.overflow = previousOverflow;
            previous?.focus?.({ preventScroll: true });
        };
    }, [ref, isOpen]);
}
