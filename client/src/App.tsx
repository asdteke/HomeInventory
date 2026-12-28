import { Suspense, lazy, useEffect, useState, type ComponentType } from 'react';
import OfflineScreen from './components/OfflineScreen';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation, useParams } from 'react-router';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';

import { useTranslation } from 'react-i18next';

import BrowserBranding from './components/BrowserBranding';
import AppErrorBoundary from './components/AppErrorBoundary';
import { BRAND_NAME } from './constants/branding';

// Giriş yapılınca sayfaların kodu boşta indirilir; tıklama indirmeyi beklemez.
const pageLoaders: (() => Promise<unknown>)[] = [];
function page<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
    pageLoaders.push(load);
    return lazy(load);
}
async function preloadPages() {
    for (const load of pageLoaders) await load().catch(() => undefined);
}

const CookieBanner = lazy(() => import('./components/CookieBanner'));
const Dashboard = page(() => import('./components/Dashboard'));
const Layout = lazy(() => import('./components/Layout'));
const LandingPage = lazy(() => import('./components/LandingPage'));
const Login = lazy(() => import('./components/Login'));
const Register = lazy(() => import('./components/Register'));
const ForgotPassword = lazy(() => import('./components/ForgotPassword'));
const ResetPassword = lazy(() => import('./components/ResetPassword'));
const ItemList = page(() => import('./components/ItemList'));
const GoogleHouseSelect = lazy(() => import('./components/GoogleHouseSelect'));
const HouseAccessPending = lazy(() => import('./components/HouseAccessPending'));
const PrivacyPolicy = lazy(() => import('./components/PrivacyPolicy'));
const TermsOfService = lazy(() => import('./components/TermsOfService'));
const ItemForm = page(() => import('./components/ItemForm'));
const ItemPage = page(() => import('./components/ItemPage'));
const QuickAddPage = page(() => import('./components/QuickAddPage'));
const DeletedItemsPage = page(() => import('./components/DeletedItemsPage'));
const ValueReportPage = page(() => import('./components/ValueReportPage'));
const CategoryManager = page(() => import('./components/CategoryManager'));
const RoomManager = page(() => import('./components/RoomManager'));
const BoxManager = page(() => import('./components/BoxManager'));
const OrganizationHub = page(() => import('./components/OrganizationHub'));
const BoxLabelsPage = page(() => import('./components/BoxLabelsPage'));
const Settings = page(() => import('./components/Settings'));
const AdminPanel = page(() => import('./components/AdminPanel'));
const RecoveryKeySetup = lazy(() => import('./components/RecoveryKeySetup'));
const PersonalVaultRoute = page(() => import('./components/PersonalVaultRoute'));
const BorrowRequestsPage = page(() => import('./components/BorrowRequestsPage'));
const LegalConsent = lazy(() => import('./components/LegalConsent'));
const MaintenancePage = page(() => import('./components/MaintenancePage'));
const ShoppingListPage = page(() => import('./components/ShoppingListPage'));
const QRLabelsPage = page(() => import('./components/QRLabelsPage'));
const ActivityPage = page(() => import('./components/ActivityPage'));
const StorageLabelsPage = page(() => import('./components/StorageLabelsPage'));
const NotificationsPage = page(() => import('./components/NotificationsPage'));
const ServiceCenterPage = page(() => import('./components/ServiceCenterPage'));
const AlertDetailPage = page(() => import('./components/AlertDetailPage'));


const FullscreenSpinner = () => {
    const { t } = useTranslation();
    return (
        <div role="status" aria-label={t('app.loading', { defaultValue: `Loading ${BRAND_NAME}`, brandName: BRAND_NAME })} className="grid min-h-dvh place-items-center">
            <span className="spinner" />
        </div>
    );
};

const DeferredCookieBanner = () => {
    const location = useLocation();
    const [shouldLoad, setShouldLoad] = useState(false);

    useEffect(() => {
        if (location.pathname === '/legal-consent') {
            setShouldLoad(false);
            return;
        }

        try {
            const dismissed = window.localStorage.getItem('cookie_notice_dismissed');
            const legacyConsent = window.localStorage.getItem('cookie_consent');
            setShouldLoad(!dismissed && !legacyConsent);
        } catch {
            setShouldLoad(false);
        }
    }, [location.pathname]);

    if (!shouldLoad) {
        return null;
    }

    return (
        <Suspense fallback={null}>
            <CookieBanner />
        </Suspense>
    );
};

