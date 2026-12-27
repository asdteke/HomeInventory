import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { decryptBackupPayload, encryptBackupPayload, isEncryptedBackupPayload } from '../../utils/backupEncryption';
import PageLink from '../PageLink';
import { CheckLine, Field, FormDialog, Row, type Notify } from './parts';

const RESTORED_KINDS = ['items', 'categories', 'rooms', 'locations', 'boxes', 'maintenance'] as const;
const SKIPPED_KINDS = ['items', 'categories', 'rooms', 'locations', 'boxes', 'borrows', 'attachments', 'maintenance'] as const;

interface DataSectionProps {
    canManageBackups: boolean;
    ready: boolean;
    notify: Notify;
}

export default function DataSection({ canManageBackups, ready, notify }: DataSectionProps) {
    const { t: tRaw } = useTranslation();
    const t = tRaw as any;
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [exportOpen, setExportOpen] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [encrypt, setEncrypt] = useState(true);
    const [includeMedia, setIncludeMedia] = useState(true);
    const [passphrase, setPassphrase] = useState('');
    const [passphraseConfirm, setPassphraseConfirm] = useState('');
    const [error, setError] = useState('');
    const [encryptedImport, setEncryptedImport] = useState<any>(null);

    const reset = () => {
        setEncrypt(true);
        setIncludeMedia(true);
        setPassphrase('');
        setPassphraseConfirm('');
        setError('');
    };
    const openExport = () => {
        reset();
        setExportOpen(true);
    };
    const closeExport = () => {
        setExportOpen(false);
        reset();
    };
    const closeImport = () => {
        setEncryptedImport(null);
        reset();
    };

    const downloadBackup = async (event: FormEvent) => {
        event.preventDefault();
        if (encrypt && passphrase.trim().length < 12) {
            setError(t('settings.data_management.passphrase_length'));
            return;
        }
        if (encrypt && passphrase !== passphraseConfirm) {
            setError(t('settings.data_management.passphrase_mismatch'));
            return;
        }

        setError('');
        setDownloading(true);
        try {
            const { data } = await axios.get(includeMedia ? '/api/backup/export-full' : '/api/backup/export');
            const payload = encrypt ? await encryptBackupPayload(data, passphrase) : data;
            const url = window.URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = url;
            link.download = `inventory-${includeMedia ? 'full-backup' : 'backup'}-${new Date().toISOString().split('T')[0]}${encrypt ? '.hibak' : ''}.json`;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            closeExport();
            notify.success(t(encrypt ? 'settings.messages.backup_downloaded_encrypted' : 'settings.messages.backup_downloaded', { count: data.items.length }));
        } catch {
            setError(t('settings.messages.export_error'));
        } finally {
            setDownloading(false);
        }
    };

    const importPayload = async (payload: any) => {
        if (!payload.items || !Array.isArray(payload.items)) {
            throw new Error(t('settings.messages.import_invalid_format'));
        }
        const res = await axios.post('/api/backup/import', payload);
        const { imported = {}, skipped = {}, preview = {} } = res.data || {};

        const previewLines = RESTORED_KINDS.map((kind) => {
            const names: string[] = preview[kind] || [];
            const omitted = preview?.omitted?.[kind] || 0;
            return names.length ? `${t(`settings.data_management.preview_${kind}`)}: ${names.join(', ')}${omitted > 0 ? ` +${omitted}` : ''}.` : '';
        });
        const skippedLines = SKIPPED_KINDS.map((kind) => (skipped[kind] ? t(`settings.data_management.skipped_${kind}`, { count: skipped[kind] }) : ''));

        notify.show({
            title: t('settings.data_management.import_summary_title'),
            description: [
                t('settings.data_management.import_summary_body', {
                    items: imported.items || 0,
                    categories: imported.categories || 0,
                    rooms: imported.rooms || 0,
                    locations: imported.locations || 0,
                    boxes: imported.boxes || 0,
                    borrows: imported.borrows || 0,
                    attachments: imported.attachments || 0,
                    media: imported.media || 0
                }),
                imported.maintenance ? t('settings.data_management.restored_maintenance', { count: imported.maintenance }) : '',
                ...previewLines,
                ...skippedLines
            ].filter(Boolean).join(' '),
            tone: 'success',
            duration: 9000
        });
    };

    const chooseBackup = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (!file) return;
        setUploading(true);
        const finish = () => {
            setUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        };
        const reader = new FileReader();
        reader.onload = async () => {
            try {
                const payload = JSON.parse(String(reader.result));
                if (isEncryptedBackupPayload(payload)) {
                    reset();
                    setEncryptedImport(payload);
                } else {
                    await importPayload(payload);
                }
            } catch (err: any) {
                console.error('Import error:', err);
                notify.error(err.response?.data?.error || t('settings.messages.import_error', { error: err.message }));
            } finally {
                finish();
            }
        };
        reader.onerror = () => {
            notify.error(t('settings.messages.import_error', { error: reader.error?.message || '' }));
            finish();
        };
        reader.readAsText(file);
    };

    const importEncrypted = async (event: FormEvent) => {
        event.preventDefault();
        if (!encryptedImport) return;
        setUploading(true);
        setError('');
        try {
            await importPayload(await decryptBackupPayload(encryptedImport, passphrase));
            closeImport();
        } catch (err: any) {
            // Yanlış parolada tarayıcı metinsiz bir OperationError atar.
            setError(err.response?.data?.error || err.message || t('settings.data_management.unlock_failed', { defaultValue: 'Wrong passphrase, or the file is damaged.' }));
        } finally {
            setUploading(false);
        }
    };

    return (
        <>
            {ready && !canManageBackups && <p className="set-note is-first">{t('settings.data_management.owner_only_desc')}</p>}
            {canManageBackups && (
                <>
                    <Row title={t('settings.data_management.backup_modal_title')}>
                        <button type="button" className="btn-secondary btn-sm" onClick={openExport} disabled={downloading} aria-label={t('settings.data_management.download_backup')}>{t('common.download')}</button>
                    </Row>
                    <Row title={t('settings.data_management.restore_row', { defaultValue: 'Restore from a backup' })} detail={t('settings.data_management.restore_row_detail', { defaultValue: 'Existing records are kept, missing ones are added.' })}>
                        <button type="button" className="btn-secondary btn-sm" onClick={() => fileInputRef.current?.click()} disabled={uploading} aria-label={t('settings.data_management.upload_backup')}>
                            {uploading ? t('settings.data_management.uploading') : t('settings.data_management.choose_file', { defaultValue: 'Choose file' })}
                        </button>
                    </Row>
                    <input type="file" ref={fileInputRef} onChange={chooseBackup} accept=".json" className="hidden" />
                </>
            )}
            <Row title={t('settings.activity_log.title')} detail={t('settings.activity_log.description')}>
                <PageLink to="/activity" className="btn-secondary btn-sm" aria-label={t('settings.activity_log.title')}>{t('settings.data_management.open_log', { defaultValue: 'View' })}</PageLink>
            </Row>

            <FormDialog
                isOpen={exportOpen}
                title={t('settings.data_management.backup_modal_title')}
                error={error}
                submitLabel={downloading ? t('settings.data_management.downloading') : t('settings.data_management.download_backup')}
                busy={downloading}
                onClose={closeExport}
                onSubmit={downloadBackup}
            >
                <CheckLine checked={includeMedia} onChange={setIncludeMedia} title={t('settings.data_management.include_media_title')} detail={t('settings.data_management.include_media_body')} />
                <CheckLine checked={encrypt} onChange={setEncrypt} title={t('settings.data_management.encrypt_toggle_title')} />
                {encrypt ? (
                    <>
                        <Field label={t('settings.data_management.passphrase_label')} hint={t('settings.data_management.passphrase_length')}>
                            <input type="password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} className="input-field" autoComplete="new-password" />
                        </Field>
                        <Field label={t('settings.data_management.passphrase_confirm_label')}>
                            <input type="password" value={passphraseConfirm} onChange={(event) => setPassphraseConfirm(event.target.value)} className="input-field" autoComplete="new-password" />
                        </Field>
                        <p className="field-hint">{t('settings.data_management.export_encrypted_notice')}</p>
                    </>
                ) : (
                    <p className="notice is-warning">{t('settings.data_management.unencrypted_warning')}</p>
                )}
            </FormDialog>

            <FormDialog
                isOpen={Boolean(encryptedImport)}
                title={t('settings.data_management.import_encrypted_title')}
                description={t('settings.data_management.import_encrypted_body')}
                error={error}
                submitLabel={uploading ? t('settings.data_management.uploading') : t('settings.data_management.unlock_and_import')}
                busy={uploading}
                onClose={closeImport}
                onSubmit={importEncrypted}
            >
                <Field label={t('settings.data_management.passphrase_label')}>
                    <input autoFocus type="password" value={passphrase} onChange={(event) => setPassphrase(event.target.value)} className="input-field" autoComplete="current-password" />
                </Field>
            </FormDialog>
        </>
    );
}
