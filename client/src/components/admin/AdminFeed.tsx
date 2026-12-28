import { useTranslation } from 'react-i18next';
import { Row } from '../settings/parts';
import { formatAdminDate, formatAdminLogAction, formatAdminLogDetails, formatAdminLogType } from './adminLogFormat';

export default function AdminFeed({ items, empty }: { items: any[]; empty: string }) {
    const { t, i18n } = useTranslation();
    const locale = i18n.language || 'en';
    if (!items.length) return <p className="set-note">{empty}</p>;
    return (
        <>
            {items.map((item, index) => (
                <Row
                    key={`${item.id}-${item.created_at || item.timestamp || item.error}-${index}`}
                    title={item.action ? `${formatAdminLogType(item, t)}: ${formatAdminLogAction(item, t)}` : item.error || formatAdminLogType(item, t)}
                    detail={formatAdminLogDetails(item, t)}
                >
                    <time className="set-time">{formatAdminDate(item.created_at || item.timestamp, locale)}</time>
                </Row>
            ))}
        </>
    );
}
