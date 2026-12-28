import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router';
import { useTranslation } from 'react-i18next';
import SheetGrip from './SheetGrip';
import { useAuth } from '../context/AuthContext';
import {
    ArrowRightLeft, Box, Home, KeyRound, LogOut, Menu, Moon, Package,
    PanelLeft, Plus, ScanLine, Search, Settings, Shield, ShoppingCart, Sun, User, Wrench, X
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import CommandPalette from './CommandPalette';
import PageLink from './PageLink';
import { BRAND_NAME } from '../constants/branding';
import { useTheme } from '../context/ThemeContext';
import LanguageSwitcher from './LanguageSwitcher';
import SegmentedToggle from './SegmentedToggle';
import Tooltip from './Tooltip';
import UndoDeleteToast from './UndoDeleteToast';
import { ConfirmDialog } from './ModalDialog';
import { glass } from '../lib/glass';
import { pageCommitted } from '../lib/pageTransition';
import { isLauncherShell, LAUNCHER_ACCOUNT_EVENT, LAUNCHER_NAVIGATE_EVENT, LAUNCHER_SHELL_ROUTES, publishLauncherState } from '../utils/launcherShell';

const QRScanner = lazy(() => import('./QRScanner'));
const IntroTour = lazy(() => import('./IntroTour'));

interface NavEntry {
    to: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    end?: boolean;
    /** Bu öğeyi de etkin sayan başka adresler. */
    activePaths?: string[];
    divider?: boolean;
}

function isEntryActive(entry: NavEntry, pathname: string) {
    const under = (path: string) => pathname === path || pathname.startsWith(`${path}/`);
    return entry.end ? pathname === entry.to : under(entry.to) || Boolean(entry.activePaths?.some(under));
}

function ShellLink({ entry, compact = false, onClick }: { entry: NavEntry; compact?: boolean; onClick?: () => void }) {
    const { pathname } = useLocation();
    const active = isEntryActive(entry, pathname);
    const Icon = entry.icon;
    const link = (
        <PageLink
            to={entry.to}
            onClick={onClick}
            aria-current={active ? 'page' : undefined}
            aria-label={compact ? entry.label : undefined}
            className={`shell-link ${active ? 'is-active' : ''}`}
            data-shell-link={entry.to}
        >
            <Icon />
            <span className="truncate">{entry.label}</span>
        </PageLink>
    );
    return onClick ? link : <Tooltip label={entry.label} side="right" className="w-full" disabled={!compact}>{link}</Tooltip>;
}

const SIDEBAR_MIN = 216;
const SIDEBAR_MAX = 288;
/** Simge, boşluklar ve iç paylar: sayfa adının dışında kalan genişlik. */
const SIDEBAR_CHROME = 76;

/** Yazdıkça envanteri süzer; başka sayfadayken envantere götürür. */
function TopSearch({ label }: { label: string }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const { pathname, search } = useLocation();
    const onItems = pathname === '/items';
    const current = onItems ? new URLSearchParams(search).get('search') || '' : '';
    const [value, setValue] = useState(current);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        if (document.activeElement !== inputRef.current) setValue(current);
    }, [current]);

    const change = (next: string) => {
        setValue(next);
        if (!onItems && !next.trim()) return;
        const params = new URLSearchParams(onItems ? search : '');
        if (next) params.set('search', next);
        else params.delete('search');
        navigate({ pathname: '/items', search: params.toString() }, { replace: onItems });
    };

    return (
        <label className="shell-find glass" ref={glass}>
            <Search aria-hidden="true" />
            <input
                ref={inputRef}
                type="search"
                value={value}
                onChange={(event) => change(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key !== 'Escape') return;
                    if (value) change('');
                    else event.currentTarget.blur();
                }}
                placeholder={t('inventory.search_placeholder')}
                aria-label={label}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="search"
            />
            {value && <button type="button" onClick={() => change('')} aria-label={t('common.clear', { defaultValue: 'Clear' })}><X /></button>}
        </label>
    );
}

