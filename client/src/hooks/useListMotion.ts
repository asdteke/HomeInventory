import { useLayoutEffect, useRef } from 'react';

interface Place { x: number; y: number }

const EASE = 'cubic-bezier(.3, .9, .3, 1)';

/**
 * Listede yer değiştiren satırı eski yerinden yenisine kaydırır. Satırlar `data-move` ile işaretlenir;
 * `data-move-from`, satırın başka bir listede bıraktığı kimliktir. `signature` değişmedikçe hareket olmaz.
 */
export function useListMotion<T extends HTMLElement>(signature: string) {
    const root = useRef<T>(null);
    const places = useRef<Map<string, Place> | null>(null);
    const previous = useRef(signature);

    useLayoutEffect(() => {
        if (!root.current) {
            places.current = null;
            return;
        }
        const before = places.current;
        const moving = previous.current !== signature && before && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        previous.current = signature;

        const rows = Array.from(root.current.querySelectorAll<HTMLElement>('[data-move]')).map((element) => {
            const box = element.getBoundingClientRect();
            const shift = new DOMMatrixReadOnly(getComputedStyle(element).transform);
            return { element, shift, x: box.left - shift.m41 + window.scrollX, y: box.top - shift.m42 + window.scrollY };
        });
        places.current = new Map(rows.map(({ element, x, y }) => [element.dataset.move!, { x, y }]));
        if (!moving) return;

        rows.forEach(({ element, shift, x, y }) => {
            const from = before.get(element.dataset.move!) || before.get(element.dataset.moveFrom || '');
            if (!from) {
                element.animate([{ opacity: 0, transform: 'translateY(-10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
                return;
            }
            const dx = from.x - x + shift.m41;
            const dy = from.y - y + shift.m42;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            element.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 420, easing: EASE });
        });
    });

    return root;
}
