import { useEffect, useRef, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { ArchiveRestore, Download, Trash2 } from 'lucide-react';
import IconActionButton from './IconActionButton';
import { ConfirmDialog } from './ModalDialog';
import { EmptyState, LoadingState, NoticeBanner } from './ProductUI';
import { CheckLine, Field, Row } from './settings/parts';
import Tooltip from './Tooltip';
import { formatDateForLanguage, formatNumberForLanguage } from '../utils/appFormatting';

// Admin view for instance-level database snapshots. Restores are staged on
// the server and applied on the next restart, so this screen never swaps the
// live database itself.

type BackupKind = 'auto' | 'manual' | 'upload' | 'prerestore';
type BackupSchedule = 'off' | 'daily' | 'weekly';

interface BackupEntry {
    name: string;
    kind: BackupKind;
    createdAt: string;
    size: number;
}

interface BackupOverview {
    settings: { schedule: BackupSchedule; keepLast: number; source: string };
    schedules: BackupSchedule[];
    maxKeep: number;
    directory: string;
    status: {
        lastRunAt?: string;
        lastResult?: 'success' | 'failed';
        lastSuccessAt?: string;
        lastError?: string | null;
    };
    running: boolean;
    nextRunAt: string | null;
    backups: BackupEntry[];
    pendingRestore: { source: string; stagedAt: string } | null;
    lastRestore: { status: 'applied' | 'failed'; source: string; safetySnapshot?: string | null; error?: string; finishedAt?: string } | null;
    uploadLimitBytes: number;
}

interface ToastInput {
    title: string;
    description?: string;
    tone?: 'info' | 'success' | 'warning' | 'danger';
}

interface AdminBackupsSectionProps {
    onToast: (toast: ToastInput) => void;
}

const SCHEDULE_OPTIONS: BackupSchedule[] = ['off', 'daily', 'weekly'];

function formatBytes(bytes: number, locale: string): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let value = Math.max(0, Number(bytes) || 0);
    let unit = 0;
    while (value >= 1024 && unit < units.length - 1) {
        value /= 1024;
        unit += 1;
    }
    return `${formatNumberForLanguage(value, locale, { maximumFractionDigits: unit === 0 ? 0 : 1 })} ${units[unit]}`;
}

function formatBackupDate(value: string | null | undefined, locale: string): string {
    if (!value) {
        return '—';
    }
    return formatDateForLanguage(new Date(value), locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }, { fallback: 'datetime' });
}