export default function Layout() {
    const { user, logout, isAdmin } = useAuth();
    const { t } = useTranslation();
    const { theme, setTheme } = useTheme();
    const navigate = useNavigate();
    const location = useLocation();
    const navigationType = useNavigationType();
    const [sidebarOpen, setSidebarOpen] = useState(() => window.localStorage?.getItem('sidebar') !== 'compact');
    const [paletteOpen, setPaletteOpen] = useState(false);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [showQRScanner, setShowQRScanner] = useState(false);
    const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
    const [logoutSubmitting, setLogoutSubmitting] = useState(false);
    const [profileMenuOpen, setProfileMenuOpen] = useState(false);
    const profileMenuRef = useRef<HTMLDivElement>(null);
    const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);
    const mobileMenuDialogRef = useRef<HTMLDivElement>(null);
    // In the launcher's app window the launcher sidebar is the only sidebar.
    const [launcherShell] = useState(isLauncherShell);
    const userInitial = user?.username?.charAt(0)?.toUpperCase() || 'H';
    const [shouldMountIntroTour] = useState<boolean>(() => {
        if (typeof window === 'undefined') {
            return false;
        }
        return window.localStorage?.getItem('enableIntroTour') === 'true';
    });

    const closeMobileMenu = useCallback(() => {
        setMobileMenuOpen(false);
    }, []);

    const closePalette = useCallback(() => setPaletteOpen(false), []);
    const openScanner = useCallback(() => setShowQRScanner(true), []);

    const toggleSidebar = () => {
        window.localStorage?.setItem('sidebar', sidebarOpen ? 'compact' : 'open');
        setSidebarOpen(!sidebarOpen);
    };

    // ⌘K her yerde, "/" yalnız yazı alanı dışındayken aramayı açar.
    useEffect(() => {
        const handleKey = (event: KeyboardEvent) => {
            const typing = event.target instanceof HTMLElement && (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName));
            const shortcut = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k';
            if (shortcut || (event.key === '/' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey)) {
                if (document.querySelector('[role="dialog"][aria-modal="true"]')) return;
                event.preventDefault();
                setPaletteOpen(true);
            }
        };
        document.addEventListener('keydown', handleKey);
        return () => document.removeEventListener('keydown', handleKey);
    }, []);

    // Geri dönünce listenin kaldığı yer korunur; yeni sayfa baştan açılır.
    const scrollPositions = useRef(new Map<string, number>());
    const pageRef = useRef({ key: '', pathname: '' });
    useEffect(() => {
        window.history.scrollRestoration = 'manual';
        const remember = () => scrollPositions.current.set(pageRef.current.key, window.scrollY);
        window.addEventListener('scroll', remember, { passive: true });
        return () => {
            window.history.scrollRestoration = 'auto';
            window.removeEventListener('scroll', remember);
        };
    }, []);
    useLayoutEffect(() => {
        const changedPage = pageRef.current.pathname !== location.pathname;
        const returning = navigationType === 'POP';
        const top = returning ? scrollPositions.current.get(location.key) || 0 : 0;
        pageRef.current = { key: location.key, pathname: location.pathname };
        if (changedPage && !location.hash) window.scrollTo(0, top);
        pageCommitted(changedPage);
    }, [location, navigationType]);

    // Etkin sayfanın arkasındaki yüzey bir öğeden ötekine kayar.
    const navRef = useRef<HTMLElement>(null);
    const [pillTop, setPillTop] = useState<number | null>(null);
    // Çubuk, seçili dilin en uzun sayfa adı kadar geniştir; son genişlik açılışta sıçramasın diye saklanır.
    const [sidebarWidth, setSidebarWidth] = useState(() => Number(window.localStorage?.getItem('sidebar-width')) || SIDEBAR_MIN);

    const openLogoutConfirm = () => {
        closeMobileMenu();
        setProfileMenuOpen(false);
        setShowLogoutConfirm(true);
    };

    useEffect(() => {
        setProfileMenuOpen(false);
        closeMobileMenu();
    }, [closeMobileMenu, location.pathname, location.search, location.hash]);

    useEffect(() => {
        if (!mobileMenuOpen) {
            return undefined;
        }

        const previousOverflow = document.body.style.overflow;
        const previousOverscrollBehavior = document.body.style.overscrollBehavior;
        const focusableSelector = [
            'a[href]',
            'button:not([disabled])',
            'input:not([disabled])',
            'select:not([disabled])',
            'textarea:not([disabled])',
            '[tabindex]:not([tabindex="-1"])'
        ].join(',');

        document.body.style.overflow = 'hidden';
        document.body.style.overscrollBehavior = 'none';

        const focusFrame = window.requestAnimationFrame(() => {
            const initialFocus = mobileMenuDialogRef.current?.querySelector<HTMLElement>('[data-mobile-drawer-close="true"]');
            initialFocus?.focus({ preventScroll: true });
        });

        const handleKeyDown = (event: KeyboardEvent) => {
            if (document.querySelector('[data-language-switcher-portal="true"]')) {
                return;
            }

            if (event.key === 'Escape') {
                event.preventDefault();
                closeMobileMenu();
                return;
            }

            if (event.key !== 'Tab') {
                return;
            }

            const dialog = mobileMenuDialogRef.current;
            if (!dialog) {
                return;
            }

            const focusableElements = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector))
                .filter((element) => element.offsetParent !== null);
            if (focusableElements.length === 0) {
                event.preventDefault();
                dialog.focus({ preventScroll: true });
                return;
            }

            const firstFocusable = focusableElements[0];
            const lastFocusable = focusableElements[focusableElements.length - 1];
            if (event.shiftKey && document.activeElement === firstFocusable) {
                event.preventDefault();
                lastFocusable.focus();
            } else if (!event.shiftKey && document.activeElement === lastFocusable) {
                event.preventDefault();
                firstFocusable.focus();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            window.cancelAnimationFrame(focusFrame);
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
            document.body.style.overscrollBehavior = previousOverscrollBehavior;
            mobileMenuButtonRef.current?.focus({ preventScroll: true });
        };
    }, [closeMobileMenu, mobileMenuOpen]);

    useEffect(() => {
        if (!profileMenuOpen) {
            return undefined;
        }

        const handlePointerDown = (event: MouseEvent) => {
            if (event.target instanceof Element && event.target.closest('[data-language-switcher-portal="true"]')) {
                return;
            }

            if (profileMenuRef.current && !profileMenuRef.current.contains(event.target as Node)) {
                setProfileMenuOpen(false);
            }
        };

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setProfileMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);

        return () => {
            document.removeEventListener('mousedown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [profileMenuOpen]);

    const handleLogout = async () => {
        setLogoutSubmitting(true);
        try {
            await logout();
            navigate('/', { replace: true });
        } finally {
            setLogoutSubmitting(false);
        }
    };

    // Layout only renders for a signed-in user; the launcher mirrors that.
    useEffect(() => {
        if (!launcherShell) return undefined;
        publishLauncherState({ signedIn: true, isAdmin: Boolean(isAdmin), userName: user?.username || undefined });
        return () => publishLauncherState({ signedIn: false, isAdmin: false, userName: undefined });
    }, [launcherShell, isAdmin, user?.username]);

    useEffect(() => {
        if (!launcherShell) return undefined;
        const handleNavigate = (event: Event) => {
            const route = (event as CustomEvent<unknown>).detail;
            if (typeof route === 'string' && LAUNCHER_SHELL_ROUTES.includes(route)) {
                navigate(route);
            }
        };
        const handleAccount = () => setProfileMenuOpen((current) => !current);
        window.addEventListener(LAUNCHER_NAVIGATE_EVENT, handleNavigate);
        window.addEventListener(LAUNCHER_ACCOUNT_EVENT, handleAccount);
        return () => {
            window.removeEventListener(LAUNCHER_NAVIGATE_EVENT, handleNavigate);
            window.removeEventListener(LAUNCHER_ACCOUNT_EVENT, handleAccount);
        };
    }, [launcherShell, navigate]);

    const navItems = useMemo<NavEntry[]>(() => ([
        { to: '/', label: t('navigation.home'), icon: Home, end: true },
        { to: '/items', label: t('navigation.inventory'), icon: Package, activePaths: ['/organize/rooms', '/organize/categories', '/qr-labels', '/storage-labels', '/report'] },
        { to: '/organize/boxes', label: t('navigation.boxes'), icon: Box, activePaths: ['/box-labels'] },
        { to: '/shopping', label: t('navigation.shopping'), icon: ShoppingCart, divider: true },
        { to: '/maintenance', label: t('navigation.maintenance'), icon: Wrench },
        { to: '/borrow-requests', label: t('navigation.borrow_requests'), icon: ArrowRightLeft },
        { to: '/vault', label: t('navigation.personal_vault'), icon: KeyRound },
        { to: '/settings', label: t('navigation.settings'), icon: Settings, divider: true },
        ...(isAdmin ? [{ to: '/admin', label: t('navigation.admin_panel'), icon: Shield }] : [])
    ]), [t, isAdmin]);

    useLayoutEffect(() => {
        const active = navRef.current?.querySelector<HTMLElement>('.shell-link.is-active');
        if (!active || !navRef.current) {
            setPillTop(null);
            return;
        }
        setPillTop(active.getBoundingClientRect().top - navRef.current.getBoundingClientRect().top + navRef.current.scrollTop);
    }, [location.pathname, navItems, sidebarOpen]);

    useLayoutEffect(() => {
        const labels = Array.from(navRef.current?.querySelectorAll<HTMLElement>('.shell-link span') || []);
        if (!labels.length) return;
        const longest = Math.max(...labels.map((label) => label.scrollWidth));
        const width = Math.min(SIDEBAR_MAX, Math.max(SIDEBAR_MIN, Math.ceil(longest * 1.04) + SIDEBAR_CHROME));
        window.localStorage?.setItem('sidebar-width', String(width));
        setSidebarWidth(width);
    }, [navItems, launcherShell]);

    const accountLabel = t('layout.account_menu_aria', {
        name: user?.username || t('settings.account_overview.title', { defaultValue: 'Account overview' }),
        defaultValue: 'Open account menu for {{name}}'
    });

    const preferences = (
        <>
            <div className="shell-pref">
                <span>{t('settings.language', { defaultValue: 'Language' })}</span>
                <LanguageSwitcher showCodeBadge={false} showTooltip={false} />
            </div>
            <div className="shell-pref">
                <span>{t('settings.theme.title')}</span>
                <SegmentedToggle
                    ariaLabel={t('settings.theme.title')}
                    value={theme}
                    onChange={(value) => setTheme(value as 'light' | 'dark')}
                    fullWidth
                    options={[
                        { value: 'light', label: t('settings.theme.light'), icon: Sun, ariaLabel: t('settings.theme.light_aria', { defaultValue: 'Switch to light theme' }) },
                        { value: 'dark', label: t('settings.theme.dark'), icon: Moon, ariaLabel: t('settings.theme.dark_aria', { defaultValue: 'Switch to dark theme' }) }
                    ]}
                />
            </div>
        </>
    );

    const logoutButton = (
        <button
            type="button"
            onClick={openLogoutConfirm}
            aria-label={t('navigation.logout_aria', { defaultValue: 'Log out of your account' })}
            className="menu-item is-danger"
        >
            <LogOut />
            {t('navigation.logout')}
        </button>
    );

    const accountMenu = (
        <>
            <Link to="/settings#settings-account" onClick={() => setProfileMenuOpen(false)} className="menu-item">
                <User />
                {t('settings.account_overview.title', { defaultValue: 'Account overview' })}
            </Link>
            {launcherShell && isAdmin && (
                <Link to="/admin" onClick={() => setProfileMenuOpen(false)} className="menu-item">
                    <Shield />
                    {t('navigation.admin_panel')}
                </Link>
            )}
            <hr />
            {preferences}
            <hr />
            {logoutButton}
        </>
    );
    const accountMenuTitle = t('layout.account_menu_title', { defaultValue: 'Account menu' });
    const findLabel = t('palette.title', { defaultValue: 'Search' });

    return (
        <div className={`shell ${launcherShell ? 'is-launcher' : ''} ${sidebarOpen ? '' : 'is-compact'}`} style={{ '--side': `${sidebarWidth}px` } as React.CSSProperties}>
            {shouldMountIntroTour && (
                <Suspense fallback={null}>
                    <IntroTour />
                </Suspense>
            )}

            {!launcherShell && (
                <aside className="shell-side glass" ref={glass}>
                    <div className="shell-brand">
                        <PageLink to="/" aria-label={BRAND_NAME}>
                            <BrandLogo variant="full" size="sm" className="shell-logo-full" />
                            <BrandLogo variant="symbol" size="sm" className="shell-logo-symbol" />
                        </PageLink>
                        <button
                            type="button"
                            onClick={toggleSidebar}
                            className="shell-fold"
                            aria-label={sidebarOpen
                                ? t('layout.collapse_sidebar', { defaultValue: 'Collapse sidebar' })
                                : t('layout.expand_sidebar', { defaultValue: 'Expand sidebar' })}
                        >
                            <PanelLeft />
                        </button>
                    </div>

                    <nav className="shell-nav" aria-label={t('navigation.menu')} ref={navRef}>
                        {pillTop !== null && <span className="shell-pill" style={{ transform: `translateY(${pillTop}px)` }} />}
                        {navItems.map((entry) => (
                            <React.Fragment key={entry.to}>
                                {entry.divider && <hr />}
                                <ShellLink entry={entry} compact={!sidebarOpen} />
                            </React.Fragment>
                        ))}
                    </nav>

                    <div className="shell-account" ref={profileMenuRef}>
                        {profileMenuOpen && (
                            <div role="dialog" aria-label={accountMenuTitle} className="menu">{accountMenu}</div>
                        )}
                        <button
                            type="button"
                            onClick={() => setProfileMenuOpen((current) => !current)}
                            aria-haspopup="dialog"
                            aria-expanded={profileMenuOpen}
                            aria-label={accountLabel}
                            className="shell-account-button"
                        >
                            <span className="avatar">{userInitial}</span>
                            <span className="shell-account-copy truncate">{user?.username}</span>
                        </button>
                    </div>
                </aside>
            )}

            {launcherShell && profileMenuOpen && (
                <div ref={profileMenuRef} role="dialog" aria-label={accountMenuTitle} className="menu shell-launcher-menu">
                    <div className="drawer-head">
                        <span className="avatar">{userInitial}</span>
                        <strong className="truncate">{user?.username}</strong>
                    </div>
                    {accountMenu}
                </div>
            )}

            <div className="shell-top" role="search">
                <TopSearch label={findLabel} />
                <button type="button" className="shell-scan round glass" ref={glass} onClick={openScanner} aria-label={t('navigation.scan_item_qr', { defaultValue: 'Scan item QR' })}><ScanLine /></button>
                <PageLink to="/items/new" className="shell-add"><Plus />{t('common.add', { defaultValue: 'Add' })}</PageLink>
            </div>

            {mobileMenuOpen && (
                <div className="drawer" onClick={(event) => event.target === event.currentTarget && closeMobileMenu()}>
                    <div
                        id="mobile-navigation-drawer"
                        ref={mobileMenuDialogRef}
                        role="dialog"
                        aria-modal="true"
                        aria-label={t('navigation.menu')}
                        tabIndex={-1}
                        className="drawer-panel"
                    >
                        <SheetGrip onClose={closeMobileMenu} always />
                        <div className="drawer-head">
                            <span className="avatar">{userInitial}</span>
                            <Link to="/settings#settings-account" onClick={closeMobileMenu} className="min-w-0 flex-1 truncate font-semibold">{user?.username}</Link>
                            <button type="button" onClick={closeMobileMenu} aria-label={t('common.close')} className="icon-btn" data-mobile-drawer-close="true"><X /></button>
                        </div>
                        <nav aria-label={t('navigation.menu')}>
                            {navItems.slice(2).map((entry) => (
                                <React.Fragment key={entry.to}>
                                    {entry.to !== '/shopping' && entry.divider && <hr />}
                                    <ShellLink entry={entry} onClick={closeMobileMenu} />
                                </React.Fragment>
                            ))}
                        </nav>
                        <button type="button" className="shell-link" onClick={() => { closeMobileMenu(); openScanner(); }}><ScanLine /><span>{t('navigation.scan_item_qr', { defaultValue: 'Scan item QR' })}</span></button>
                        <hr />
                        {preferences}
                        <hr />
                        {logoutButton}
                    </div>
                </div>
            )}

            <main className="shell-main">
                <div className="shell-content">
                    {/* Sınır sayfalar arasında kalıcı: yeni sayfa inene kadar eskisi ekranda durur. */}
                    <Suspense
                        fallback={(
                            <div role="status" aria-live="polite" className="flex min-h-[42vh] items-center justify-center">
                                <div className="spinner" />
                                <span className="sr-only">{t('common.loading')}</span>
                            </div>
                        )}
                    >
                        <div key={location.pathname}><Outlet /></div>
                    </Suspense>
                </div>
            </main>

            <ConfirmDialog
                isOpen={showLogoutConfirm}
                title={t('navigation.logout_title', { defaultValue: 'Log out?' })}
                description={t('navigation.logout_description', { defaultValue: 'You will be returned to the sign-in screen and need to log in again to manage your household inventory.' })}
                confirmLabel={logoutSubmitting ? t('common.loading') : t('navigation.logout')}
                cancelLabel={t('common.cancel')}
                onClose={() => !logoutSubmitting && setShowLogoutConfirm(false)}
                onConfirm={handleLogout}
                confirming={logoutSubmitting}
                tone="warning"
            />

            <nav aria-label={t('navigation.menu')} className="shell-tabbar">
                <div className="shell-tabs glass" ref={glass}>
                    {navItems.slice(0, 2).map((entry) => {
                        const active = isEntryActive(entry, location.pathname);
                        return (
                            <PageLink key={entry.to} to={entry.to} className={`shell-tab ${active ? 'is-active' : ''}`} aria-current={active ? 'page' : undefined}>
                                <entry.icon />
                                <span>{entry.label}</span>
                            </PageLink>
                        );
                    })}
                    <button type="button" className="shell-tab" onClick={() => setPaletteOpen(true)}><Search /><span>{findLabel}</span></button>
                    <button
                        ref={mobileMenuButtonRef}
                        type="button"
                        className="shell-tab"
                        onClick={() => setMobileMenuOpen(true)}
                        aria-controls="mobile-navigation-drawer"
                        aria-expanded={mobileMenuOpen}
                        aria-haspopup="dialog"
                    >
                        <Menu />
                        <span>{t('navigation.menu')}</span>
                    </button>
                </div>
                <PageLink to="/items/new" aria-label={t('navigation.new_item')} className="shell-tab-add glass" ref={glass}><Plus /></PageLink>
            </nav>

            <UndoDeleteToast />

            {paletteOpen && <CommandPalette onClose={closePalette} onScan={openScanner} links={navItems} />}

            {showQRScanner && (
                <Suspense fallback={<div className="dialog-scrim"><div className="spinner" /></div>}>
                    <QRScanner isOpen={showQRScanner} onClose={() => setShowQRScanner(false)} />
                </Suspense>
            )}
        </div>
    );
}
