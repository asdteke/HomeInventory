import React from 'react';
import { Link } from 'react-router';

function resolveMetaTone(tone?: string) {
    return tone === 'warning' ? 'tag is-warning' : 'tag';
}

function normalizeHeaderText(value?: string) {
    return String(value || '').trim().toLocaleLowerCase();
}

export interface BreadcrumbItem {
    label: string;
    to?: string;
}

export type MetaItem = string | { label: string; tone?: 'accent' | 'secondary' | 'warning' | 'default' };

export interface PageHeaderProps {
    kicker?: string;
    title: string;
    description?: string;
    meta?: MetaItem[];
    actions?: React.ReactNode;
    children?: React.ReactNode;
    className?: string;
    breadcrumbs?: BreadcrumbItem[];
}

export function PageHeader({
    title,
    description,
    meta = [],
    actions,
    children,
    className = '',
    breadcrumbs = []
}: PageHeaderProps) {
    const normalizedTitle = normalizeHeaderText(title);
    const filteredBreadcrumbs = breadcrumbs.filter((crumb, index) => {
        if (index !== breadcrumbs.length - 1) {
            return true;
        }

        return normalizeHeaderText(crumb?.label) !== normalizedTitle;
    });
    return (
        <header className={`page-head ${className}`.trim()}>
            <div className="min-w-0">
                {filteredBreadcrumbs.length > 0 && (
                    <nav aria-label="Breadcrumb" className="mb-2">
                        <ol className="flex flex-wrap items-center gap-2 text-sm text-(--hi-text-muted)">
                            {filteredBreadcrumbs.map((crumb, index) => (
                                <li key={`${crumb.label}-${index}`} className="flex items-center gap-2">
                                    {index > 0 && <span aria-hidden="true">/</span>}
                                    {crumb.to ? <Link to={crumb.to} className="hover:text-(--hi-text)">{crumb.label}</Link> : <span>{crumb.label}</span>}
                                </li>
                            ))}
                        </ol>
                    </nav>
                )}
                <h1>{title}</h1>
                {description && <p>{description}</p>}
                {meta.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                        {meta.map((item, index) => {
                            const label = typeof item === 'string' ? item : item.label;
                            return <span key={`${label}-${index}`} className={resolveMetaTone(typeof item === 'string' ? undefined : item.tone)}>{label}</span>;
                        })}
                    </div>
                )}
            </div>
            {actions && <div className="page-actions">{actions}</div>}
            {children && <div className="w-full">{children}</div>}
        </header>
    );
}

export interface SectionHeaderProps {
    eyebrow?: string;
    title: string;
    description?: string;
    action?: React.ReactNode;
    className?: string;
}

export function SectionHeader({ title, description, action, className = '' }: SectionHeaderProps) {
    return (
        <div className={`section-head ${className}`.trim()}>
            <div className="min-w-0">
                <h2 className="section-title">{title}</h2>
                {description && <p className="mt-1 max-w-[62ch] text-sm text-(--hi-text-soft)">{description}</p>}
            </div>
            {action}
        </div>
    );
}

export interface NoticeBannerProps {
    icon?: React.ComponentType<{ className?: string }>;
    title?: string;
    description?: string;
    tone?: 'info' | 'success' | 'warning' | 'danger';
    action?: React.ReactNode;
    className?: string;
}

export function NoticeBanner({ icon: Icon, title, description, tone = 'info', action, className = '' }: NoticeBannerProps) {
    return (
        <div
            role={tone === 'danger' ? 'alert' : 'status'}
            aria-live={tone === 'danger' ? 'assertive' : 'polite'}
            className={`notice is-${tone} ${className}`.trim()}
        >
            {Icon && <Icon />}
            <div className="min-w-0 flex-1">
                {title && <p className="font-semibold">{title}</p>}
                {description && <p>{description}</p>}
            </div>
            {action}
        </div>
    );
}

export interface LoadingStateProps {
    title: string;
    description?: string;
    compact?: boolean;
    className?: string;
}

export function LoadingState({ title, description, compact = false, className = '' }: LoadingStateProps) {
    if (compact) {
        return (
            <div role="status" aria-live="polite" className={`inline-flex items-center gap-2 text-sm text-(--hi-text-soft) ${className}`.trim()}>
                <span className="spinner h-4! w-4! border-2!" aria-hidden="true" />
                <span>{title}</span>
            </div>
        );
    }

    return (
        <div role="status" aria-live="polite" className={`empty min-h-64 content-center ${className}`.trim()}>
            <span className="spinner" aria-hidden="true" />
            <p className="mt-2 font-semibold text-(--hi-text)!">{title}</p>
            {description && <p>{description}</p>}
        </div>
    );
}

export interface EmptyStateTip {
    title: string;
    description: string;
}

export interface EmptyStateProps {
    icon?: React.ComponentType<{ className?: string }>;
    title: string;
    description?: string;
    actions?: React.ReactNode;
    tips?: EmptyStateTip[];
    align?: 'center' | 'left';
    className?: string;
}

/** Boş raf: içi boşalmış ama yeri hazır. */
export function EmptyShelf() {
    return (
        <svg className="empty-art" viewBox="0 0 132 92" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M8 34h116M8 76h116M16 34v8M116 34v8M16 76v8M116 76v8" />
            <path d="M74 76V56l14-7 14 7v20" strokeDasharray="3 5" />
            <path d="M28 34V16h18v18M46 34V22h9v12" strokeDasharray="3 5" />
        </svg>
    );
}

export function EmptyState({ title, description, actions, tips = [], className = '' }: EmptyStateProps) {
    return (
        <div className={`empty ${className}`.trim()}>
            <EmptyShelf />
            <h3>{title}</h3>
            {description && <p>{description}</p>}
            {actions && <div className="empty-actions">{actions}</div>}
            {tips.length > 0 && (
                <ul className="mt-6 grid w-full max-w-3xl gap-4 text-start sm:grid-cols-3">
                    {tips.map((tip) => (
                        <li key={tip.title}>
                            <strong className="text-sm">{tip.title}</strong>
                            <p className="mt-1 text-sm!">{tip.description}</p>
                        </li>
                    ))}
                </ul>
            )}
        </div>
    );
}
