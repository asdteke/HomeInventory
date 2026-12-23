import { useEffect, useRef, useState } from 'react';

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789+/';

/** Değer değişince harfler soldan sağa çözülür. */
export default function Scrambled({ value }: { value: string }) {
    const [text, setText] = useState(value);
    const shown = useRef(value);

    useEffect(() => {
        if (shown.current === value) return undefined;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            shown.current = value;
            setText(value);
            return undefined;
        }
        const from = shown.current;
        const start = performance.now();
        let frame = 0;
        const step = (now: number) => {
            const progress = Math.min(1, (now - start) / 620);
            const length = Math.round(from.length + (value.length - from.length) * progress);
            const solved = Math.floor(value.length * progress);
            let next = value.slice(0, solved);
            while (next.length < length) next += GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
            shown.current = progress === 1 ? value : next;
            setText(shown.current);
            if (progress < 1) frame = requestAnimationFrame(step);
        };
        frame = requestAnimationFrame(step);
        return () => cancelAnimationFrame(frame);
    }, [value]);

    return <span className="scrambled" dir="ltr" aria-label={value}><span aria-hidden="true">{text}</span></span>;
}
