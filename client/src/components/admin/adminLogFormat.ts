import { formatDateForLanguage, parseServerTimestamp } from '../../utils/appFormatting';

export function formatAdminDate(
    value: any,
    locale: string,
    options: Intl.DateTimeFormatOptions = {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    }
): string {
    if (!value) {
        return '';
    }

    const date = parseServerTimestamp(value);
    if (Number.isNaN(date.getTime())) {
        return '';
    }

    return formatDateForLanguage(date, locale, options, { fallback: 'datetime' });
}

function maskAdminEmail(value: any): string {
    const email = String(value || '').trim();
    const [local, domain] = email.split('@');

    if (!local || !domain) {
        return email;
    }

    const domainParts = domain.split('.');
    const tld = domainParts.length > 1 ? `.${domainParts.slice(1).join('.')}` : '';

    return `${local.charAt(0)}•••@•••${tld}`;
}

function sanitizeAdminLogDetailText(details: any): string {
    return String(details || '').replace(
        /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
        (email) => maskAdminEmail(email)
    );
}

function parseAdminLogDetails(details: any): any {
    if (!details) {
        return null;
    }

    if (typeof details === 'object') {
        return details;
    }

    const text = String(details).trim();
    if (!text || (!text.startsWith('{') && !text.startsWith('['))) {
        return null;
    }

    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

export function formatAdminLogDetails(item: any, t: any): string {
    const details = String(item?.details || '');
    if (!details) {
        return '';
    }

    const structuredDetails = parseAdminLogDetails(item?.details);
    if (structuredDetails && typeof structuredDetails === 'object') {
        if (structuredDetails.kind === 'user_deleted') {
            return t('admin.logs.audit.user_deleted', {
                username: structuredDetails.username || '',
                deletedHouses: structuredDetails.deletedHouses ?? 0,
                transferredOwnerships: structuredDetails.transferredOwnerships ?? 0,
                defaultValue: 'User deleted: {{username}} | Deleted households: {{deletedHouses}} | Transferred ownerships: {{transferredOwnerships}}'
            });
        }

        if (structuredDetails.kind === 'user_target') {
            return t('admin.logs.audit.user_target', {
                username: structuredDetails.username || '',
                defaultValue: 'User: {{username}}'
            });
        }

        if (structuredDetails.kind === 'email_sent') {
            return t('admin.logs.audit.email_sent', {
                recipient: maskAdminEmail(structuredDetails.recipient || ''),
                subject: structuredDetails.subject || '',
                defaultValue: 'Recipient: {{recipient}} | Subject: {{subject}}'
            });
        }

        if (structuredDetails.kind === 'indexnow_submit') {
            return t('admin.logs.audit.indexnow_submitted', {
                count: structuredDetails.count ?? 0,
                defaultValue: 'IndexNow submission successful. URL count: {{count}}'
            });
        }
    }

    const deletedUserMatch = details.match(/^(?:Kullanıcı silindi|User deleted):\s*(.+?)\s*\|\s*(?:Silinen evler|Deleted households):\s*(\d+)\s*\|\s*(?:Devredilen sahiplikler|Transferred ownerships):\s*(\d+)$/i);
    if (deletedUserMatch) {
        const [, username, deletedHouses, transferredOwnerships] = deletedUserMatch;
        return t('admin.logs.audit.user_deleted', {
            username,
            deletedHouses,
            transferredOwnerships,
            defaultValue: 'User deleted: {{username}} | Deleted households: {{deletedHouses}} | Transferred ownerships: {{transferredOwnerships}}'
        });
    }

    const userTargetMatch = details.match(/^(?:Kullanıcı|User):\s*(.+)$/i);
    if (userTargetMatch) {
        return t('admin.logs.audit.user_target', {
            username: userTargetMatch[1],
            defaultValue: 'User: {{username}}'
        });
    }

    const emailSentMatch = details.match(/^(?:Alıcı|Recipient):\s*(.+?)\s*,\s*(?:Konu|Subject):\s*(.+)$/i);
    if (emailSentMatch) {
        const [, recipient, subject] = emailSentMatch;
        return t('admin.logs.audit.email_sent', {
            recipient: maskAdminEmail(recipient),
            subject,
            defaultValue: 'Recipient: {{recipient}} | Subject: {{subject}}'
        });
    }

    const indexNowMatch = details.match(/^IndexNow submission successful\.\s*URL count:\s*(\d+)$/i);
    if (indexNowMatch) {
        return t('admin.logs.audit.indexnow_submitted', {
            count: indexNowMatch[1],
            defaultValue: 'IndexNow submission successful. URL count: {{count}}'
        });
    }

    return sanitizeAdminLogDetailText(details);
}

export function formatAdminLogType(item: any, t: any): string {
    const rawType = String(item?.type || item?.file || '').trim().toLowerCase();
    if (!rawType) {
        return t('admin.logs.type.event', { defaultValue: 'Event' });
    }

    return t(`admin.logs.type.${rawType}`, {
        defaultValue: rawType.replaceAll('_', ' ')
    });
}

export function formatAdminLogAction(item: any, t: any): string {
    const rawAction = String(item?.action || '').trim().toLowerCase();
    if (!rawAction) {
        return '';
    }

    return t(`admin.logs.action.${rawAction}`, {
        defaultValue: rawAction.replaceAll('_', ' ')
    });
}
