import type { MouseEvent, PointerEvent, Ref } from 'react';
import { Link, useNavigate, type LinkProps } from 'react-router';
import { transitionPage } from '../lib/pageTransition';
import { fetchWithCache, hasCache } from '../utils/apiCache';

interface PageLinkProps extends LinkProps {
    ref?: Ref<HTMLAnchorElement>;
    /** Açılan sayfaya taşınacak fotoğrafın eşya kimliği. */
    heroId?: number | string;
}

/** Sayfa geçişiyle açılan bağlantı. Yeni sekmede açma gibi tarayıcı davranışlarına dokunmaz. */
export default function PageLink({ heroId, onClick, onPointerDown, to, state, replace, ...rest }: PageLinkProps) {
    const navigate = useNavigate();
    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || rest.target) return;
        event.preventDefault();
        transitionPage(() => navigate(to, { state, replace }), { heroId, from: event.currentTarget });
    };
    // Basılı tutma ile bırakma arasında eşya getirilir; sayfa dolu açılır, fotoğraf kesilmeden taşınır.
    const handlePointerDown = (event: PointerEvent<HTMLAnchorElement>) => {
        onPointerDown?.(event);
        const url = `/api/items/${heroId}`;
        if (to === `/items/${heroId}` && !hasCache(url)) fetchWithCache(url, () => undefined).catch(() => undefined);
    };
    return <Link {...rest} onPointerDown={handlePointerDown} to={to} state={state} replace={replace} onClick={handleClick} />;
}
