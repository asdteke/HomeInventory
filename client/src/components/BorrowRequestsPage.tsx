import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { RotateCw, Send } from 'lucide-react';
import {
    BorrowRequestCreateDialog,
    FulfillBorrowRequestDialog,
    ReturnBorrowRecordDialog,
    RejectBorrowRequestDialog
} from './BorrowDialogs';
import FloatingToast from './FloatingToast';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { EmptyState, LoadingState, NoticeBanner } from './ProductUI';
import { useItemMap } from '../hooks/useItemMap';
import { useListMotion } from '../hooks/useListMotion';
import { fetchWithCache, getCachedData, hasCache, invalidateCache } from '../utils/apiCache';
import { formatBorrowDate, isBorrowOverdue } from '../utils/borrowFormatting';
import {
    ACTION_REQUEST_TIMEOUT_MS,
    createRequestConfig,
    getRequestErrorMessage,
    isRequestCanceled
} from '../utils/httpRequests';
import { formatRelativeDay } from '../utils/relativeDay';

const BORROW_REQUESTS_CACHE_URL = '/api/borrow-requests';
const ITEM_CACHE_PATTERN = /^\/api\/items/;
const NOTICES_URL = '/api/notifications';

function getTranslatedActionErrorMessage(error: any, t: any) {
    const fallback = t('borrow_requests.messages.action_error');
    const errorCode = String(error?.response?.data?.code || '').trim();
    if (errorCode) {
        const translated = t(`borrow_requests.messages.errors.${errorCode}`, { defaultValue: '' });
        if (translated) {
            return translated;
        }
    }

    const rawMessage = getRequestErrorMessage(error, fallback);

    if (/aktif ödünç kaydı bulunamadı|active borrow/i.test(String(rawMessage || ''))) {
        return t('borrow_requests.messages.active_borrow_not_found');
    }

    return rawMessage || fallback;
}

interface BorrowLineProps {
    item?: any;
    title: string;
    who: string;
    due?: string;
    overdue?: boolean;
    status?: string;
    notes: Array<string | false | null | undefined>;
    actions?: ReactNode;
}