export default function AdminBackupsSection({ onToast }: AdminBackupsSectionProps) {
    const { t: tRaw, i18n } = useTranslation();
    const t = tRaw as any;
    const locale = i18n.language || 'en';
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [overview, setOverview] = useState<BackupOverview | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState<string | null>(null);
    const [busyAction, setBusyAction] = useState<string | null>(null);
    const [scheduleDraft, setScheduleDraft] = useState<BackupSchedule>('daily');
    const [keepDraft, setKeepDraft] = useState('7');
    const [pendingDelete, setPendingDelete] = useState<BackupEntry | null>(null);
    const [pendingRestore, setPendingRestore] = useState<BackupEntry | null>(null);
    const [restoreAcknowledged, setRestoreAcknowledged] = useState(false);

    const applyOverview = (next: BackupOverview) => {
        setOverview(next);
        setScheduleDraft(next.settings.schedule);
        setKeepDraft(String(next.settings.keepLast));
    };

    const describeError = (error: any): string => {
        const code = error?.response?.data?.code;
        if (code === 'NOT_SQLITE' || code === 'CORRUPT' || code === 'NOT_HOMEINVENTORY') {
            return t('autoBackup.error_invalid_file');
        }
        if (code === 'KEY_MISMATCH') {
            return t('autoBackup.error_key_mismatch');
        }
        if (code === 'BACKUP_TOO_LARGE' || error?.response?.status === 413) {
            return t('autoBackup.error_too_large', { size: formatBytes(overview?.uploadLimitBytes || 0, locale) });
        }
        if (code === 'BACKUP_BUSY') {
            return t('autoBackup.error_busy');
        }
        return error?.response?.data?.error || t('common.error', { defaultValue: 'Something went wrong' });
    };

    const loadOverview = async () => {
        setLoading(true);
        try {
            const response = await axios.get('/api/admin/backups');
            applyOverview(response.data);
            setLoadError(null);
        } catch (error: any) {
            setLoadError(describeError(error));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadOverview();
    }, []);

    const runAction = async (action: string, task: () => Promise<void>) => {
        setBusyAction(action);
        try {
            await task();
        } catch (error: any) {
            onToast({
                title: t('common.error', { defaultValue: 'Something went wrong' }),
                description: describeError(error),
                tone: 'danger'
            });
        } finally {
            setBusyAction(null);
        }
    };

    const handleSaveSettings = () => runAction('settings', async () => {
        const response = await axios.put('/api/admin/backups/settings', {
            schedule: scheduleDraft,
            keepLast: Number.parseInt(keepDraft, 10)
        });
        applyOverview(response.data);
        onToast({ title: t('autoBackup.saved'), tone: 'success' });
    });

    const handleBackupNow = () => runAction('create', async () => {
        const response = await axios.post('/api/admin/backups');
        applyOverview(response.data.overview);
        onToast({ title: t('autoBackup.created'), description: response.data.backup?.name, tone: 'success' });
    });

    const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) {
            return;
        }
        if (overview && file.size > overview.uploadLimitBytes) {
            onToast({
                title: t('common.error', { defaultValue: 'Something went wrong' }),
                description: t('autoBackup.error_too_large', { size: formatBytes(overview.uploadLimitBytes, locale) }),
                tone: 'danger'
            });
            return;
        }

        runAction('upload', async () => {
            const response = await axios.post('/api/admin/backups/upload', file, {
                headers: { 'Content-Type': 'application/octet-stream' }
            });
            applyOverview(response.data.overview);
            onToast({ title: t('autoBackup.uploaded'), description: response.data.backup?.name, tone: 'success' });
        });
    };

    const handleConfirmDelete = () => {
        if (!pendingDelete) {
            return;
        }
        const target = pendingDelete;
        runAction('delete', async () => {
            const response = await axios.delete(`/api/admin/backups/${encodeURIComponent(target.name)}`);
            applyOverview(response.data.overview);
            setPendingDelete(null);
            onToast({ title: t('autoBackup.deleted'), description: target.name });
        });
    };

    const handleConfirmRestore = () => {
        if (!pendingRestore || !restoreAcknowledged) {
            return;
        }
        const target = pendingRestore;
        runAction('restore', async () => {
            const response = await axios.post(`/api/admin/backups/${encodeURIComponent(target.name)}/restore`, {
                confirm: target.name
            });
            applyOverview(response.data.overview);
            setPendingRestore(null);
            setRestoreAcknowledged(false);
            onToast({ title: t('autoBackup.pending_title'), description: target.name, tone: 'warning' });
        });
    };

    const handleCancelPending = () => runAction('cancel', async () => {
        const response = await axios.delete('/api/admin/backups/restore/pending');
        applyOverview(response.data.overview);
        onToast({ title: t('autoBackup.pending_cancelled') });
    });

    if (!overview) {
        return loading ? <LoadingState title={t('common.loading')} /> : (
            <EmptyState
                title={t('common.error')}
                description={loadError || ''}
                actions={<button type="button" onClick={loadOverview} className="btn-primary">{t('common.retry')}</button>}
            />
        );
    }

    const { status, lastRestore } = overview;
    const busy = busyAction !== null;
    const settingsChanged = scheduleDraft !== overview.settings.schedule || keepDraft !== String(overview.settings.keepLast);
    const keepValue = Number.parseInt(keepDraft, 10);
    const keepValid = Number.isInteger(keepValue) && keepValue >= 1 && keepValue <= overview.maxKeep;

    return (
        <div className="adm-backups">
            {overview.pendingRestore ? (
                <NoticeBanner
                    tone="warning"
                    className="adm-wide"
                    title={t('autoBackup.pending_title')}
                    description={t('autoBackup.pending_body', { name: overview.pendingRestore.source })}
                    action={<button type="button" onClick={handleCancelPending} disabled={busy} className="btn-secondary btn-sm">{t('autoBackup.pending_cancel')}</button>}
                />
            ) : lastRestore && (
                <NoticeBanner
                    tone={lastRestore.status === 'applied' ? 'success' : 'danger'}
                    className="adm-wide"
                    title={lastRestore.status === 'applied'
                        ? t('autoBackup.last_restore_applied', { name: lastRestore.source, safety: lastRestore.safetySnapshot || '-' })
                        : t('autoBackup.last_restore_failed')}
                    description={lastRestore.status === 'applied' ? formatBackupDate(lastRestore.finishedAt, locale) : lastRestore.error || ''}
                />
            )}

            <section>
                <h2>{t('autoBackup.list_title')}</h2>
                {overview.backups.length === 0 && <p className="set-note">{t('autoBackup.empty_body')}</p>}
                {overview.backups.map((entry) => (
                    <Row
                        key={entry.name}
                        title={<span title={entry.name}>{formatBackupDate(entry.createdAt, locale)}</span>}
                        detail={<>{t(`autoBackup.kind_${entry.kind}`)}, {formatBytes(entry.size, locale)}<span className="adm-file">{entry.name}</span></>}
                    >
                        <Tooltip label={t('autoBackup.download')}>
                            <a href={`/api/admin/backups/${encodeURIComponent(entry.name)}/download`} download={entry.name} className="icon-btn" aria-label={`${t('autoBackup.download')} ${entry.name}`}><Download /></a>
                        </Tooltip>
                        <IconActionButton
                            label={t('autoBackup.restore')}
                            icon={ArchiveRestore}
                            disabled={busy}
                            onClick={() => {
                                setRestoreAcknowledged(false);
                                setPendingRestore(entry);
                            }}
                        />
                        <IconActionButton label={t('autoBackup.delete')} icon={Trash2} tone="danger" disabled={busy} onClick={() => setPendingDelete(entry)} />
                    </Row>
                ))}
                <div className="set-acts">
                    <button type="button" onClick={handleBackupNow} disabled={busy || overview.running} className="btn-primary">
                        {busyAction === 'create' ? t('common.saving') : t('autoBackup.backup_now')}
                    </button>
                    <button type="button" onClick={() => fileInputRef.current?.click()} disabled={busy} className="btn-secondary">
                        {busyAction === 'upload' ? t('settings.data_management.uploading') : t('autoBackup.upload')}
                    </button>
                </div>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept=".db,.sqlite,.sqlite3,application/vnd.sqlite3,application/x-sqlite3"
                    onChange={handleUpload}
                    className="hidden"
                />
                <p className="set-note">{t('autoBackup.uploads_note')} {t('autoBackup.key_warning_body')}</p>
            </section>

            <section>
                <h2>{t('autoBackup.schedule_title')}</h2>
                <div className="adm-schedule">
                    <Field label={t('autoBackup.schedule_label')}>
                        <select value={scheduleDraft} onChange={(event) => setScheduleDraft(event.target.value as BackupSchedule)} className="input-field">
                            {SCHEDULE_OPTIONS.map((option) => <option key={option} value={option}>{t(`autoBackup.schedule_${option}`)}</option>)}
                        </select>
                    </Field>
                    <Field label={t('autoBackup.keep_label')}>
                        <input type="number" min={1} max={overview.maxKeep} value={keepDraft} onChange={(event) => setKeepDraft(event.target.value)} aria-invalid={!keepValid} className="input-field" />
                    </Field>
                    <button type="button" onClick={handleSaveSettings} disabled={!settingsChanged || !keepValid || busy} className="btn-secondary">
                        {busyAction === 'settings' ? t('common.saving') : t('common.save')}
                    </button>
                </div>
                {status.lastResult === 'failed' && <p role="alert" className="set-note is-warn">{t('autoBackup.last_failed', { error: status.lastError || '-' })}</p>}
                <p className="set-note">
                    {status.lastSuccessAt && <>{t('autoBackup.last_success', { date: formatBackupDate(status.lastSuccessAt, locale) })}<br /></>}
                    {overview.nextRunAt && overview.settings.schedule !== 'off' && t('autoBackup.next_run', { date: formatBackupDate(overview.nextRunAt, locale) })}
                </p>
                <p className="set-note"><code>{overview.directory}</code></p>
            </section>

            <ConfirmDialog
                isOpen={Boolean(pendingDelete)}
                title={t('autoBackup.delete_title')}
                description={t('autoBackup.delete_body', { name: pendingDelete?.name || '' })}
                confirmLabel={t('autoBackup.delete')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                tone="danger"
                confirming={busyAction === 'delete'}
                onClose={() => busyAction !== 'delete' && setPendingDelete(null)}
                onConfirm={handleConfirmDelete}
            />

            <ConfirmDialog
                isOpen={Boolean(pendingRestore)}
                title={t('autoBackup.restore_title')}
                description={t('autoBackup.restore_body', { date: formatBackupDate(pendingRestore?.createdAt, locale) })}
                confirmLabel={t('autoBackup.restore_confirm')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                tone="danger"
                confirming={busyAction === 'restore'}
                confirmDisabled={!restoreAcknowledged}
                onClose={() => {
                    if (busyAction !== 'restore') {
                        setPendingRestore(null);
                        setRestoreAcknowledged(false);
                    }
                }}
                onConfirm={handleConfirmRestore}
            >
                <div className="grid gap-4">
                    <p className="adm-file">{pendingRestore?.name}</p>
                    <p>{t('autoBackup.restore_steps')}</p>
                    <CheckLine checked={restoreAcknowledged} onChange={setRestoreAcknowledged} title={t('autoBackup.restore_ack')} />
                </div>
            </ConfirmDialog>
        </div>
    );
}
