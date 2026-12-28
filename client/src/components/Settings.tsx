import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { APP_VERSION } from '../constants/branding';
import { useTheme } from '../context/ThemeContext';
import { useToastQueue } from '../hooks/useToastQueue';
import { glass } from '../lib/glass';
import { transitionPage } from '../lib/pageTransition';
import { FloatingToastStack } from './FloatingToast';
import SettingsAboutSection from './SettingsAboutSection';
import AccountSection from './settings/AccountSection';
import AppearanceSection from './settings/AppearanceSection';
import BorrowSection from './settings/BorrowSection';
import DataSection from './settings/DataSection';
import HousesSection, { type OwnPendingRequest } from './settings/HousesSection';
import SecuritySection from './settings/SecuritySection';
import type { House, Notify, SettingsUser } from './settings/parts';
import { SETTINGS_SECTIONS, resolveSettingsSection, type SettingsSectionId } from './settings/sections';

const PHONE = '(max-width: 860px)';

export default function Settings() {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const location = useLocation();
    const { theme } = useTheme();
    const { toasts, showToast, closeToast } = useToastQueue();
    const [user, setUser] = useState<SettingsUser | null>(null);
    const [passwordRecoveryMode, setPasswordRecoveryMode] = useState('email');
    const [totpEnabled, setTotpEnabled] = useState(false);
    const [houses, setHouses] = useState<House[] | null>(null);
    const [ownRequests, setOwnRequests] = useState<OwnPendingRequest[]>([]);
    const [activeHouseId, setActiveHouseId] = useState<number | null | undefined>(null);

    // Telefonda adres bölüm söylemiyorsa liste, geniş ekranda ilk bölüm açılır.
    const requested = resolveSettingsSection(location.search, location.hash);
    const section: SettingsSectionId = requested || 'account';
    const activeHouse = houses?.find((house) => house.id === activeHouseId) || null;

    useEffect(() => {
        if (location.hash && requested) navigate(`/settings?tab=${requested}`, { replace: true });
    }, [location.hash, requested, navigate]);

    const shown = useRef<SettingsSectionId | null | undefined>(undefined);
    useLayoutEffect(() => {
        if (shown.current !== undefined && shown.current !== requested) window.scrollTo(0, 0);
        else if (location.hash) window.scrollTo(0, 0);
        shown.current = requested;
    }, [requested, location.hash]);

    const fetchUser = useCallback(async () => {
        try {
            const { data } = await axios.get('/api/auth/me');
            setUser(data.user);
            setActiveHouseId(data.user.active_house_id);
            setPasswordRecoveryMode(data.password_recovery_mode || 'email');
            setTotpEnabled(Boolean(data.totp_enabled));
        } catch (error) {
            console.error('Error fetching user:', error);
        }
    }, []);

    const fetchHouses = useCallback(async () => {
        try {
            const { data } = await axios.get('/api/houses');
            setHouses(data.houses || []);
            setOwnRequests(data.pendingRequests || []);
        } catch (error) {
            console.error('Error fetching houses:', error);
            setHouses((current) => current || []);
        }
    }, []);

    useEffect(() => {
        const load = () => {
            void fetchUser();
            void fetchHouses();
        };
        load();
        window.addEventListener('houseChanged', load);
        return () => window.removeEventListener('houseChanged', load);
    }, [fetchUser, fetchHouses]);

    const notify = useMemo<Notify>(() => ({
        show: showToast,
        success: (description) => showToast({ title: description, tone: 'success' }),
        error: (description) => showToast({ title: t('common.error'), description, tone: 'danger' })
    }), [showToast, t]);

    const labels: Record<SettingsSectionId, string> = {
        account: t('settings.control_sections.account'),
        houses: t('settings.control_sections.houses'),
        security: t('settings.control_sections.security'),
        borrow: t('settings.control_sections.borrow', { defaultValue: 'Borrow requests' }),
        appearance: t('settings.preferences_section.title'),
        data: t('settings.control_sections.data'),
        about: t('settings.control_sections.about')
    };
    const values: Partial<Record<SettingsSectionId, string>> = {
        account: user?.username,
        houses: activeHouse?.name,
        appearance: t(theme === 'dark' ? 'settings.theme.dark' : 'settings.theme.light'),
        about: APP_VERSION
    };

    const openSection = (event: MouseEvent<HTMLAnchorElement>, id: SettingsSectionId) => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        if (!window.matchMedia(PHONE).matches) return;
        event.preventDefault();
        transitionPage(() => navigate(`/settings?tab=${id}`, { state: { fromList: true } }));
    };
    const backToList = () => transitionPage(() => {
        if (location.state?.fromList) navigate(-1);
        else navigate('/settings', { replace: true });
    });

    return (
        <div className="set-page" data-open={Boolean(requested)}>
            <button type="button" className="back-button round glass set-back" ref={glass} onClick={backToList} aria-label={t('common.back')}><ChevronLeft className="rtl:-scale-x-100" /></button>
            <h1 className="page-title-lg clear-top truncate">{t('settings.title')}</h1>

            <div className="set">
                <nav className="set-nav" aria-label={t('settings.title')}>
                    <span className="set-pill" style={{ transform: `translateY(${SETTINGS_SECTIONS.indexOf(section) * 100}%)` }} aria-hidden="true" />
                    {SETTINGS_SECTIONS.map((id) => (
                        <Link key={id} to={`/settings?tab=${id}`} aria-current={section === id ? 'page' : undefined} onClick={(event) => openSection(event, id)}>
                            <span>{labels[id]}</span>
                            {values[id] && <small>{values[id]}</small>}
                            <ChevronRight className="rtl:-scale-x-100" aria-hidden="true" />
                        </Link>
                    ))}
                </nav>

                <section className="set-body" aria-labelledby="settings-section-title">
                    <h2 id="settings-section-title">{labels[section]}</h2>
                    {section === 'account' && <AccountSection user={user} onRenamed={(username) => setUser((current) => current && { ...current, username })} notify={notify} />}
                    {section === 'houses' && (
                        <HousesSection
                            user={user}
                            houses={houses}
                            ownRequests={ownRequests}
                            activeHouseId={activeHouseId}
                            onActiveHouse={setActiveHouseId}
                            reloadHouses={fetchHouses}
                            notify={notify}
                        />
                    )}
                    {section === 'security' && <SecuritySection totpEnabled={totpEnabled} passwordRecoveryMode={passwordRecoveryMode} reloadUser={fetchUser} notify={notify} />}
                    {section === 'borrow' && <BorrowSection notify={notify} />}
                    {section === 'appearance' && <AppearanceSection />}
                    {section === 'data' && <DataSection canManageBackups={activeHouse?.is_owner === 1} ready={Boolean(houses && user)} notify={notify} />}
                    {section === 'about' && <SettingsAboutSection />}
                </section>
            </div>

            <FloatingToastStack toasts={toasts} onClose={closeToast} />
        </div>
    );
}
