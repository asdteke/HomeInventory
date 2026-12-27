import { Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { Check, ChevronLeft, Minus, Plus, QrCode, Trash2 } from 'lucide-react';
import { BorrowItemDialog, ReturnItemDialog } from './BorrowDialogs';
import FloatingToast from './FloatingToast';
import ItemThumb from './ItemThumb';
import ModalDialog, { ConfirmDialog } from './ModalDialog';
import PageLink from './PageLink';
import { EmptyState, LoadingState } from './ProductUI';
import SecureImage from './SecureImage';
import { useAuth } from '../context/AuthContext';
import { useBackToClose } from '../hooks/useBackToClose';
import { glass } from '../lib/glass';
import { morph, transitionPage } from '../lib/pageTransition';
import { fetchWithCache, getCachedData, invalidateCache } from '../utils/apiCache';
import { formatDateForLanguage, formatNumberForLanguage, resolveFormattingLanguage } from '../utils/appFormatting';
import { formatBorrowDate, isBorrowOverdue } from '../utils/borrowFormatting';
import { getCategoryPresentation } from '../utils/categoryDisplay';
import { ACTION_REQUEST_TIMEOUT_MS, createRequestConfig, getRequestErrorMessage } from '../utils/httpRequests';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { getRoomPresentation } from '../utils/roomDisplay';

const ItemQRCode = lazy(() => import('./ItemQRCode'));
const ITEM_CACHE_PATTERN = /^\/api\/items/;

function formatMoney(value: unknown, currency: string | null, language: string) {
    const amount = Number(value);
    if (!value || !Number.isFinite(amount)) return value ? String(value) : '';
    try {
        return formatNumberForLanguage(amount, language, { style: 'currency', currency: currency || undefined, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 });
    } catch {
        return [formatNumberForLanguage(amount, language), currency].filter(Boolean).join(' ');
    }
}

function formatSpan(from: string, to: string | null, language: string) {
    const start = new Date(from);
    if (!to) return formatBorrowDate(from, language);
    try {
        return new Intl.DateTimeFormat(resolveFormattingLanguage(language), { dateStyle: 'medium' }).formatRange(start, new Date(to));
    } catch {
        return formatBorrowDate(to, language);
    }
}

export default function ItemPage() {
    const { id = '' } = useParams();
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const navigate = useNavigate();
    const location = useLocation();
    const { user } = useAuth();
    const url = `/api/items/${id}`;

    // Karttan gelirken eldeki bilgiyle hemen açılır, eksiği arkadan tamamlanır.
    const [item, setItem] = useState<any>(() => getCachedData(url)?.item || (String(location.state?.item?.id) === id ? location.state.item : getCachedData('/api/items/options')?.items?.find((entry: any) => String(entry.id) === id) || null));
    const [failure, setFailure] = useState('');
    const [history, setHistory] = useState<any[]>(() => getCachedData(`${url}/borrow-history`)?.history || []);
    const [attachments, setAttachments] = useState<any[]>(() => getCachedData(`${url}/attachments`)?.attachments || []);
    const [tasks, setTasks] = useState<any[]>(() => getCachedData('/api/maintenance')?.tasks || []);
    const [members, setMembers] = useState<any[]>([]);
    const [dialog, setDialog] = useState<'' | 'lend' | 'return' | 'delete' | 'qr'>('');
    const [busy, setBusy] = useState(false);
    const [zoomed, setZoomed] = useState('');
    const [toast, setToast] = useState<{ title: string; description?: string; tone?: string } | null>(null);
    const photoRef = useRef<HTMLButtonElement>(null);
    const lightboxRef = useRef<HTMLButtonElement>(null);
    const zoomSourceRef = useRef<HTMLElement | null>(null);

    const load = useCallback(async () => {
        const results = await Promise.allSettled([
            fetchWithCache(url, (data) => setItem(data.item)),
            fetchWithCache(`${url}/borrow-history`, (data) => setHistory(data.history || [])),
            fetchWithCache(`${url}/attachments`, (data) => setAttachments(data.attachments || [])),
            fetchWithCache('/api/maintenance', (data) => setTasks(data.tasks || []))
        ]);
        if (results[0].status === 'rejected') setFailure(getRequestErrorMessage(results[0].reason, t('items.load_error')));
    }, [url, t]);
    useEffect(() => { void load(); }, [load]);

    const goBack = () => transitionPage(() => {
        if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
        else navigate('/items', { replace: true });
    }, { heroId: id });

    const closeZoom = useCallback(() => morph(lightboxRef.current?.querySelector('img') || null, () => flushSync(() => setZoomed('')), () => zoomSourceRef.current), []);
    useBackToClose(closeZoom, Boolean(zoomed));
    const openZoom = (src: string, source: HTMLElement | null) => {
        zoomSourceRef.current = source;
        morph(source, () => flushSync(() => setZoomed(src)), () => lightboxRef.current?.querySelector('img') || null);
    };
    useEffect(() => {
        if (!zoomed) return undefined;
        const previous = document.activeElement as HTMLElement | null;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        lightboxRef.current?.focus({ preventScroll: true });
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Tab') event.preventDefault();
            if (event.key === 'Escape') closeZoom();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = overflow;
            previous?.focus?.({ preventScroll: true });
        };
    }, [zoomed, closeZoom]);

    if (!item) {
        return failure
            ? <EmptyState title={failure} actions={<PageLink to="/items" className="btn-primary">{t('navigation.inventory')}</PageLink>} />
            : <LoadingState title={t('common.loading')} />;
    }

    const title = resolveVisibleItemTitle(item, t('inventory.untitled_item'));
    const canEdit = item.can_edit !== undefined ? Boolean(item.can_edit) : item.user_id === user?.id;
    const borrow = item.active_borrow;
    const roomName = item.room_name ? getRoomPresentation({ id: item.room_id, name: item.room_name } as any, language).name : '';
    const itemTasks = tasks.filter((task) => String(task.item_id) === id);
    const today = new Date().toISOString().slice(0, 10);
    const date = (value: string | null) => (value ? formatBorrowDate(value, language) : '');

    const run = async (action: () => Promise<void>, fallback: string) => {
        setBusy(true);
        try {
            await action();
        } catch (error) {
            setToast({ title: t('common.error', { defaultValue: 'Error' }), description: getRequestErrorMessage(error, fallback), tone: 'danger' });
            throw error;
        } finally {
            setBusy(false);
        }
    };
    const refresh = () => {
        invalidateCache(ITEM_CACHE_PATTERN);
        invalidateCache('/api/notifications');
        return load();
    };

    const adjustStock = (delta: number) => {
        const before = item;
        setItem({ ...item, quantity: Math.max(0, Number(item.quantity || 0) + delta) });
        return run(async () => {
            const { data } = await axios.post(`${url}/stock-adjust`, { delta }, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));
            invalidateCache(ITEM_CACHE_PATTERN);
            if (data?.item) setItem((current: any) => ({ ...current, ...data.item }));
        }, t('inventory.stock_adjust_error')).catch(() => setItem(before));
    };

    const openLend = async () => {
        setDialog('lend');
        fetchWithCache('/api/auth/house-members', (data) => setMembers(data.members || [])).catch(() => undefined);
    };
    const lend = (payload: any) => run(async () => {
        const { data } = await axios.post(`${url}/borrow`, payload, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));
        const offered = Boolean(data?.request) && ['member', 'site_member'].includes(payload.borrower_type);
        setDialog('');
        await refresh();
        setToast(offered
            ? { title: t('inventory.borrow.offer_sent_title'), description: data?.message || t('inventory.borrow.offer_sent_body', { item: title }) }
            : { title: t('inventory.borrow.lend_success_title') });
    }, t('inventory.borrow.actions_error'));
    const giveBack = (payload: any) => run(async () => {
        await axios.post(borrow?.id ? `/api/borrow-requests/active-borrows/${borrow.id}/return` : `${url}/return`, payload, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));
        setDialog('');
        await refresh();
    }, t('inventory.borrow.actions_error'));
    const remove = () => run(async () => {
        await axios.delete(url, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));
        invalidateCache(ITEM_CACHE_PATTERN);
        setDialog('');
        transitionPage(() => navigate('/items', { replace: true }));
    }, t('inventory.delete_error')).catch(() => undefined);
    const completeTask = (task: any) => run(async () => {
        await axios.post(`/api/maintenance/${task.id}/perform`);
        await refresh();
    }, t('common.error')).catch(() => undefined);

    const facts: Array<[string, ReactNode]> = [
        [t('items.form.category'), item.category_name && getCategoryPresentation({ id: item.category_id, name: item.category_name } as any, language).name],
        [t('items.form.invoice_price'), formatMoney(item.invoice_price, item.invoice_currency, language)],
        [t('items.form.invoice_date'), date(item.invoice_date)],
        [t('items.form.warranty_expiry_date'), item.warranty_expiry_date && <span className={item.warranty_expiry_date < today ? 'is-warn' : ''}>{date(item.warranty_expiry_date)}</span>],
        [t('items.form.expiry_date'), item.expiry_date && <span className={item.is_expired || item.is_close_to_expiry ? 'is-warn' : ''}>{date(item.expiry_date)}</span>],
        [t('items.form.min_quantity'), Number(item.min_quantity) > 0 && item.min_quantity],
        [t('items.form.barcode'), item.barcode],
        [t('items.form.visibility'), !item.is_public && t('items.form.visibility_private')],
        [t('items.form.invoice_photo'), item.invoice_photo_path && (
            <button type="button" className="align-middle" aria-label={t('vault.photo.open_full_action')} onClick={(event) => openZoom(item.invoice_photo_path, event.currentTarget.querySelector('.photo'))}>
                <ItemThumb className="is-small" src={item.invoice_thumbnail_path || item.invoice_photo_path} />
            </button>
        )],
        ...attachments.map((file, index): [string, ReactNode] => [
            index === 0 ? t('items.attachments.title') : '',
            <a key={file.id} href={`/api/items/attachments/${file.id}/download`}>{file.original_name}</a>
        ])
    ];
    const visibleFacts = facts.filter(([, value]) => value);
    const photo = <ItemThumb src={item.photo_path || item.thumbnail_path} preview={item.thumbnail_path} icon={item.category_icon} heroId={item.id} />;

    return (
        <div data-hero-page>
            <button type="button" className="back-button round glass" ref={glass} onClick={goBack} aria-label={t('common.back')}><ChevronLeft className="rtl:-scale-x-100" /></button>

            <article className="item-page">
                {item.photo_path
                    ? <button type="button" ref={photoRef} className="item-photo" aria-label={t('vault.photo.open_full_action')} onClick={() => openZoom(item.photo_path, photoRef.current?.querySelector('.photo') || null)}>{photo}</button>
                    : <div className="item-photo cursor-default!">{photo}</div>}

                <div className="item-body">
                    <header className="item-title">
                        <h1>{title}</h1>
                        <p>
                            {roomName ? <Link to={`/items?room_id=${item.room_id}`}>{roomName}</Link> : t('house.unplaced', { defaultValue: 'No room yet' })}
                            {item.location_name && <>, {item.location_name}</>}
                            {item.box_name && <>, <Link to={`/organize/boxes/${item.box_id}`}>{item.box_name}</Link></>}
                        </p>
                    </header>

                    <div className="item-info">
                        {borrow && (
                            <p className={`item-state ${isBorrowOverdue(borrow) ? 'is-warn' : ''}`}>
                                {borrow.role === 'borrower' ? t('inventory.borrow.borrowed_by_you') : t('inventory.borrow.borrowed_to', { name: borrow.borrower_display_name || t('inventory.borrow.unknown') })}
                                {borrow.return_requested_at
                                    ? <small>{t('inventory.borrow.return_pending_hint')}</small>
                                    : borrow.due_date && <small>{t('inventory.borrow.due_date_short', { date: date(borrow.due_date) })}</small>}
                            </p>
                        )}
                        {item.description && <p className="item-note">{item.description}</p>}

                        <div className="item-qty">
                            <span>{t('items.form.quantity')}</span>
                            {canEdit ? (
                                <span className="stepper">
                                    <button type="button" onClick={() => adjustStock(-1)} disabled={busy || Number(item.quantity || 0) <= 0} aria-label={t('inventory.stock_decrease')}><Minus /></button>
                                    <output>{item.quantity}</output>
                                    <button type="button" onClick={() => adjustStock(1)} disabled={busy} aria-label={t('inventory.stock_increase')}><Plus /></button>
                                </span>
                            ) : <strong>{item.quantity}</strong>}
                        </div>

                        {visibleFacts.length > 0 && (
                            <dl className="facts">
                                {visibleFacts.map(([label, value], index) => <div key={`${label}-${index}`}><dt>{label}</dt><dd>{value}</dd></div>)}
                            </dl>
                        )}

                        {(canEdit || borrow) && (
                            <div className="item-acts">
                                {borrow
                                    ? borrow.can_mark_returned !== false && <button type="button" className="btn-primary" onClick={() => setDialog('return')}>{t(borrow.role === 'borrower' ? 'borrow_requests.actions.mark_delivered' : 'borrow_requests.actions.mark_received')}</button>
                                    : <button type="button" className="btn-primary" onClick={openLend}>{t('inventory.borrow.lend')}</button>}
                                {canEdit && <PageLink to={`/items/${id}/form`} className="btn-secondary">{t('common.edit')}</PageLink>}
                            </div>
                        )}

                        {itemTasks.length > 0 && (
                            <section>
                                <h2>{t('navigation.maintenance')}</h2>
                                {itemTasks.map((task) => (
                                    <div key={task.id} className="item-task">
                                        <div>
                                            <strong>{task.task_name}</strong>
                                            {task.next_due_date && <small className={task.next_due_date < today ? 'is-warn' : ''}>{date(task.next_due_date)}</small>}
                                        </div>
                                        {canEdit && <button type="button" className="icon-btn bg-(--hi-fill)" disabled={busy} onClick={() => completeTask(task)} aria-label={`${t('maintenance.actions.perform')}: ${task.task_name}`}><Check /></button>}
                                    </div>
                                ))}
                            </section>
                        )}

                        <section>
                            <h2>{t('inventory.borrow.history_title')}</h2>
                            <dl className="facts">
                                {history.map((entry) => (
                                    <div key={entry.id}>
                                        <dt>{entry.borrower_display_name || t('inventory.borrow.unknown')}</dt>
                                        <dd>{formatSpan(entry.borrowed_at, entry.returned_at, language)}</dd>
                                    </div>
                                ))}
                                {item.created_at && <div><dt>{t('activity.actions.item_created')}</dt><dd>{formatDateForLanguage(new Date(`${String(item.created_at).replace(' ', 'T').replace(/Z?$/, 'Z')}`), language, { dateStyle: 'medium' })}</dd></div>}
                            </dl>
                        </section>
                    </div>
                </div>

                <div className="item-more">
                    <button type="button" onClick={() => setDialog('qr')}><QrCode />{t('items.qrcode.title')}</button>
                    {canEdit && <button type="button" className="is-danger" onClick={() => setDialog('delete')}><Trash2 />{t('common.delete')}</button>}
                </div>
            </article>

            {zoomed && (
                <button type="button" ref={lightboxRef} className="lightbox" onClick={closeZoom} aria-label={t('common.close')}>
                    <SecureImage src={zoomed} alt={title} />
                </button>
            )}

            <BorrowItemDialog item={dialog === 'lend' ? { ...item, name: title } : null} members={members} currentUserId={user?.id} submitting={busy} onClose={() => !busy && setDialog('')} onSubmit={lend} />
            <ReturnItemDialog item={dialog === 'return' ? { ...item, name: title } : null} submitting={busy} onClose={() => !busy && setDialog('')} onSubmit={giveBack} />
            <ModalDialog isOpen={dialog === 'qr'} title={t('items.qrcode.title')} description={t('items.qrcode.desc')} onClose={() => setDialog('')}>
                <Suspense fallback={<div className="grid place-items-center py-16"><span className="spinner" /></div>}><ItemQRCode itemId={id} /></Suspense>
            </ModalDialog>
            <ConfirmDialog
                isOpen={dialog === 'delete'}
                title={t('inventory.delete_title')}
                description={t('inventory.delete_description')}
                tone="danger"
                confirmLabel={t('common.delete')}
                cancelLabel={t('common.cancel')}
                confirmButtonClassName="btn-danger"
                onClose={() => setDialog('')}
                onConfirm={remove}
                confirming={busy}
            />
            <FloatingToast open={Boolean(toast)} title={toast?.title} description={toast?.description} tone={toast?.tone} onClose={() => setToast(null)} />
        </div>
    );
}
