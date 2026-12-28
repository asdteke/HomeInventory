import * as React from 'react';
import { useEffect, useRef, useState } from 'react';
import { loadImage, peekImage } from '../utils/imageStore';

export interface SecureImageProps {
    src?: string | null;
    alt: string;
    className?: string;
    fallback?: React.ReactNode;
    /** Ekrana yaklaşınca indirir. Kapsayıcısı konumlu (relative) olmalıdır. */
    lazy?: boolean;
}

export default function SecureImage({ src, alt, className = '', fallback = null, lazy = false }: SecureImageProps) {
    const [loaded, setLoaded] = useState<{ src: string; url: string | null } | null>(null);
    const [near, setNear] = useState(!lazy);
    const sentinelRef = useRef<HTMLSpanElement>(null);
    const url = loaded && loaded.src === src ? loaded.url : peekImage(src);
    const failed = Boolean(loaded && loaded.src === src && !loaded.url);

    useEffect(() => {
        const sentinel = sentinelRef.current;
        if (near || !sentinel) return undefined;
        const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setNear(true), { rootMargin: '500px' });
        observer.observe(sentinel);
        return () => observer.disconnect();
    }, [near]);

    useEffect(() => {
        if (!src || !near) return undefined;
        let active = true;
        loadImage(src).then(
            (next) => active && setLoaded({ src, url: next }),
            () => active && setLoaded({ src, url: null })
        );
        return () => { active = false; };
    }, [src, near]);

    if (!src || failed || !url) {
        return <>{fallback}{!near && <span ref={sentinelRef} className="image-sentinel" aria-hidden="true" />}</>;
    }
    return <img src={url} alt={alt} className={className} decoding="async" draggable={false} />;
}
