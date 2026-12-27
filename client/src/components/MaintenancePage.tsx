import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Check, Pencil, Plus } from 'lucide-react';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import ModalDialog, { ConfirmDialog } from './ModalDialog';
import { FloatingToastStack, ToastTone } from './FloatingToast';
import { useListMotion } from '../hooks/useListMotion';
import { useToastQueue } from '../hooks/useToastQueue';
import { fetchWithCache, getCachedData, hasCache, invalidateCache } from '../utils/apiCache';
import { formatBorrowDate } from '../utils/borrowFormatting';
import { formatRelativeDay } from '../utils/relativeDay';

interface MaintenanceTask {
    id: number;
    item_id: number;
    task_name: string;
    description?: string;
    frequency_value?: number;
    frequency_unit?: string;
    last_performed_at?: string;
    next_due_date: string;
    house_key: string;
    created_by: number;
    item_name?: string;
    is_overdue?: boolean;
}

interface InventoryItem {
    id: number;
    name: string;
    room_name?: string;
    thumbnail_path?: string | null;
    category_icon?: string | null;
}

const MAINTENANCE_URL = '/api/maintenance';
const ITEM_OPTIONS_URL = '/api/items/options';
const DASHBOARD_SUMMARY_URL = '/api/items/dashboard-summary';
const NOTICES_URL = '/api/notifications';

