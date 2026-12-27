import React, { cloneElement, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export interface TooltipProps {
    label?: React.ReactNode;
    children: React.ReactNode;
    side?: 'top' | 'right';
    className?: string;
    panelClassName?: string;
    disabled?: boolean;
}

export default function Tooltip({
    label,
    children,
    side = 'top',
    className = '',
    panelClassName = '',
    disabled = false
}: TooltipProps) {
    const tooltipId = useId();
    const triggerRef = useRef<HTMLSpanElement>(null);
    const panelRef = useRef<HTMLSpanElement>(null);
    const [isOpen, setIsOpen] = useState(false);
    const [position, setPosition] = useState({
        left: 0,
        top: 0,
        transform: 'translate(-50%, -100%)'
    });

    if (!label) {
        return <>{children}</>;
    }

    const updatePosition = useCallback(() => {
        const trigger = triggerRef.current;
        if (!trigger) return;

        const triggerRect = trigger.getBoundingClientRect();
        const { width: panelWidth = 0, height: panelHeight = 0 } = panelRef.current?.getBoundingClientRect() || {};
        const viewportPadding = 16;

        if (side === 'right') {
            const canFitRight = triggerRect.right + 12 + panelWidth <= window.innerWidth - viewportPadding;
            setPosition({
                left: canFitRight ? triggerRect.right + 12 : triggerRect.left - 12,
                top: triggerRect.top + triggerRect.height / 2,
                transform: canFitRight ? 'translate(0, -50%)' : 'translate(-100%, -50%)'
            });
            return;
        }

        const halfPanel = panelWidth / 2;
        const centeredLeft = triggerRect.left + triggerRect.width / 2;
        const fitsAbove = triggerRect.top - 8 - panelHeight >= 8;
        setPosition({
            left: Math.min(window.innerWidth - viewportPadding - halfPanel, Math.max(viewportPadding + halfPanel, centeredLeft)),
            top: fitsAbove ? triggerRect.top - 8 : triggerRect.bottom + 8,
            transform: fitsAbove ? 'translate(-50%, -100%)' : 'translate(-50%, 0)'
        });
    }, [side]);

    useLayoutEffect(() => {
        if (isOpen) updatePosition();
    }, [isOpen, updatePosition]);

    useEffect(() => {
        if (!isOpen) return undefined;

        const reposition = () => updatePosition();
        window.addEventListener('resize', reposition);
        window.addEventListener('scroll', reposition, true);
        return () => {
            window.removeEventListener('resize', reposition);
            window.removeEventListener('scroll', reposition, true);
        };
    }, [isOpen, updatePosition]);

    const child = isValidElement(children)
        ? cloneElement(children as React.ReactElement<any>, {
            'aria-describedby': tooltipId,
            ...(children.props as object)
        })
        : children;

    return (
        <span
            ref={triggerRef}
            className={`group/tooltip relative inline-flex ${className}`.trim()}
            onMouseEnter={() => setIsOpen(true)}
            onMouseLeave={() => setIsOpen(false)}
            onClickCapture={() => setIsOpen(false)}
            onFocusCapture={(event) => { if (event.target.matches(':focus-visible')) setIsOpen(true); }}
            onBlurCapture={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOpen(false);
            }}
        >
            {child}
            {isOpen && !disabled && typeof document !== 'undefined' && createPortal(
                <span
                    ref={panelRef}
                    id={tooltipId}
                    role="tooltip"
                    className={`tooltip ${panelClassName}`.trim()}
                    style={{ left: position.left, top: position.top, transform: position.transform }}
                >
                    {label}
                </span>,
                document.body
            )}
        </span>
    );
}
