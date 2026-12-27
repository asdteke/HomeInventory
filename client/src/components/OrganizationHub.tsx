import type { ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import PageLink from './PageLink';
import { glass } from '../lib/glass';

/** Kutular, odalar ve kategoriler arasında geçiş; sayfanın kendi düğmeleri yanına gelir. */
export function OrganizeBar({ children }: { children?: ReactNode }) {
    const { t } = useTranslation();
    const { pathname } = useLocation();
    const sections = [
        { to: '/organize/boxes', label: t('navigation.boxes') },
        { to: '/organize/rooms', label: t('navigation.rooms') },
        { to: '/organize/categories', label: t('navigation.categories') }
    ];

    return (
        <div className="filter-bar clear-top">
            <nav className="chips glass" ref={glass} aria-label={t('navigation.organization')}>
                <div>
                    {sections.map(({ to, label }) => <PageLink key={to} to={to} replace aria-current={pathname === to ? 'page' : undefined}>{label}</PageLink>)}
                </div>
            </nav>
            {children}
        </div>
    );
}

export default function OrganizationHub() {
    return <Outlet />;
}
