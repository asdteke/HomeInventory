import { useLayoutEffect, useRef } from 'react';
import { useBackToClose } from '../hooks/useBackToClose';

const EASE_OUT = 'cubic-bezier(.22, 1, .36, 1)';
const FIELDS = 'input, select, textarea';

/** Parmağın altındaki bir liste baştan aşağı kaydırılmışsa hareket listenindir, pencerenin değil. */
function isScrolled(target: Element | null, panel: HTMLElement) {
    for (let element = target; element && panel.contains(element); element = element.parentElement) {
        if (element.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(element).overflowY)) return true;
    }
    return false;
}

/** Kapanan pencerenin görüntüsü bir an daha kalıp çekilir; asıl pencere hemen kalkar. */
function leave(scrim: HTMLElement, panel: HTMLElement, sheet: boolean) {
    if (!scrim.isConnected || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ghost = scrim.cloneNode(true) as HTMLElement;
    const ghostPanel = ghost.children[Array.from(scrim.children).indexOf(panel)] as HTMLElement;
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghostPanel.removeAttribute('role');
    ghostPanel.removeAttribute('aria-modal');
    ghost.style.pointerEvents = 'none';
    ghost.style.animation = 'none';
    ghostPanel.style.animation = 'none';
    const fields = panel.querySelectorAll<HTMLInputElement>(FIELDS);
    ghostPanel.querySelectorAll<HTMLInputElement>(FIELDS).forEach((field, index) => {
        if (field.type !== 'file') field.value = fields[index].value;
    });
    document.body.append(ghost);
    const body = panel.querySelector('.dialog-body');
    ghostPanel.scrollTop = panel.scrollTop;
    if (body) ghostPanel.querySelector('.dialog-body')!.scrollTop = body.scrollTop;
    const duration = sheet ? 260 : 130;
    ghostPanel.animate(sheet ? { transform: 'translateY(calc(100% + 24px))' } : { opacity: 0, transform: 'scale(.97)' }, { duration, easing: sheet ? 'cubic-bezier(.4, 0, .7, .4)' : 'ease-in', fill: 'forwards' });
    ghost.animate({ backgroundColor: 'transparent' }, { duration, fill: 'forwards' }).finished.finally(() => ghost.remove());
}

/**
 * Pencerenin ilk çocuğu olarak konur: telefonda aşağı kaydırınca, dokunmatikte geri hareketiyle kapatır,
 * kapanışını canlandırır. `always`: pencere her genişlikte alttan açılır.
 */
export default function SheetGrip({ onClose, always = false }: { onClose?: () => void; always?: boolean }) {
    const ref = useRef<HTMLSpanElement>(null);
    const closeRef = useRef(onClose);
    closeRef.current = onClose;
    useBackToClose(onClose);

    useLayoutEffect(() => {
        const panel = ref.current?.parentElement;
        const scrim = panel?.parentElement;
        if (!panel || !scrim) return undefined;
        const isSheet = () => always || window.matchMedia('(max-width: 640px)').matches;
        let start: { x: number; y: number; target: Element } | null = null;
        let offset = 0;
        let last = { y: 0, time: 0, speed: 0 };
        let settle = 0;

        const down = (event: TouchEvent) => {
            const target = event.target as Element;
            const { clientX, clientY } = event.touches[0];
            start = event.touches.length === 1 && isSheet() && !target.closest('textarea, input[type="range"]') ? { x: clientX, y: clientY, target } : null;
            last = { y: clientY, time: event.timeStamp, speed: 0 };
            offset = 0;
        };
        const move = (event: TouchEvent) => {
            if (!start) return;
            const { clientX, clientY } = event.touches[0];
            const distance = clientY - start.y;
            if (!offset) {
                if (Math.abs(distance) < 6 && Math.abs(clientX - start.x) < 6) return;
                if (distance <= Math.abs(clientX - start.x) || isScrolled(start.target, panel)) { start = null; return; }
                panel.style.animation = 'none';
            }
            event.preventDefault();
            offset = Math.max(1, distance);
            last = { y: clientY, time: event.timeStamp, speed: (clientY - last.y) / Math.max(1, event.timeStamp - last.time) };
            panel.style.transform = `translateY(${offset}px)`;
            scrim.style.backgroundColor = `color-mix(in srgb, var(--scrim) ${Math.round(100 * Math.max(0, 1 - offset / panel.offsetHeight))}%, transparent)`;
        };
        const settleBack = () => {
            panel.animate([{ transform: panel.style.transform }, { transform: 'none' }], { duration: 320, easing: EASE_OUT });
            panel.style.transform = '';
            scrim.style.backgroundColor = '';
        };
        const up = () => {
            if (!start || !offset) return;
            start = null;
            if (offset < 110 && last.speed < 0.5) { settleBack(); return; }
            closeRef.current?.();
            settle = window.setTimeout(settleBack, 80);
        };

        panel.addEventListener('touchstart', down, { passive: true });
        panel.addEventListener('touchmove', move, { passive: false });
        panel.addEventListener('touchend', up);
        panel.addEventListener('touchcancel', up);
        return () => {
            window.clearTimeout(settle);
            panel.removeEventListener('touchstart', down);
            panel.removeEventListener('touchmove', move);
            panel.removeEventListener('touchend', up);
            panel.removeEventListener('touchcancel', up);
            leave(scrim, panel, isSheet());
        };
    }, [always]);

    return <span ref={ref} className={`sheet-grip ${always ? 'is-always' : ''}`} aria-hidden="true" />;
}