/** Ödünç kaydı da istek de aynı satırla çizilir; düğmeler metnin altında durur. */
function BorrowLine({ item, title, who, due, overdue = false, status, notes, actions }: BorrowLineProps) {
    const { i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language;
    const linked = useItemMap().get(Number(item?.id));
    const photo = <ItemThumb className="is-small" src={linked?.thumbnail_path} icon={linked?.category_icon || item?.category_icon} heroId={linked?.id} />;
    return (
        <article className="line borrow-line">
            {linked ? <PageLink to={`/items/${linked.id}`} heroId={linked.id} aria-label={title}>{photo}</PageLink> : photo}
            <div className="line-copy">
                <strong>{title}</strong>
                <small>{who}</small>
            </div>
            <div className="borrow-end">
                {due && <span className={`line-side ${overdue ? 'is-warn' : ''}`} title={formatBorrowDate(due, language)}>{formatRelativeDay(due, language)}</span>}
                {status && <span className="line-side">{status}</span>}
            </div>
            {(notes.some(Boolean) || actions) && (
                <div className="borrow-more">
                    {notes.filter(Boolean).map((note) => <p key={String(note)}>{note}</p>)}
                    {actions && <div className="borrow-acts">{actions}</div>}
                </div>
            )}
        </article>
    );
}

export default function BorrowRequestsPage() {
    const { t, i18n } = useTranslation();
    const isMountedRef = useRef(true);
    const overviewAbortRef = useRef<AbortController | null>(null);
    const overviewRequestIdRef = useRef(0);

    // Initialize states from SWR cache
    const [requests, setRequests] = useState<any[]>(() => getCachedData(BORROW_REQUESTS_CACHE_URL)?.requests || []);
    const [activeBorrows, setActiveBorrows] = useState<any[]>(() => getCachedData(BORROW_REQUESTS_CACHE_URL)?.activeBorrows || []);
    const [availableItems, setAvailableItems] = useState<any[]>(() => getCachedData(BORROW_REQUESTS_CACHE_URL)?.availableItems || []);

    const isInitiallyLoaded = hasCache(BORROW_REQUESTS_CACHE_URL);
    const [loading, setLoading] = useState(!isInitiallyLoaded);
    const [refreshing, setRefreshing] = useState(false);
    const [backendReady, setBackendReady] = useState(true);
    const [actionError, setActionError] = useState('');
    const [requestDialogOpen, setRequestDialogOpen] = useState(false);
    const [fulfillRequest, setFulfillRequest] = useState<any | null>(null);
    const [rejectRequest, setRejectRequest] = useState<any | null>(null);
    const [returnBorrow, setReturnBorrow] = useState<any | null>(null);
    const [submitting, setSubmitting] = useState(false);

    const incomingRequests = useMemo(
        () => requests.filter((request) => request.viewer_role === 'recipient'),
        [requests]
    );
    const outgoingRequests = useMemo(
        () => requests.filter((request) => request.viewer_role === 'initiator'),
        [requests]
    );
    const orderedBorrows = useMemo(
        () => [...activeBorrows].sort((left, right) => Number(left.role !== 'borrower') - Number(right.role !== 'borrower')),
        [activeBorrows]
    );

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
            overviewAbortRef.current?.abort();
        };
    }, []);

    const fetchOverview = async ({ silent = false } = {}) => {
        overviewAbortRef.current?.abort();
        const controller = new AbortController();
        overviewAbortRef.current = controller;
        const requestId = ++overviewRequestIdRef.current;

        if (silent) {
            setRefreshing(true);
        } else {
            if (!hasCache(BORROW_REQUESTS_CACHE_URL)) {
                setLoading(true);
            }
        }

        try {
            await fetchWithCache(BORROW_REQUESTS_CACHE_URL, (data) => {
                if (!isMountedRef.current || overviewRequestIdRef.current !== requestId) {
                    return;
                }

                setRequests(data.requests || []);
                setActiveBorrows(data.activeBorrows || []);
                setAvailableItems(data.availableItems || []);
                setBackendReady(true);
            });
        } catch (error) {
            if (isRequestCanceled(error) || !isMountedRef.current || overviewRequestIdRef.current !== requestId) {
                return;
            }

            console.error(error);
            setBackendReady(false);
            setRequests([]);
            setActiveBorrows([]);
            setAvailableItems([]);
        } finally {
            if (!isMountedRef.current || overviewRequestIdRef.current !== requestId) {
                return;
            }

            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchOverview();
    }, []);

    const runAction = async (task: () => Promise<void>) => {
        setSubmitting(true);
        setActionError('');
        try {
            await task();
            invalidateCache(BORROW_REQUESTS_CACHE_URL);
            invalidateCache(ITEM_CACHE_PATTERN);
            invalidateCache(NOTICES_URL);
            await fetchOverview({ silent: true });
        } finally {
            if (isMountedRef.current) {
                setSubmitting(false);
            }
        }
    };

    const handleRequestSubmit = async (payload: any) => {
        try {
            await runAction(async () => {
                await axios.post(
                    '/api/borrow-requests',
                    payload,
                    createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS })
                );
            });
            if (isMountedRef.current) {
                setRequestDialogOpen(false);
            }
        } catch (error) {
            if (isMountedRef.current) {
                setActionError(getTranslatedActionErrorMessage(error, t));
            }
            throw error;
        }
    };

    const handleAccept = async (request: any) => {
        if (request.needs_item_selection) {
            setFulfillRequest(request);
            return;
        }

        try {
            await runAction(async () => {
                await axios.post(
                    `/api/borrow-requests/${request.id}/accept`,
                    undefined,
                    createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS })
                );
            });
        } catch (error) {
            if (isMountedRef.current) {
                setActionError(getTranslatedActionErrorMessage(error, t));
            }
        }
    };

    const handleFulfillSubmit = async (payload: any) => {
        if (!fulfillRequest) {
            return;
        }

        try {
            await runAction(async () => {
                await axios.post(
                    `/api/borrow-requests/${fulfillRequest.id}/accept`,
                    payload,
                    createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS })
                );
            });
            if (isMountedRef.current) {
                setFulfillRequest(null);
            }
        } catch (error) {
            if (isMountedRef.current) {
                setActionError(getTranslatedActionErrorMessage(error, t));
            }
            throw error;
        }
    };

    const handleReject = (request: any) => {
        setRejectRequest(request);
    };

    const handleRejectSubmit = async (payload: { reason: string }) => {
        if (!rejectRequest) {
            return;
        }

        try {
            await runAction(async () => {
                await axios.post(
                    `/api/borrow-requests/${rejectRequest.id}/reject`,
                    payload,
                    createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS })
                );
            });
            if (isMountedRef.current) {
                setRejectRequest(null);
            }
        } catch (error) {
            if (isMountedRef.current) {
                setActionError(getTranslatedActionErrorMessage(error, t));
            }
            throw error;
        }
    };

    const handleCancel = async (request: any) => {
        try {
            await runAction(async () => {
                await axios.post(
                    `/api/borrow-requests/${request.id}/cancel`,
                    undefined,
                    createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS })
                );
            });
        } catch (error) {
            if (isMountedRef.current) {
                setActionError(getTranslatedActionErrorMessage(error, t));
            }
        }
    };

    const handleReturnSubmit = async (payload: any) => {
        if (!returnBorrow) {
            return;
        }

        const returnedBorrowId = returnBorrow.id;
        try {
            await runAction(async () => {
                const response = await axios.post(
                    `/api/borrow-requests/active-borrows/${returnBorrow.id}/return`,
                    payload,
                    createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS })
                );
                if (isMountedRef.current) {
                    const updatedBorrow = response.data?.borrow;
                    if (updatedBorrow?.returned_at) {
                        setActiveBorrows((currentBorrows) => currentBorrows.filter((borrow) => borrow.id !== returnedBorrowId));
                        setRequests((currentRequests) => currentRequests.map((request) => (
                            request.borrow?.id === returnedBorrowId
                                ? { ...request, borrow: { ...request.borrow, returned_at: updatedBorrow.returned_at } }
                                : request
                        )));
                    } else if (updatedBorrow) {
                        setActiveBorrows((currentBorrows) => currentBorrows.map((borrow) => (
                            borrow.id === returnedBorrowId ? updatedBorrow : borrow
                        )));
                    }
                }
            });
            if (isMountedRef.current) {
                setReturnBorrow(null);
            }
        } catch (error) {
            if (isMountedRef.current) {
                setActionError(getTranslatedActionErrorMessage(error, t));
            }
            throw error;
        }
    };

    const listRef = useListMotion<HTMLDivElement>([orderedBorrows, incomingRequests, outgoingRequests].map((list) => list.map((entry) => entry.id)).join('|'));

    if (loading) return <LoadingState title={t('common.loading')} />;

    const language = i18n.resolvedLanguage || i18n.language;
    const requestLine = (request: any) => {
        const status = request.borrow?.returned_at ? 'returned' : request.status;
        const actionable = request.can_accept || request.can_reject || request.can_cancel;
        return (
            <div key={request.id} data-move={`r${request.id}`}>
                <BorrowLine
                    item={request.item}
                    title={request.item?.name || request.requested_item_label || t('borrow_requests.labels.unspecified_item')}
                    who={`${t(request.direction === 'offer' ? 'borrow_requests.labels.offer' : 'borrow_requests.labels.request')}, ${request.counterparty_display_name}, ${formatBorrowDate(request.created_at, language)}`}
                    status={t(`borrow_requests.status.${status}`)}
                    notes={[
                        request.note,
                        request.due_date && t('borrow_requests.labels.due_date', { date: formatBorrowDate(request.due_date, language) }),
                        request.borrow && (request.borrow.returned_at
                            ? t('borrow_requests.labels.returned_on', { date: formatBorrowDate(request.borrow.returned_at, language) })
                            : t('borrow_requests.labels.borrow_started', { date: formatBorrowDate(request.borrow.borrowed_at, language) })),
                        request.recipient_hint && request.viewer_role === 'initiator' && request.status === 'pending' && t('borrow_requests.labels.waiting_delivery')
                    ]}
                    actions={actionable && (
                        <>
                            {request.can_accept && <button type="button" className="btn-primary btn-sm" disabled={submitting} onClick={() => handleAccept(request)}>{t(request.needs_item_selection ? 'borrow_requests.actions.fulfill_request' : 'borrow_requests.actions.accept')}</button>}
                            {request.can_reject && <button type="button" className="btn-secondary btn-sm" disabled={submitting} onClick={() => handleReject(request)}>{t('borrow_requests.actions.reject')}</button>}
                            {request.can_cancel && <button type="button" className="btn-secondary btn-sm" disabled={submitting} onClick={() => handleCancel(request)}>{t('borrow_requests.actions.cancel')}</button>}
                        </>
                    )}
                />
            </div>
        );
    };
    const borrowLine = (borrow: any) => {
        const mine = borrow.role === 'borrower';
        return (
            <div key={borrow.id} data-move={`b${borrow.id}`}>
                <BorrowLine
                    item={borrow.item}
                    title={borrow.item?.name || t('borrow_requests.labels.unspecified_item')}
                    who={`${t(mine ? 'borrow_requests.active.borrowed_from' : 'borrow_requests.active.lent_to', { name: borrow.counterpart_display_name })}, ${formatBorrowDate(borrow.borrowed_at, language)}`}
                    due={borrow.due_date}
                    overdue={isBorrowOverdue(borrow)}
                    status={borrow.return_requested_at ? t('borrow_requests.status.return_pending') : undefined}
                    notes={[
                        borrow.note,
                        borrow.return_requested_at && (mine
                            ? t('borrow_requests.active.return_pending_borrower')
                            : t('borrow_requests.active.return_pending_lender', { name: borrow.borrower_display_name || borrow.counterpart_display_name }))
                    ]}
                    actions={borrow.can_mark_returned && <button type="button" className="btn-secondary btn-sm" disabled={submitting} onClick={() => setReturnBorrow(borrow)}>{t(mine ? 'borrow_requests.actions.mark_delivered' : 'borrow_requests.actions.mark_received')}</button>}
                />
            </div>
        );
    };
    const nothing = activeBorrows.length + requests.length === 0;

    return (
        <div ref={listRef} aria-busy={refreshing}>
            <header className="title-row clear-top">
                <h1 className="page-title-lg truncate">{t('navigation.borrow_requests')}</h1>
                <div className="flex flex-none items-center gap-1">
                    <button type="button" className="btn-secondary title-act" onClick={() => setRequestDialogOpen(true)} disabled={!backendReady} aria-label={t('borrow_requests.actions.send_request')}><Send /><span>{t('borrow_requests.actions.send_request')}</span></button>
                    <button type="button" className="icon-btn h-11! w-11!" onClick={() => fetchOverview({ silent: true })} disabled={refreshing} aria-label={t('common.refresh')}><RotateCw className={refreshing ? 'animate-spin' : ''} /></button>
                </div>
            </header>

            {!backendReady && <NoticeBanner className="mt-5" tone="warning" title={t('borrow_requests.messages.load_error')} action={<button type="button" className="btn-ghost btn-sm" onClick={() => fetchOverview({ silent: true })}>{t('common.retry')}</button>} />}

            {backendReady && nothing && (
                <EmptyState
                    title={t('borrow_requests.active.empty_title')}
                    description={t('borrow_requests.active.empty_description')}
                    actions={<PageLink to="/items" className="btn-secondary">{t('borrow_requests.actions.open_inventory')}</PageLink>}
                />
            )}
            {backendReady && !nothing && (
                <>
                    <section aria-labelledby="borrow-active">
                        <div className="heading-row is-first"><h2 id="borrow-active">{t('borrow_requests.active.title')}</h2></div>
                        {orderedBorrows.length > 0 ? <div className="lines">{orderedBorrows.map(borrowLine)}</div> : <p className="quiet">{t('borrow_requests.active.empty')}</p>}
                    </section>
                    <div className="borrow-requests">
                        <section aria-labelledby="borrow-incoming">
                            <div className="heading-row"><h2 id="borrow-incoming">{t('borrow_requests.incoming_title')}</h2></div>
                            {incomingRequests.length > 0 ? <div className="lines is-single">{incomingRequests.map(requestLine)}</div> : <p className="quiet">{t('borrow_requests.incoming_empty_title')}</p>}
                        </section>
                        <section aria-labelledby="borrow-outgoing">
                            <div className="heading-row"><h2 id="borrow-outgoing">{t('borrow_requests.outgoing_title')}</h2></div>
                            {outgoingRequests.length > 0 ? <div className="lines is-single">{outgoingRequests.map(requestLine)}</div> : <p className="quiet">{t('borrow_requests.outgoing_empty_title')}</p>}
                        </section>
                    </div>
                </>
            )}

            <BorrowRequestCreateDialog
                isOpen={requestDialogOpen}
                submitting={submitting}
                onClose={() => !submitting && setRequestDialogOpen(false)}
                onSubmit={handleRequestSubmit}
            />
            <FulfillBorrowRequestDialog
                request={fulfillRequest}
                items={availableItems}
                submitting={submitting}
                onClose={() => !submitting && setFulfillRequest(null)}
                onSubmit={handleFulfillSubmit}
            />
            <ReturnBorrowRecordDialog
                borrow={returnBorrow}
                submitting={submitting}
                onClose={() => !submitting && setReturnBorrow(null)}
                onSubmit={handleReturnSubmit}
            />
            <RejectBorrowRequestDialog
                request={rejectRequest}
                submitting={submitting}
                onClose={() => !submitting && setRejectRequest(null)}
                onSubmit={handleRejectSubmit}
            />
            <FloatingToast open={Boolean(actionError)} title={t('borrow_requests.messages.action_error')} description={actionError} tone="danger" duration={0} onClose={() => setActionError('')} />
        </div>
    );
}
