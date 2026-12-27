import { useEffect, useState, type FormEvent } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import ModalDialog from './ModalDialog';
import { getRequestErrorMessage } from '../utils/httpRequests';

export interface MaintenanceTask {
    id: number;
    item_id: number;
    task_name: string;
    description?: string;
    frequency_value?: number | null;
    frequency_unit: string;
    next_due_date?: string | null;
    last_performed_at?: string | null;
}

interface MaintenanceTaskDialogProps {
    itemId: string;
    task: MaintenanceTask | 'new' | null;
    onClose: () => void;
    onSaved: () => void;
}

const UNITS = ['days', 'weeks', 'months', 'years'];

/** Bir eşyanın bakım görevini ekler ya da düzenler. */
export default function MaintenanceTaskDialog({ itemId, task, onClose, onSaved }: MaintenanceTaskDialogProps) {
    const { t } = useTranslation();
    const [form, setForm] = useState({ name: '', description: '', every: '', unit: 'months', due: '' });
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!task) return;
        setError('');
        setForm(task === 'new'
            ? { name: '', description: '', every: '6', unit: 'months', due: new Date().toISOString().slice(0, 10) }
            : {
                name: task.task_name || '',
                description: task.description || '',
                every: task.frequency_value ? String(task.frequency_value) : '',
                unit: task.frequency_unit || 'months',
                due: task.next_due_date || ''
            });
    }, [task]);

    const save = async (event: FormEvent) => {
        event.preventDefault();
        if (!task || saving || !form.name.trim() || !form.due) return;
        setSaving(true);
        setError('');
        const payload = {
            item_id: Number.parseInt(itemId, 10),
            task_name: form.name,
            description: form.description,
            frequency_value: form.every ? Number.parseInt(form.every, 10) : null,
            frequency_unit: form.every ? form.unit : null,
            next_due_date: form.due
        };
        try {
            if (task === 'new') await axios.post('/api/maintenance', payload);
            else await axios.put(`/api/maintenance/${task.id}`, payload);
            onSaved();
        } catch (saveError) {
            setError(getRequestErrorMessage(saveError, t('common.error')));
        } finally {
            setSaving(false);
        }
    };

    return (
        <ModalDialog
            isOpen={Boolean(task)}
            title={task === 'new' ? t('maintenance.actions.add_task', { defaultValue: 'Yeni Görev Ekle' }) : t('maintenance.actions.edit_task', { defaultValue: 'Görevi Düzenle' })}
            onClose={onClose}
            footer={(
                <>
                    <button type="button" onClick={onClose} className="btn-secondary">{t('common.cancel')}</button>
                    <button type="submit" form="maintenance-task-form" disabled={saving || !form.name.trim() || !form.due} className="btn-primary">{saving ? t('common.loading') : t('common.save')}</button>
                </>
            )}
        >
            <form id="maintenance-task-form" onSubmit={save} className="form-stack">
                <label className="field">
                    <span className="field-label">{t('maintenance.fields.task_name', { defaultValue: 'Görev Adı' })}</span>
                    <input autoFocus required className="input-field" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder={t('maintenance.fields.task_name_placeholder', { defaultValue: 'örn. Klima filtresi temizliği' })} />
                </label>
                <label className="field">
                    <span className="field-label">{t('maintenance.fields.next_due_date', { defaultValue: 'Planlanan Tarih' })}</span>
                    <input type="date" required className="input-field" value={form.due} onChange={(event) => setForm({ ...form, due: event.target.value })} />
                </label>
                <div className="form-pair">
                    <label className="field">
                        <span className="field-label">{t('maintenance.fields.frequency_value', { defaultValue: 'Tekrarlama Sıklığı' })}</span>
                        <input type="number" min="1" className="input-field" value={form.every} onChange={(event) => setForm({ ...form, every: event.target.value })} placeholder={t('maintenance.fields.frequency_value_placeholder', { defaultValue: 'Tek seferlik için boş bırakın' })} />
                    </label>
                    <label className="field">
                        <span className="field-label">{t('maintenance.fields.frequency_unit', { defaultValue: 'Zaman Birimi' })}</span>
                        <select className="input-field" value={form.unit} disabled={!form.every} onChange={(event) => setForm({ ...form, unit: event.target.value })}>
                            {UNITS.map((unit) => <option key={unit} value={unit}>{t(`maintenance.freq.unit.${unit}`)}</option>)}
                        </select>
                    </label>
                </div>
                <label className="field">
                    <span className="field-label">{t('maintenance.fields.description', { defaultValue: 'Açıklama' })}</span>
                    <textarea className="input-field" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder={t('maintenance.fields.description_placeholder', { defaultValue: 'Görev detayları veya yapılması gerekenler...' })} />
                </label>
                {error && <p className="field-error" role="alert">{error}</p>}
            </form>
        </ModalDialog>
    );
}
