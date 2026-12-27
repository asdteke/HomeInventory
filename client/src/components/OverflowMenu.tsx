import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Ellipsis } from 'lucide-react';
import PageLink from './PageLink';
import { glass } from '../lib/glass';

export interface MenuAction {
    label: string;
    icon: ComponentType;
    to?: string;
    onSelect?: () => void;
    danger?: boolean;
    disabled?: boolean;
}

interface OverflowMenuProps {
    label: string;
    actions: Array<MenuAction | false | null | undefined>;
    /** `glass`: sayfanın üstünde yüzer; `tile`: karonun köşesinde durur; `plain`: düğme sırasında. */
    look?: 'glass' | 'tile' | 'plain';
    children?: ReactNode;
}

const LOOKS = { glass: 'round glass', tile: 'tile-more', plain: 'round bg-(--hi-fill) hover:bg-(--hi-fill-strong)' };

/** Üç noktanın altındaki seçenekler. */
export default function OverflowMenu({ label, actions, look = 'glass', children }: OverflowMenuProps) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const visible = actions.filter(Boolean) as MenuAction[];

    useEffect(() => {
        if (!open) return undefined;
        const onPointer = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
        };
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            triggerRef.current?.focus();
        };
        document.addEventListener('pointerdown', onPointer);
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('pointerdown', onPointer);
            document.removeEventListener('keydown', onKey);
        };
    }, [open]);

    if (!visible.length && !children) return null;

    return (
        <div ref={rootRef} className={`overflow-menu is-${look} ${open ? 'is-open' : ''}`}>
            <button
                type="button"
                ref={(element) => {
                    triggerRef.current = element;
                    return look === 'glass' ? glass(element) : undefined;
                }}
                className={LOOKS[look]}
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                aria-label={label}
            >
                <Ellipsis />
            </button>
            {open && (
                <div className="menu">
                    {children}
                    {visible.map(({ label: text, icon: Icon, to, onSelect, danger, disabled }) => (to
                        ? <PageLink key={text} to={to} className="menu-item"><Icon />{text}</PageLink>
                        : (
                            <button key={text} type="button" disabled={disabled} className={`menu-item ${danger ? 'is-danger' : ''}`} onClick={() => { setOpen(false); onSelect?.(); }}>
                                <Icon />{text}
                            </button>
                        )))}
                </div>
            )}
        </div>
    );
}