export default function MaintenancePage() {
    const { t, i18n } = useTranslation();

    // Initialize states from SWR cache
    const [tasks, setTasks] = useState<MaintenanceTask[]>(() => getCachedData(MAINTENANCE_URL)?.tasks || []);
    const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>(() => getCachedData(ITEM_OPTIONS_URL)?.items || []);

    const isInitiallyLoaded = hasCache(MAINTENANCE_URL) && hasCache(ITEM_OPTIONS_URL);
    const [loading, setLoading] = useState(!isInitiallyLoaded);

    // Modal & Action states
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingTask, setEditingTask] = useState<MaintenanceTask | null>(null);
    const [deletingTask, setDeletingTask] = useState<MaintenanceTask | null>(null);
    const [performingTask, setPerformingTask] = useState<MaintenanceTask | null>(null);
    const [performingIds, setPerformingIds] = useState<Set<number>>(new Set());
    const { toasts, showToast: enqueueToast, closeToast } = useToastQueue();

    const isActiveRef = useRef(true);
    const performTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    // Form inputs
    const [itemId, setItemId] = useState('');
    const [taskName, setTaskName] = useState('');
    const [description, setDescription] = useState('');
    const [freqValue, setFreqValue] = useState('');
    const [freqUnit, setFreqUnit] = useState('months');
    const [nextDueDate, setNextDueDate] = useState('');

    const showToast = (msg: string, type: ToastTone = 'success') => {
        enqueueToast({
            title: type === 'danger' ? t('common.error', { defaultValue: 'Something went wrong' }) : t('common.success', { defaultValue: 'Updated' }),
            description: msg,
            tone: type
        });
    };

    const fetchTasksAndItems = async () => {
        try {
            await Promise.all([
                fetchWithCache(MAINTENANCE_URL, (data) => {
                    if (isActiveRef.current) setTasks(data.tasks || []);
                }),
                fetchWithCache(ITEM_OPTIONS_URL, (data) => {
                    if (isActiveRef.current) setInventoryItems(data.items || []);
                })
            ]);
        } catch (error) {
            if (!isActiveRef.current) return;
            console.error('Fetch maintenance data error:', error);
            showToast(t('maintenance.toast.fetch_error', { defaultValue: 'Bilgiler yüklenirken hata oluştu' }), 'danger');
        } finally {
            if (isActiveRef.current) {
                setLoading(false);
            }
        }
    };

    useEffect(() => {
        isActiveRef.current = true;
        fetchTasksAndItems();

        return () => {
            isActiveRef.current = false;
            if (performTimeoutRef.current) {
                clearTimeout(performTimeoutRef.current);
            }
        };
    }, []);

    const handleOpenCreateModal = () => {
        setEditingTask(null);
        setItemId(inventoryItems[0]?.id?.toString() || '');
        setTaskName('');
        setDescription('');
        setFreqValue('6');
        setFreqUnit('months');
        setNextDueDate(new Date().toISOString().split('T')[0]);
        setIsFormOpen(true);
    };

    const handleOpenEditModal = (task: MaintenanceTask) => {
        setEditingTask(task);
        setItemId(task.item_id?.toString() || '');
        setTaskName(task.task_name || '');
        setDescription(task.description || '');
        setFreqValue(task.frequency_value?.toString() || '');
        setFreqUnit(task.frequency_unit || 'months');
        setNextDueDate(task.next_due_date || '');
        setIsFormOpen(true);
    };

    const closeForm = useCallback(() => setIsFormOpen(false), []);
    const closePerform = useCallback(() => setPerformingTask(null), []);
    const closeDelete = useCallback(() => setDeletingTask(null), []);

    const handleFormSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!itemId) {
            showToast(t('maintenance.toast.select_item_error', { defaultValue: 'Lütfen bir eşya seçin.' }), 'danger');
            return;
        }
        if (!taskName.trim()) {
            showToast(t('maintenance.toast.task_name_error', { defaultValue: 'Görev adı gereklidir.' }), 'danger');
            return;
        }
        if (!nextDueDate) {
            showToast(t('maintenance.toast.date_error', { defaultValue: 'Planlanan tarih gereklidir.' }), 'danger');
            return;
        }

        const payload = {
            item_id: parseInt(itemId, 10),
            task_name: taskName,
            description: description,
            frequency_value: freqValue ? parseInt(freqValue, 10) : null,
            frequency_unit: freqValue ? freqUnit : null,
            next_due_date: nextDueDate
        };

        try {
            if (editingTask) {
                await axios.put(`/api/maintenance/${editingTask.id}`, payload);
                if (!isActiveRef.current) return;
                showToast(t('maintenance.toast.updated', { defaultValue: 'Bakım görevi güncellendi' }));
            } else {
                await axios.post('/api/maintenance', payload);
                if (!isActiveRef.current) return;
                showToast(t('maintenance.toast.created', { defaultValue: 'Yeni bakım görevi eklendi' }));
            }
            setIsFormOpen(false);
            invalidateCache(MAINTENANCE_URL);
            invalidateCache(DASHBOARD_SUMMARY_URL);
            invalidateCache(NOTICES_URL);
            fetchTasksAndItems();
        } catch (error: any) {
            if (!isActiveRef.current) return;
            const errorMsg = error.response?.data?.error || t('maintenance.toast.save_error', { defaultValue: 'Kaydederken hata oluştu' });
            showToast(errorMsg, 'danger');
        }
    };

    const handleDeleteTask = async () => {
        if (!deletingTask) return;
        try {
            await axios.delete(`/api/maintenance/${deletingTask.id}`);
            if (!isActiveRef.current) return;
            showToast(t('maintenance.toast.deleted', { defaultValue: 'Bakım görevi başarıyla silindi.' }));
            setDeletingTask(null);
            invalidateCache(MAINTENANCE_URL);
            invalidateCache(DASHBOARD_SUMMARY_URL);
            invalidateCache(NOTICES_URL);
            fetchTasksAndItems();
        } catch (error) {
            if (!isActiveRef.current) return;
            showToast(t('maintenance.toast.delete_error', { defaultValue: 'Silme işlemi sırasında bir hata oluştu.' }), 'danger');
        }
    };

    const handlePerformTask = async () => {
        if (!performingTask) return;
        const taskId = performingTask.id;

        // Add to performingIds immediately
        setPerformingIds(prev => {
            const next = new Set(prev);
            next.add(taskId);
            return next;
        });

        // Close the dialog immediately
        setPerformingTask(null);

        // Detect reduced motion for animation timing
        const prefersReducedMotion = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        const animDuration = prefersReducedMotion ? 0 : 400;
        const startTime = Date.now();

        try {
            await axios.post(`/api/maintenance/${taskId}/perform`);

            // Calculate remaining animation time to guarantee visual transition
            const elapsedTime = Date.now() - startTime;
            const remainingTime = Math.max(0, animDuration - elapsedTime);

            performTimeoutRef.current = setTimeout(() => {
                if (!isActiveRef.current) return;

                showToast(t('maintenance.toast.performed', { defaultValue: 'Bakım tamamlandı olarak kaydedildi. Bir sonraki tarih planlandı.' }));
                // Remove from performingIds and refresh data
                setPerformingIds(prev => {
                    const next = new Set(prev);
                    next.delete(taskId);
                    return next;
                });
                invalidateCache(MAINTENANCE_URL);
                invalidateCache(DASHBOARD_SUMMARY_URL);
                invalidateCache(NOTICES_URL);
                fetchTasksAndItems();
            }, remainingTime);
        } catch (error) {
            if (!isActiveRef.current) return;
            setPerformingIds(prev => {
                const next = new Set(prev);
                next.delete(taskId);
                return next;
            });
            showToast(t('maintenance.toast.perform_error', { defaultValue: 'Kaydedilirken bir hata oluştu.' }), 'danger');
        }
    };

    // Classify tasks into overdue and upcoming
    const classifiedTasks = useMemo(() => {
        const todayStr = new Date().toISOString().split('T')[0];
        const overdue: MaintenanceTask[] = [];
        const upcoming: MaintenanceTask[] = [];
        const oneTime: MaintenanceTask[] = [];

        tasks.forEach(task => {
            if (task.next_due_date < todayStr) {
                overdue.push(task);
            } else if (task.frequency_value && task.frequency_unit) {
                upcoming.push(task);
            } else {
                oneTime.push(task);
            }
        });

        return { overdue, upcoming, oneTime };
    }, [tasks]);

    const formatFreqText = (val: number | undefined, unit: string | undefined): string => {
        if (!val || !unit) return t('maintenance.freq.one_time', { defaultValue: 'Tek Seferlik' });
        const unitTranslation = t(`maintenance.freq.unit.${unit}`, {
            defaultValue: unit === 'days' ? 'Gün' : unit === 'weeks' ? 'Hafta' : unit === 'months' ? 'Ay' : 'Yıl'
        });
        return t('maintenance.freq.format', { val, unit: unitTranslation, defaultValue: `Her ${val} ${unitTranslation}` });
    };

    const planned = [...classifiedTasks.upcoming, ...classifiedTasks.oneTime];
    const listRef = useListMotion<HTMLDivElement>(`${classifiedTasks.overdue.map((task) => task.id)}|${planned.map((task) => task.id)}`);
    const itemsById = useMemo(() => new Map(inventoryItems.map((item) => [Number(item.id), item])), [inventoryItems]);
    const language = i18n.resolvedLanguage || i18n.language || 'en';

    if (loading) return <LoadingState title={t('common.loading')} />;

    const taskRow = (task: MaintenanceTask, overdue: boolean) => {
        const item = itemsById.get(Number(task.item_id));
        const itemName = task.item_name || t('maintenance.card.untitled_item', { defaultValue: 'Untitled item' });
        const performing = performingIds.has(task.id);
        const due = formatRelativeDay(task.next_due_date, language) || task.next_due_date;
        return (
            <article key={task.id} className={`line task-line ${performing ? 'is-done' : ''}`} data-move={task.id}>
                <PageLink to={`/items/${task.item_id}`} heroId={task.item_id} aria-label={itemName}>
                    <ItemThumb className="is-small" src={item?.thumbnail_path} icon={item?.category_icon} heroId={task.item_id} />
                </PageLink>
                <div className="line-copy">
                    <strong>{task.task_name}</strong>
                    <small><span className={`task-due ${overdue ? 'is-warn' : ''}`}>{due}, </span>{itemName}, {formatFreqText(task.frequency_value, task.frequency_unit).toLocaleLowerCase(language)}</small>
                    {task.description && <small className="line-note">{task.description}</small>}
                    {task.last_performed_at && <small>{t('maintenance.card.last_performed', { defaultValue: 'Last done:' })} {formatBorrowDate(task.last_performed_at, language)}</small>}
                </div>
                <span className={`line-side ${overdue ? 'is-warn' : ''}`} title={formatBorrowDate(task.next_due_date, language)}>{due}</span>
                <div className="line-acts">
                    <button type="button" className="icon-btn" disabled={performing} onClick={() => handleOpenEditModal(task)} aria-label={`${t('common.edit')}: ${task.task_name}`}><Pencil /></button>
                    <button type="button" className="icon-btn is-filled" disabled={performing} onClick={() => setPerformingTask(task)} aria-label={`${t('maintenance.actions.perform')}: ${task.task_name}`}><Check /></button>
                </div>
            </article>
        );
    };

    return (
        <div ref={listRef}>
            <header className="title-row clear-top">
                <h1 className="page-title-lg truncate">{t('navigation.maintenance')}</h1>
                {tasks.length > 0 && <button type="button" onClick={handleOpenCreateModal} className="btn-secondary title-act" aria-label={t('maintenance.actions.add_task')}><Plus /><span>{t('maintenance.actions.add_task')}</span></button>}
            </header>

            {tasks.length === 0 && (
                <EmptyState
                    title={t('maintenance.empty.title')}
                    description={t('maintenance.empty.desc')}
                    actions={<button type="button" onClick={handleOpenCreateModal} className="btn-primary"><Plus />{t('maintenance.actions.add_task')}</button>}
                />
            )}
            {classifiedTasks.overdue.length > 0 && (
                <section aria-labelledby="tasks-overdue">
                    <div className="heading-row is-first"><h2 id="tasks-overdue">{t('maintenance.sections.overdue')}</h2></div>
                    <div className="lines">{classifiedTasks.overdue.map((task) => taskRow(task, true))}</div>
                </section>
            )}
            {tasks.length > 0 && (
                <section aria-labelledby="tasks-planned">
                    <div className={`heading-row ${classifiedTasks.overdue.length ? '' : 'is-first'}`}><h2 id="tasks-planned">{t('maintenance.group_planned', { defaultValue: 'Planned' })}</h2></div>
                    {planned.length > 0
                        ? <div className="lines">{planned.map((task) => taskRow(task, false))}</div>
                        : <p className="quiet">{t('maintenance.sections.no_upcoming')}</p>}
                </section>
            )}

            <ModalDialog
                isOpen={isFormOpen}
                title={editingTask ? t('maintenance.modal.edit_title') : t('maintenance.modal.create_title')}
                onClose={closeForm}
                footer={
                    <>
                        {editingTask && <button type="button" className="btn-ghost me-auto text-(--hi-danger)!" onClick={() => { closeForm(); setDeletingTask(editingTask); }}>{t('common.delete')}</button>}
                        <button type="button" onClick={closeForm} className="btn-secondary">{t('common.cancel')}</button>
                        <button type="submit" form="maintenance-form" className="btn-primary">{t('common.save')}</button>
                    </>
                }
            >
                <form id="maintenance-form" onSubmit={handleFormSubmit} className="stack">
                    <div className="field">
                        <label htmlFor="task-name">{t('maintenance.form.task_name')}</label>
                        <input id="task-name" type="text" value={taskName} onChange={(e) => setTaskName(e.target.value)} placeholder={t('maintenance.form.task_name_placeholder')} className="input-field" required />
                    </div>
                    <div className="field">
                        <label htmlFor="task-item">{t('maintenance.form.item')}</label>
                        {inventoryItems.length === 0 ? <p className="field-error">{t('maintenance.form.no_items')}</p> : (
                            <select id="task-item" value={itemId} onChange={(e) => setItemId(e.target.value)} className="input-field">
                                <option value="" disabled>{t('maintenance.form.select_item_placeholder')}</option>
                                {inventoryItems.map((item) => <option key={item.id} value={item.id}>{item.name}{item.room_name ? ` (${item.room_name})` : ''}</option>)}
                            </select>
                        )}
                    </div>
                    <div className="field">
                        <label htmlFor="task-date">{t('maintenance.form.next_due_date')}</label>
                        <input id="task-date" type="date" value={nextDueDate} onChange={(e) => setNextDueDate(e.target.value)} className="input-field" required />
                    </div>
                    <div className="field">
                        <label htmlFor="task-frequency">{t('maintenance.form.frequency_value')}</label>
                        <div className="grid grid-cols-2 gap-2">
                            <input id="task-frequency" type="number" min="1" value={freqValue} onChange={(e) => setFreqValue(e.target.value)} className="input-field" aria-describedby="task-frequency-hint" />
                            <select value={freqUnit} onChange={(e) => setFreqUnit(e.target.value)} disabled={!freqValue} className="input-field" aria-label={t('maintenance.form.frequency_unit')}>
                                {['days', 'weeks', 'months', 'years'].map((unit) => <option key={unit} value={unit}>{t(`maintenance.freq.unit.${unit}`)}</option>)}
                            </select>
                        </div>
                        <p id="task-frequency-hint" className="field-hint">{t('maintenance.form.frequency_hint', { defaultValue: 'Leave empty for a one-time task' })}</p>
                    </div>
                    <div className="field">
                        <label htmlFor="task-description">{t('maintenance.form.description')}</label>
                        <textarea id="task-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t('maintenance.form.description_placeholder')} className="input-field" />
                    </div>
                </form>
            </ModalDialog>

            <ConfirmDialog
                isOpen={!!performingTask}
                title={t('maintenance.modal.perform_title')}
                description={t('maintenance.modal.perform_desc', { name: performingTask?.task_name })}
                confirmLabel={t('maintenance.modal.perform_confirm')}
                cancelLabel={t('common.cancel')}
                onClose={closePerform}
                onConfirm={handlePerformTask}
                tone="default"
            >
                {performingTask?.frequency_value ? <p className="field-hint">{t('maintenance.modal.perform_recurrence_info')}</p> : null}
            </ConfirmDialog>

            <ConfirmDialog
                isOpen={!!deletingTask}
                title={t('maintenance.modal.delete_title')}
                description={t('maintenance.modal.delete_desc', { name: deletingTask?.task_name })}
                confirmLabel={t('common.delete')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                onClose={closeDelete}
                onConfirm={handleDeleteTask}
                tone="danger"
            />

            <FloatingToastStack toasts={toasts} onClose={closeToast} />
        </div>
    );
}
