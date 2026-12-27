import { useTranslation } from 'react-i18next';
import { Row } from '../settings/parts';
import type { AdminLogs as AdminLogsData } from './adminData';
import { formatAdminDate } from './adminLogFormat';
import AdminFeed from './AdminFeed';

export default function AdminLogs({ logs }: { logs: AdminLogsData }) {
    const { t, i18n } = useTranslation();
    const locale = i18n.language || 'en';
    return (
        <div className="adm-columns">
            <section>
                <h2>{t('admin.logs.title')}</h2>
                <AdminFeed items={logs.adminLogs} empty={t('admin.logs.no_logs_title')} />
            </section>
            <section>
                <h2>{t('admin.logs.errors_title')}</h2>
                {logs.errorLogs.length === 0 && <p className="set-note">{t('admin.logs.no_errors_title')}</p>}
                {logs.errorLogs.map((entry, index) => (
                    <Row key={`${entry.timestamp}-${index}`} title={entry.error} detail={entry.file}>
                        <time className="set-time">{formatAdminDate(entry.timestamp, locale)}</time>
                    </Row>
                ))}
            </section>
        </div>
    );
}
