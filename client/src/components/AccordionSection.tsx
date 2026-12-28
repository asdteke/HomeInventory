import React, { useState, useId } from 'react';
import { ChevronDown } from 'lucide-react';

interface AccordionSectionProps {
    title: React.ReactNode;
    description?: React.ReactNode;
    children: React.ReactNode;
    defaultOpen?: boolean;
    eyebrow?: React.ReactNode;
    badge?: React.ReactNode;
    icon?: React.ComponentType<{ className?: string }>;
    className?: string;
}

export default function AccordionSection({
    title,
    description,
    children,
    defaultOpen = false,
    badge,
    icon: Icon,
    className = ''
}: AccordionSectionProps) {
    const [isOpen, setIsOpen] = useState(defaultOpen);
    const contentId = useId();
    const buttonId = useId();

    return (
        <section className={`fold ${isOpen ? 'is-open' : ''} ${className}`.trim()} data-accordion-state={isOpen ? 'open' : 'closed'}>
            <button
                type="button"
                id={buttonId}
                onClick={() => setIsOpen((value) => !value)}
                className="fold-trigger"
                aria-expanded={isOpen}
                aria-controls={contentId}
            >
                {Icon && <Icon />}
                <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2"><h2>{title}</h2>{badge}</span>
                    {description && <p>{description}</p>}
                </span>
                <ChevronDown className="fold-chevron" aria-hidden="true" />
            </button>
            <div id={contentId} role="region" aria-labelledby={buttonId} aria-hidden={!isOpen} className="fold-body">
                <div><div>{children}</div></div>
            </div>
        </section>
    );
}
