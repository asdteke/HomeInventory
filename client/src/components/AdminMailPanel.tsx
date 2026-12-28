import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Field } from './settings/parts';
import type { EmailStatus } from './admin/adminData';

export interface AdminMailDraft {
    to: string;
    subject: string;
    message: string;
}

export const EMPTY_MAIL_DRAFT: AdminMailDraft = { to: '', subject: '', message: '' };
const EMAILS_PER_MINUTE = 3;

interface AdminMailPanelProps {
    status: EmailStatus | null;
    draft: AdminMailDraft;
    onDraft: (draft: AdminMailDraft) => void;
    onToast: (toast: { title: string; description?: string; tone?: 'success' | 'danger' }) => void;
}

export default function AdminMailPanel({ status, draft, onDraft, onToast }: AdminMailPanelProps) {
    const { t } = useTranslation();
    const [sending, setSending] = useState(false);
    const [remaining, setRemaining] = useState(EMAILS_PER_MINUTE);
    const resetTimer = useRef<number | undefined>(undefined);

    useEffect(() => () => window.clearTimeout(resetTimer.current), []);

    const scheduleReset = () => {
        window.clearTimeout(resetTimer.current);
        resetTimer.current = window.setTimeout(() => setRemaining(EMAILS_PER_MINUTE), 60000);
    };

    const change = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onDraft({ ...draft, [event.target.name]: event.target.value });

    const send = async (event: FormEvent) => {
        event.preventDefault();
        setSending(true);
        try {
            await axios.post('/api/admin/email/send', draft);
            onToast({ title: t('admin.email.success_title'), tone: 'success' });
            onDraft(EMPTY_MAIL_DRAFT);
            setRemaining((current) => Math.max(0, current - 1));
            scheduleReset();
        } catch (error: any) {
            onToast({ title: t('admin.email.error_title'), description: error.response?.data?.error || t('admin.email.error'), tone: 'danger' });
            if (error.response?.status === 429) {
                setRemaining(0);
                scheduleReset();
            }
        } finally {
            setSending(false);
        }
    };

    return (
        <form onSubmit={send} className="adm-mail">
            {status && !status.configured && (
                <div className="notice is-warning" role="status">
                    <div>
                        <p className="font-semibold">{t('admin.email.unconfigured_title')}</p>
                        <p>{t('admin.email.unconfigured_body')}</p>
                    </div>
                </div>
            )}
            {status?.configured && (
                <dl className="facts">
                    <div><dt>{t('admin.email.from_label')}</dt><dd>{status.from || '-'}</dd></div>
                    <div><dt>{t('admin.email.limit_label', { defaultValue: 'Limit' })}</dt><dd>{status.rateLimit || t('admin.email.rate_limit_fallback')}</dd></div>
                </dl>
            )}
            <Field label={t('admin.email.recipient', { defaultValue: 'Recipient' })}>
                <input type="email" name="to" required value={draft.to} onChange={change} className="input-field" placeholder={t('admin.email.placeholder_to')} />
            </Field>
            <Field label={t('admin.email.subject')}>
                <input type="text" name="subject" required maxLength={200} value={draft.subject} onChange={change} className="input-field" />
            </Field>
            <Field label={t('admin.email.message_label', { defaultValue: 'Message' })} hint={t('admin.email.format_hint')}>
                <textarea name="message" required rows={8} value={draft.message} onChange={change} className="input-field" />
            </Field>
            {remaining === 0 && <p role="alert" className="is-warn">{t('admin.email.limit_reached', { defaultValue: 'Sending limit reached. Try again in a minute.' })}</p>}
            <button type="submit" disabled={sending || remaining === 0} className="btn-primary justify-self-start">{sending ? t('admin.email.sending') : t('admin.email.send')}</button>
        </form>
    );
}
