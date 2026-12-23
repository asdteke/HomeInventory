import type { MouseEvent, Ref } from 'react';
import { Link, useNavigate, type LinkProps } from 'react-router';
import { transitionPage } from '../lib/pageTransition';

interface PageLinkProps extends LinkProps {
    ref?: Ref<HTMLAnchorElement>;
    /** Açılan sayfaya taşınacak fotoğrafın eşya kimliği. */
    heroId?: number | string;
}

/** Sayfa geçişiyle açılan bağlantı. Yeni sekmede açma gibi tarayıcı davranışlarına dokunmaz. */
export default function PageLink({ heroId, onClick, to, state, replace, ...rest }: PageLinkProps) {
    const navigate = useNavigate();
    const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || rest.target) return;
        event.preventDefault();
        transitionPage(() => navigate(to, { state, replace }), { heroId, from: event.currentTarget });
    };
    return <Link {...rest} to={to} state={state} replace={replace} onClick={handleClick} />;
}
