import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { glass } from '../lib/glass';
import AdminBackupsSection from './AdminBackupsSection';
import AdminMailPanel, { EMPTY_MAIL_DRAFT } from './AdminMailPanel';
import AdminUpdateNotice from './AdminUpdateNotice';
import AdminLogs from './admin/AdminLogs';
import AdminOverview from './admin/AdminOverview';
import AdminUsers, { type UserActionType } from './admin/AdminUsers';
import {
    normalizeAdminLogs,
    normalizeAdminStats,
    normalizeAdminUsers,
    normalizeEmailStatus,
    type AdminLogs as AdminLogsData,
    type AdminStats,
    type AdminUser,
    type EmailStatus,
    type UserFilterType
} from './admin/adminData';
import FloatingToast from './FloatingToast';
import { ConfirmDialog } from './ModalDialog';
import { EmptyState, LoadingState } from './ProductUI';
import { ADMIN_TABS, resolveAdminTab, type AdminTabId } from './settings/sections';

interface ToastState {
    title: string;
    description?: string;
    tone?: 'success' | 'danger' | 'info' | 'warning';
}

const LOAD_FAILED_TITLES: Partial<Record<AdminTabId, string>> = {
    dashboard: 'admin.load_failed_title',
    users: 'admin.users.load_failed_title',
    logs: 'admin.logs.load_failed_title',
    email: 'admin.email.load_failed_title'
};

export default function AdminPanel() {
    const { isAdmin } = useAuth();
    return isAdmin ? <AdminContent /> : <Navigate to="/" replace />;
}

