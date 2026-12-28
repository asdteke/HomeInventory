import { useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Row, type Notify } from './parts';

const POLICIES = ['none', 'house_only', 'everyone'] as const;

export default function BorrowSection({ notify }: { notify: Notify }) {
    const { t } = useTranslation();
    const [policy, setPolicy] = useState('none');
    const [ready, setReady] = useState(false);
    const [saving, setSaving] = useState(false);
    const [blocked, setBlocked] = useState<{ id: number; username: string }[]>([]);

    useEffect(() => {
        let current = true;
        const load = async () => {
            try {
                const [policyRes, blocksRes] = await Promise.all([
                    axios.get('/api/borrow-requests/policy'),
                    axios.get('/api/borrow-requests/blocks')
                ]);
                if (!current) return;
                setPolicy(policyRes.data.policy);
                setBlocked(blocksRes.data.blocks || []);
            } catch (err) {
                console.error('Error fetching borrow settings:', err);
            } finally {
                if (current) setReady(true);
            }
        };
        void load();
        window.addEventListener('houseChanged', load);
        return () => {
            current = false;
            window.removeEventListener('houseChanged', load);
        };
    }, []);

    const choose = async (next: string) => {
        if (next === policy || saving) return;
        const previous = policy;
        setPolicy(next);
        setSaving(true);
        try {
            await axios.post('/api/borrow-requests/policy', { policy: next });
            notify.success(t('settings.messages.policy_updated'));
        } catch (err: any) {
            setPolicy(previous);
            notify.error(err.response?.data?.error || t('settings.messages.policy_update_error'));
        } finally {
            setSaving(false);
        }
    };

    const unblock = async (userId: number) => {
        try {
            await axios.post(`/api/borrow-requests/blocks/${userId}/unblock`);
            setBlocked((current) => current.filter((entry) => entry.id !== userId));
            notify.success(t('settings.messages.unblocked_success'));
        } catch (err: any) {
            notify.error(err.response?.data?.error || t('settings.messages.unblock_error'));
        }
    };

    return (
        <>
            <div role="radiogroup" aria-label={t('settings.borrow_requests.policy_title')} aria-busy={!ready || saving}>
                {POLICIES.map((option) => (
                    <label key={option} className="set-row set-option">
                        <span className="set-row-copy">
                            <strong>{t(`settings.borrow_requests.policy_${option}`)}</strong>
                            <small>{t(`settings.borrow_requests.policy_${option}_desc`)}</small>
                        </span>
                        <input type="radio" name="borrow-policy" value={option} className="check set-radio" checked={ready && policy === option} disabled={!ready} onChange={() => choose(option)} />
                    </label>
                ))}
            </div>

            <section>
                <h3>{t('settings.borrow_requests.blocks_title')}</h3>
                {blocked.length === 0 && <p className="set-note">{t('settings.borrow_requests.no_blocks')}</p>}
                {blocked.map((entry) => (
                    <Row key={entry.id} title={entry.username}>
                        <button type="button" className="btn-secondary btn-sm" onClick={() => unblock(entry.id)}>{t('settings.borrow_requests.unblock_btn')}</button>
                    </Row>
                ))}
            </section>
        </>
    );
}