const HouseAccessRoute = () => {
    const { user, loading, membershipState, mustSetupRecoveryKey, mustAcceptLegal } = useAuth();
    if (loading) return <FullscreenSpinner />;
    if (!user) return <Navigate to="/" replace />;
    if (mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    if (mustSetupRecoveryKey) return <Navigate to="/recovery-key-setup" replace />;
    if (membershipState === 'active') return <Navigate to="/" replace />;
    return <HouseAccessPending />;
};

const AdminRoute = ({ children }: { children: React.ReactNode }) => {
    const { user, loading, isAdmin, mustSetupRecoveryKey, mustAcceptLegal } = useAuth();
    if (loading) return <FullscreenSpinner />;
    if (!user) return <Navigate to="/" replace />;
    if (mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    if (mustSetupRecoveryKey) return <Navigate to="/recovery-key-setup" replace />;
    if (!isAdmin) return <Navigate to="/" replace />;
    return <>{children}</>;
};

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
    const { user, loading, mustSetupRecoveryKey, mustAcceptLegal } = useAuth();
    if (loading) return <FullscreenSpinner />;
    if (user && mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    if (user && mustSetupRecoveryKey) return <Navigate to="/recovery-key-setup" replace />;
    if (user) return <Navigate to="/" replace />;
    return <>{children}</>;
};

const LandingRoute = () => {
    const { user, loading, mustSetupRecoveryKey, mustAcceptLegal } = useAuth();
    if (loading) return <FullscreenSpinner />;
    if (user && mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    if (user && mustSetupRecoveryKey) return <Navigate to="/recovery-key-setup" replace />;
    if (user) return <Navigate to="/" replace />;
    return <LandingPage />;
};

const HomeIndexRoute = () => {
    const { user, loading, membershipState, mustSetupRecoveryKey, mustAcceptLegal } = useAuth();

    if (loading) return <FullscreenSpinner />;
    if (!user) {
        return <LandingPage />;
    }
    if (mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    if (mustSetupRecoveryKey) return <Navigate to="/recovery-key-setup" replace />;
    if (membershipState !== 'active') return <Navigate to="/house-access" replace />;

    return <Dashboard />;
};

const RootRoute = () => {
    const { user, loading, membershipState, mustSetupRecoveryKey, mustAcceptLegal } = useAuth();
    const location = useLocation();

    if (loading) return <FullscreenSpinner />;

    if (!user) {
        if (location.pathname === '/') {
            return <Outlet />;
        }
        return <Navigate to="/landing" replace />;
    }

    if (mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    if (mustSetupRecoveryKey) return <Navigate to="/recovery-key-setup" replace />;
    if (membershipState !== 'active') return <Navigate to="/house-access" replace />;

    return <Layout />;
};

const RecoveryKeySetupRoute = () => {
    const { user, loading, mustSetupRecoveryKey, passwordRecoveryMode, membershipState, mustAcceptLegal } = useAuth();
    if (loading) return <FullscreenSpinner />;
    if (!user) return <Navigate to="/login" replace />;
    if (mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    if (passwordRecoveryMode !== 'recovery_key' || !mustSetupRecoveryKey) {
        return <Navigate to={membershipState === 'active' ? '/' : '/house-access'} replace />;
    }
    return <RecoveryKeySetup />;
};

const GoogleHouseSelectRoute = () => {
    const { user, loading, mustAcceptLegal } = useAuth();
    if (loading) return <FullscreenSpinner />;
    if (!user) return <Navigate to="/login" replace />;
    if (mustAcceptLegal) return <Navigate to="/legal-consent" replace />;
    return <GoogleHouseSelect />;
};

const LegalConsentRoute = () => {
    const { user, loading, mustAcceptLegal, mustSetupRecoveryKey, membershipState } = useAuth();
    if (loading) return <FullscreenSpinner />;
    if (!user) return <Navigate to="/login" replace />;
    if (!mustAcceptLegal) {
        if (mustSetupRecoveryKey) return <Navigate to="/recovery-key-setup" replace />;
        if (membershipState === 'active') return <Navigate to="/" replace />;
        if (membershipState === 'pending_approval') return <Navigate to="/house-access" replace />;
        return <Navigate to="/google-house-select" replace />;
    }
    return <LegalConsent />;
};

const LegacyBoxRoute = () => {
    const { id } = useParams();
    return <Navigate to={id ? `/organize/boxes/${id}` : '/organize/boxes'} replace />;
};

function ItemLabelRoute() {
    const { id } = useParams();
    return <Navigate to={`/items/${id}`} replace />;
}

function AppRoutes() {
    const { user, unreachable } = useAuth();
    const signedIn = Boolean(user);
    useEffect(() => {
        if (!signedIn) return undefined;
        const timer = window.setTimeout(() => { void preloadPages(); }, 300);
        return () => window.clearTimeout(timer);
    }, [signedIn]);
    if (unreachable) return <OfflineScreen />;
    return (
        <Suspense fallback={<FullscreenSpinner />}>
            <Routes>
                <Route path="/landing" element={<LandingRoute />} />
                <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
                <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
                <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
                <Route path="/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />
                <Route path="/google-house-select" element={<GoogleHouseSelectRoute />} />
                <Route path="/recovery-key-setup" element={<RecoveryKeySetupRoute />} />
                <Route path="/house-access" element={<HouseAccessRoute />} />
                <Route path="/legal-consent" element={<LegalConsentRoute />} />
                <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                <Route path="/terms-of-service" element={<TermsOfService />} />
                <Route path="/" element={<RootRoute />}>
                    <Route index element={<HomeIndexRoute />} />
                    <Route path="items" element={<ItemList />} />
                    <Route path="maintenance" element={<MaintenancePage />} />
                    <Route path="shopping" element={<ShoppingListPage />} />
                    <Route path="qr-labels" element={<QRLabelsPage />} />
                    <Route path="storage-labels" element={<StorageLabelsPage />} />
                    <Route path="box-labels" element={<BoxLabelsPage />} />
                    <Route path="notifications" element={<NotificationsPage />} />
                    <Route path="service" element={<ServiceCenterPage />} />
                    <Route path="activity" element={<ActivityPage />} />
                    <Route path="alerts/:type" element={<AlertDetailPage />} />
                    <Route path="borrow-requests" element={<BorrowRequestsPage />} />
                    <Route path="vault" element={<PersonalVaultRoute />} />
                    <Route path="items/new" element={<ItemForm />} />
                    <Route path="items/quick" element={<QuickAddPage />} />
                    <Route path="items/deleted" element={<DeletedItemsPage />} />
                    <Route path="report" element={<ValueReportPage />} />
                    <Route path="items/:id" element={<ItemPage />} />
                    <Route path="items/:id/form" element={<ItemForm />} />
                    {/* Basılmış QR etiketleri bu adresi taşır. */}
                    <Route path="items/:id/edit" element={<ItemLabelRoute />} />
                    <Route path="organize" element={<OrganizationHub />}>
                        <Route index element={<Navigate to="boxes" replace />} />
                        <Route path="boxes" element={<BoxManager />} />
                        <Route path="boxes/:id" element={<BoxManager />} />
                        <Route path="rooms" element={<RoomManager />} />
                        <Route path="categories" element={<CategoryManager />} />
                    </Route>
                    <Route path="categories" element={<Navigate to="/organize/categories" replace />} />
                    <Route path="rooms" element={<Navigate to="/organize/rooms" replace />} />
                    <Route path="boxes" element={<LegacyBoxRoute />} />
                    <Route path="boxes/:id" element={<LegacyBoxRoute />} />
                    <Route path="settings" element={<Settings />} />
                    <Route path="admin" element={<AdminRoute><AdminPanel /></AdminRoute>} />
                    <Route path="admin/mail-gonder" element={<Navigate to="/admin" replace />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
        </Suspense>
    );
}

function App() {
    return (
        <ThemeProvider>
            <AuthProvider>
                <Router>
                    <BrowserBranding />
                    <DeferredCookieBanner />
                    <AppErrorBoundary>
                        <AppRoutes />
                    </AppErrorBoundary>
                </Router>
            </AuthProvider>
        </ThemeProvider>
    );
}

export default App;