function AdminContent() {
    const { t: tRaw } = useTranslation();
    const t = tRaw as any;
    const navigate = useNavigate();
    const location = useLocation();
    const requested = resolveAdminTab(location.search, location.hash);
    const activeTab: AdminTabId = requested || 'dashboard';

    const [stats, setStats] = useState<AdminStats | null>(null);
    const [users, setUsers] = useState<AdminUser[] | null>(null);
    const [logs, setLogs] = useState<AdminLogsData | null>(null);
    const [emailStatus, setEmailStatus] = useState<EmailStatus | null>(null);
    const [failures, setFailures] = useState<Partial<Record<AdminTabId, string>>>({});
    const [refreshing, setRefreshing] = useState(false);
    const [pending, setPending] = useState<{ type: UserActionType; user: AdminUser } | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [toast, setToast] = useState<ToastState | null>(null);
    const [userSearch, setUserSearch] = useState('');
    const [userFilter, setUserFilter] = useState<UserFilterType>('all');
    const [mailDraft, setMailDraft] = useState(EMPTY_MAIL_DRAFT);
    const [backupsKey, setBackupsKey] = useState(0);

    useEffect(() => {
        if (location.hash && requested) navigate(`/admin?tab=${requested}`, { replace: true });
    }, [location.hash, requested, navigate]);

    const errorText = useCallback((error: any) => error.response?.data?.error || t('common.error'), [t]);

    /** Sekmenin verisini çeker; hata o sekmenin yanında durur ve başarıda silinir. */
    const load = useCallback(async (tab: AdminTabId) => {
        try {
            if (tab === 'dashboard') setStats(normalizeAdminStats((await axios.get('/api/admin/stats')).data.stats));
            if (tab === 'users') setUsers(normalizeAdminUsers((await axios.get('/api/admin/users')).data.users));
            if (tab === 'logs') setLogs(normalizeAdminLogs((await axios.get('/api/admin/logs')).data));
            if (tab === 'email') setEmailStatus(normalizeEmailStatus((await axios.get('/api/admin/email/status')).data));
            setFailures((current) => ({ ...current, [tab]: undefined }));
        } catch (error: any) {
            setFailures((current) => ({ ...current, [tab]: errorText(error) }));
            throw error;
        }
    }, [errorText]);

    const tabsRef = useRef<HTMLElement>(null);
    useEffect(() => {
        const tabs = tabsRef.current;
        const current = tabs?.querySelector<HTMLElement>('[aria-current]');
        if (tabs && current) tabs.scrollBy({ left: current.getBoundingClientRect().left + current.offsetWidth / 2 - tabs.getBoundingClientRect().left - tabs.clientWidth / 2 });
    }, [activeTab]);

    useEffect(() => {
        load(activeTab).catch(() => undefined);
    }, [activeTab, load]);

    const refresh = async () => {
        setRefreshing(true);
        try {
            await load(activeTab);
            if (activeTab === 'backups') setBackupsKey((current) => current + 1);
            setToast({ title: t('admin.refresh_complete_title'), tone: 'info' });
        } catch (error: any) {
            setToast({ title: t('common.error'), description: errorText(error), tone: 'danger' });
        } finally {
            setRefreshing(false);
        }
    };

    const confirmUserAction = async () => {
        if (!pending) return;
        const { type, user } = pending;
        const outcome = type === 'ban' ? (user.is_banned ? 'unban' : 'ban') : type === 'passkeys' ? 'reset_passkeys' : 'delete';
        setSubmitting(true);
        try {
            if (type === 'ban') await axios.post(`/api/admin/users/${user.id}/ban`, { ban: !user.is_banned });
            if (type === 'passkeys') await axios.post(`/api/admin/users/${user.id}/reset-passkeys`);
            if (type === 'delete') await axios.delete(`/api/admin/users/${user.id}`);
            setToast({
                title: t(`admin.users.${outcome}_success_title`),
                description: t(`admin.users.${outcome}_success_body`, { username: user.username })
            });
            setPending(null);
            await Promise.all([load('dashboard'), load('users')]);
        } catch (error: any) {
            setToast({ title: t('common.error'), description: errorText(error), tone: 'danger' });
        } finally {
            setSubmitting(false);
        }
    };

    const tabLabels: Record<AdminTabId, string> = {
        dashboard: t('admin.overview.tab', { defaultValue: 'Overview' }),
        users: t('admin.tabs.users'),
        logs: t('admin.tabs.logs'),
        email: t('admin.logs.type.email'),
        backups: t('autoBackup.tab')
    };
    const hasData = { dashboard: stats, users, logs, email: emailStatus, backups: true }[activeTab];
    const pendingKey = pending?.type === 'delete' ? 'delete' : pending?.type === 'passkeys' ? 'reset_passkeys' : pending?.user.is_banned ? 'unban' : 'ban';

    return (
        <div className="adm">
            <h1 className="page-title-lg clear-top truncate">{t('admin.title')}</h1>
            <div className="filter-bar clear-top">
                <div className="chips glass" ref={glass}>
                    <nav ref={tabsRef} aria-label={t('admin.title')}>
                        {ADMIN_TABS.map((id) => <Link key={id} to={`/admin?tab=${id}`} aria-current={activeTab === id ? 'page' : undefined}>{tabLabels[id]}</Link>)}
                    </nav>
                </div>
                <button type="button" className="round glass" ref={glass} onClick={refresh} disabled={refreshing} aria-label={t('admin.refresh')} title={t('admin.refresh')}>
                    <RefreshCw className={refreshing ? 'animate-spin' : ''} />
                </button>
            </div>

            <AdminUpdateNotice />

            <div className="adm-body">
                {!hasData && !failures[activeTab] && <LoadingState title={t('common.loading')} />}
                {!hasData && failures[activeTab] && (
                    <EmptyState
                        title={t(LOAD_FAILED_TITLES[activeTab] || 'common.error')}
                        description={failures[activeTab]}
                        actions={<button type="button" onClick={refresh} disabled={refreshing} className="btn-primary">{t('common.retry')}</button>}
                    />
                )}
                {activeTab === 'dashboard' && stats && <AdminOverview stats={stats} />}
                {activeTab === 'users' && users && (
                    <AdminUsers
                        users={users}
                        search={userSearch}
                        onSearch={setUserSearch}
                        userFilter={userFilter}
                        onFilter={setUserFilter}
                        onAction={(type, user) => setPending({ type, user })}
                    />
                )}
                {activeTab === 'logs' && logs && <AdminLogs logs={logs} />}
                {activeTab === 'email' && emailStatus && <AdminMailPanel status={emailStatus} draft={mailDraft} onDraft={setMailDraft} onToast={setToast} />}
                {activeTab === 'backups' && <AdminBackupsSection key={backupsKey} onToast={setToast} />}
            </div>

            <ConfirmDialog
                isOpen={Boolean(pending)}
                title={t(`admin.users.${pendingKey}_title`)}
                description={t(`admin.users.${pendingKey}_description`, { username: pending?.user.username })}
                confirmLabel={submitting
                    ? t(pending?.type === 'delete' ? 'common.deleting' : 'common.loading')
                    : t({ delete: 'admin.users.delete', reset_passkeys: 'admin.users.reset_passkeys_confirm', unban: 'admin.users.unban', ban: 'admin.users.ban' }[pendingKey])}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName={pending?.type === 'delete' ? 'btn-danger' : 'btn-primary'}
                tone={pending?.type === 'delete' ? 'danger' : 'warning'}
                confirming={submitting}
                onClose={() => !submitting && setPending(null)}
                onConfirm={confirmUserAction}
            >
                <p className="font-semibold">{pending?.user.username}</p>
                <p className="mt-1 text-(--hi-text-soft)">{t(`admin.users.${pendingKey}_warning`)}</p>
            </ConfirmDialog>

            <FloatingToast open={Boolean(toast)} title={toast?.title} description={toast?.description} tone={toast?.tone} onClose={() => setToast(null)} />
        </div>
    );
}
