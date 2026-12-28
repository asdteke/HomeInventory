import React, { useEffect, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ModalDialog from './ModalDialog';

const EMPTY_OPTIONS: any[] = [];

interface BorrowFormDialogProps {
    title: string;
    subtitle?: string;
    submitLabel: string;
    submitting: boolean;
    submitDisabled?: boolean;
    danger?: boolean;
    children: React.ReactNode;
    onClose: () => void;
    onSubmit: (event: React.FormEvent) => void;
}

function BorrowFormDialog({ title, subtitle, submitLabel, submitting, submitDisabled = false, danger = false, children, onClose, onSubmit }: BorrowFormDialogProps) {
    const { t } = useTranslation();
    const formId = useId();
    return (
        <ModalDialog
            isOpen
            title={title}
            description={subtitle}
            onClose={onClose}
            footer={(
                <>
                    <button type="button" onClick={onClose} className="btn-secondary" disabled={submitting}>{t('common.cancel')}</button>
                    <button type="submit" form={formId} className={danger ? 'btn-danger' : 'btn-primary'} disabled={submitting || submitDisabled}>{submitLabel}</button>
                </>
            )}
        >
            <form id={formId} onSubmit={onSubmit} noValidate className="stack">{children}</form>
        </ModalDialog>
    );
}

function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: React.ReactNode }) {
    return (
        <div className="grid gap-1.5">
            <label className="field"><span className="field-label">{label}</span>{children}</label>
            {error && <p className="field-error">{error}</p>}
            {hint && <p className="field-hint">{hint}</p>}
        </div>
    );
}

interface Member {
    id: string | number;
    username: string;
    [key: string]: any;
}

interface Item {
    id: string | number;
    name: string;
    category_icon?: string;
    active_borrow?: {
        role?: 'borrower' | 'lender';
        counterpart_display_name?: string;
        borrower_display_name?: string;
        lender_display_name?: string;
        [key: string]: any;
    };
    [key: string]: any;
}

interface BorrowItemDialogProps {
    item: Item | null | undefined;
    members?: Member[];
    currentUserId?: string | number | null;
    submitting?: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<any> | void;
}

export function BorrowItemDialog({
    item,
    members = EMPTY_OPTIONS,
    currentUserId,
    submitting = false,
    onClose,
    onSubmit
}: BorrowItemDialogProps) {
    const { t } = useTranslation();
    const selectableMembers = members.filter((member) => member.id !== currentUserId);
    const [formData, setFormData] = useState({
        borrower_type: selectableMembers.length > 0 ? 'member' : 'external',
        borrower_user_id: selectableMembers[0]?.id ? String(selectableMembers[0].id) : '',
        borrower_identifier: '',
        borrower_name: '',
        borrower_contact: '',
        due_date: '',
        note: ''
    });

    useEffect(() => {
        if (!item) {
            return;
        }

        const nextSelectableMembers = members.filter((member) => member.id !== currentUserId);
        setFormData({
            borrower_type: nextSelectableMembers.length > 0 ? 'member' : 'external',
            borrower_user_id: nextSelectableMembers[0]?.id ? String(nextSelectableMembers[0].id) : '',
            borrower_identifier: '',
            borrower_name: '',
            borrower_contact: '',
            due_date: '',
            note: ''
        });
    }, [item, members, currentUserId]);

    if (!item) {
        return null;
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await onSubmit({
                ...formData,
                borrower_user_id: formData.borrower_type === 'member' ? formData.borrower_user_id : '',
                borrower_identifier: formData.borrower_type === 'site_member' ? formData.borrower_identifier : '',
                borrower_name: formData.borrower_type === 'external' ? formData.borrower_name : '',
                borrower_contact: formData.borrower_type === 'external' ? formData.borrower_contact : ''
            });
        } catch {
            // Parent already surfaces the error message.
        }
    };

    return (
        <BorrowFormDialog
            title={t('inventory.borrow.dialog_lend_title')}
            subtitle={t('inventory.borrow.dialog_lend_subtitle', { item: item.name }) || ''}
            onClose={onClose}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitLabel={submitting ? t('inventory.borrow.submitting_lend') : t('inventory.borrow.lend')}
        >
            <div role="tablist" aria-label={t('inventory.borrow.borrower_member')} className="segmented w-full">
                {(['member', 'site_member', 'external'] as const).map((type) => (
                    <button
                        key={type}
                        type="button"
                        role="tab"
                        aria-selected={formData.borrower_type === type}
                        className="disabled:opacity-40"
                        disabled={type === 'member' && selectableMembers.length === 0}
                        onClick={() => setFormData((prev) => ({ ...prev, borrower_type: type }))}
                    >
                        {t(`inventory.borrow.${type}`)}
                    </button>
                ))}
            </div>

            {formData.borrower_type === 'member' ? (
                <Field label={t('inventory.borrow.borrower_member')} error={selectableMembers.length === 0 ? t('inventory.borrow.no_members') : undefined}>
                    <select
                        value={formData.borrower_user_id}
                        onChange={(event) => setFormData((prev) => ({ ...prev, borrower_user_id: event.target.value }))}
                        className="input-field"
                        required
                    >
                        <option value="">{t('common.select')}</option>
                        {selectableMembers.map((member) => (
                            <option key={member.id} value={member.id}>
                                {member.username}
                            </option>
                        ))}
                    </select>
                </Field>
            ) : formData.borrower_type === 'site_member' ? (
                <Field label={t('inventory.borrow.site_member_identifier')} hint={t('inventory.borrow.site_member_privacy_hint')}>
                    <input
                        type="text"
                        value={formData.borrower_identifier}
                        onChange={(event) => setFormData((prev) => ({ ...prev, borrower_identifier: event.target.value }))}
                        className="input-field"
                        placeholder={t('inventory.borrow.site_member_identifier_placeholder') || ''}
                        autoCapitalize="none"
                        autoComplete="off"
                        spellCheck={false}
                        required
                    />
                </Field>
            ) : (
                <>
                    <Field label={t('inventory.borrow.borrower_name')}>
                        <input
                            type="text"
                            value={formData.borrower_name}
                            onChange={(event) => setFormData((prev) => ({ ...prev, borrower_name: event.target.value }))}
                            className="input-field"
                            placeholder={t('inventory.borrow.borrower_name_placeholder') || ''}
                            required
                        />
                    </Field>
                    <Field label={t('inventory.borrow.borrower_contact')}>
                        <input
                            type="text"
                            value={formData.borrower_contact}
                            onChange={(event) => setFormData((prev) => ({ ...prev, borrower_contact: event.target.value }))}
                            className="input-field"
                            placeholder={t('inventory.borrow.borrower_contact_placeholder') || ''}
                        />
                    </Field>
                    <p className="field-hint">
                        {t('inventory.borrow.external_privacy_hint')}
                    </p>
                </>
            )}

            <Field label={t('inventory.borrow.due_date')}>
                <input
                    type="date"
                    value={formData.due_date}
                    onChange={(event) => setFormData((prev) => ({ ...prev, due_date: event.target.value }))}
                    className="input-field"
                />
            </Field>

            <Field label={t('inventory.borrow.note')}>
                <textarea
                    value={formData.note}
                    onChange={(event) => setFormData((prev) => ({ ...prev, note: event.target.value }))}
                    className="input-field"
                    placeholder={t('inventory.borrow.note_placeholder') || ''}
                />
            </Field>
        </BorrowFormDialog>
    );
}

interface ReturnDialogProps {
    itemName: string;
    borrowerReturn: boolean;
    counterpart: string;
    submitting: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<any> | void;
}

function ReturnDialog({ itemName, borrowerReturn, counterpart, submitting, onClose, onSubmit }: ReturnDialogProps) {
    const { t } = useTranslation();
    const [returnNote, setReturnNote] = useState('');
    const side = borrowerReturn ? 'borrower' : 'lender';

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await onSubmit({ return_note: returnNote });
        } catch {
            // Parent already surfaces the error message.
        }
    };

    return (
        <BorrowFormDialog
            title={t(`borrow_requests.dialogs.return_title_${side}`)}
            subtitle={t(`borrow_requests.dialogs.return_subtitle_${side}`, { item: itemName })}
            onClose={onClose}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitLabel={t(submitting ? 'borrow_requests.dialogs.return_submitting' : borrowerReturn ? 'borrow_requests.actions.mark_delivered' : 'borrow_requests.actions.mark_received')}
        >
            <p>{t(`borrow_requests.dialogs.return_target_${side}`, { name: counterpart })}</p>
            <Field label={t(`borrow_requests.dialogs.return_note_${side}`)}>
            <textarea
                value={returnNote}
                onChange={(event) => setReturnNote(event.target.value)}
                className="input-field"
                placeholder={t(`borrow_requests.dialogs.return_note_placeholder_${side}`)}
            />
            </Field>
        </BorrowFormDialog>
    );
}

interface ReturnItemDialogProps {
    item: Item | null | undefined;
    submitting?: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<any> | void;
}

export function ReturnItemDialog({ item, submitting = false, onClose, onSubmit }: ReturnItemDialogProps) {
    const { t } = useTranslation();
    if (!item) return null;
    const borrow = item.active_borrow || {};
    const borrowerReturn = borrow.role === 'borrower';
    return (
        <ReturnDialog
            itemName={item.name}
            borrowerReturn={borrowerReturn}
            counterpart={(borrowerReturn
                ? borrow.counterpart_display_name || borrow.lender_display_name
                : borrow.borrower_display_name || borrow.counterpart_display_name) || t('inventory.borrow.unknown')}
            submitting={submitting}
            onClose={onClose}
            onSubmit={onSubmit}
        />
    );
}

interface BorrowOfferDialogProps {
    isOpen?: boolean;
    item?: Item | null;
    items?: Item[];
    submitting?: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<any> | void;
}

export function BorrowOfferDialog({
    isOpen = false,
    item = null,
    items = EMPTY_OPTIONS,
    submitting = false,
    onClose,
    onSubmit
}: BorrowOfferDialogProps) {
    const { t } = useTranslation();
    const hasSelectableItems = Boolean(item) || items.length > 0;
    const [formData, setFormData] = useState({
        item_id: item?.id ? String(item.id) : '',
        recipient_identifier: '',
        due_date: '',
        note: ''
    });

    useEffect(() => {
        setFormData({
            item_id: item?.id ? String(item.id) : (items[0]?.id ? String(items[0].id) : ''),
            recipient_identifier: '',
            due_date: '',
            note: ''
        });
    }, [item, items, isOpen]);

    if (!isOpen) {
        return null;
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await onSubmit({
                direction: 'offer',
                ...formData
            });
        } catch {
            // Parent already handles the error.
        }
    };

    return (
        <BorrowFormDialog
            title={t('borrow_requests.dialogs.offer_title')}
            subtitle={item
                ? t('borrow_requests.dialogs.offer_subtitle_item', { item: item.name }) || ''
                : t('borrow_requests.dialogs.offer_subtitle_general') || ''}
            onClose={onClose}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitLabel={submitting ? t('borrow_requests.dialogs.offer_submitting') : t('borrow_requests.actions.send_offer')}
            submitDisabled={!hasSelectableItems}
        >
            {!item && (
                <Field label={t('borrow_requests.dialogs.item_label')} error={!hasSelectableItems ? t('borrow_requests.dialogs.no_available_items') : undefined}>
                    <select
                        value={formData.item_id}
                        onChange={(event) => setFormData((prev) => ({ ...prev, item_id: event.target.value }))}
                        className="input-field"
                        required={hasSelectableItems}
                    >
                        <option value="">{t('borrow_requests.dialogs.item_placeholder')}</option>
                        {items.map((entry) => (
                            <option key={entry.id} value={entry.id}>
                                {entry.name}
                            </option>
                        ))}
                    </select>
                </Field>
            )}

            <Field label={t('borrow_requests.dialogs.target_label')} hint={t('borrow_requests.dialogs.target_help')}>
                <input
                    type="text"
                    value={formData.recipient_identifier}
                    onChange={(event) => setFormData((prev) => ({ ...prev, recipient_identifier: event.target.value }))}
                    className="input-field"
                    placeholder={t('borrow_requests.dialogs.target_placeholder') || ''}
                    required
                />
            </Field>

            <Field label={t('inventory.borrow.due_date')}>
                <input
                    type="date"
                    value={formData.due_date}
                    onChange={(event) => setFormData((prev) => ({ ...prev, due_date: event.target.value }))}
                    className="input-field"
                />
            </Field>

            <Field label={t('inventory.borrow.note')}>
                <textarea
                    value={formData.note}
                    onChange={(event) => setFormData((prev) => ({ ...prev, note: event.target.value }))}
                    className="input-field"
                    placeholder={t('borrow_requests.dialogs.offer_note_placeholder') || ''}
                />
            </Field>
        </BorrowFormDialog>
    );
}

interface BorrowRequestCreateDialogProps {
    isOpen?: boolean;
    submitting?: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<any> | void;
}

export function BorrowRequestCreateDialog({
    isOpen = false,
    submitting = false,
    onClose,
    onSubmit
}: BorrowRequestCreateDialogProps) {
    const { t } = useTranslation();
    const [formData, setFormData] = useState({
        recipient_identifier: '',
        requested_item_label: '',
        due_date: '',
        note: ''
    });

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        setFormData({
            recipient_identifier: '',
            requested_item_label: '',
            due_date: '',
            note: ''
        });
    }, [isOpen]);

    if (!isOpen) {
        return null;
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await onSubmit({
                direction: 'request',
                ...formData
            });
        } catch {
            // Parent already handles the error.
        }
    };

    return (
        <BorrowFormDialog
            title={t('borrow_requests.dialogs.request_title')}
            subtitle={t('borrow_requests.dialogs.request_subtitle') || ''}
            onClose={onClose}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitLabel={submitting ? t('borrow_requests.dialogs.request_submitting') : t('borrow_requests.actions.send_request')}
        >
            <Field label={t('borrow_requests.dialogs.target_label')}>
                <input
                    type="text"
                    value={formData.recipient_identifier}
                    onChange={(event) => setFormData((prev) => ({ ...prev, recipient_identifier: event.target.value }))}
                    className="input-field"
                    placeholder={t('borrow_requests.dialogs.target_placeholder') || ''}
                    required
                />
            </Field>

            <Field label={t('borrow_requests.dialogs.requested_item_label')}>
                <input
                    type="text"
                    value={formData.requested_item_label}
                    onChange={(event) => setFormData((prev) => ({ ...prev, requested_item_label: event.target.value }))}
                    className="input-field"
                    placeholder={t('borrow_requests.dialogs.requested_item_placeholder') || ''}
                    required
                />
            </Field>

            <Field label={t('inventory.borrow.due_date')}>
                <input
                    type="date"
                    value={formData.due_date}
                    onChange={(event) => setFormData((prev) => ({ ...prev, due_date: event.target.value }))}
                    className="input-field"
                />
            </Field>

            <Field label={t('inventory.borrow.note')}>
                <textarea
                    value={formData.note}
                    onChange={(event) => setFormData((prev) => ({ ...prev, note: event.target.value }))}
                    className="input-field"
                    placeholder={t('borrow_requests.dialogs.request_note_placeholder') || ''}
                />
            </Field>
        </BorrowFormDialog>
    );
}

interface FulfillBorrowRequestDialogProps {
    request: any;
    items?: Item[];
    submitting?: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<any> | void;
}

export function FulfillBorrowRequestDialog({
    request = null,
    items = EMPTY_OPTIONS,
    submitting = false,
    onClose,
    onSubmit
}: FulfillBorrowRequestDialogProps) {
    const { t } = useTranslation();
    const [itemId, setItemId] = useState('');
    const [dueDate, setDueDate] = useState('');

    useEffect(() => {
        setItemId(items[0]?.id ? String(items[0].id) : '');
        setDueDate('');
    }, [items, request]);

    if (!request) {
        return null;
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await onSubmit({
                item_id: itemId,
                due_date: dueDate || undefined
            });
        } catch {
            // Parent already handles the error.
        }
    };

    return (
        <BorrowFormDialog
            title={t('borrow_requests.dialogs.fulfill_title')}
            subtitle={t('borrow_requests.dialogs.fulfill_subtitle', { item: request.requested_item_label }) || ''}
            onClose={onClose}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitLabel={submitting ? t('borrow_requests.dialogs.fulfill_submitting') : t('borrow_requests.actions.fulfill_request')}
            submitDisabled={items.length === 0}
        >
            <p>{t('borrow_requests.dialogs.fulfill_target', { name: request.counterparty_display_name })}</p>

            <Field label={t('borrow_requests.dialogs.item_label')} error={items.length === 0 ? t('borrow_requests.dialogs.no_available_items') : undefined}>
                <select
                    value={itemId}
                    onChange={(event) => setItemId(event.target.value)}
                    className="input-field"
                    required
                >
                    <option value="">{t('borrow_requests.dialogs.item_placeholder')}</option>
                    {items.map((entry) => (
                        <option key={entry.id} value={entry.id}>
                            {entry.name}
                        </option>
                    ))}
                </select>
            </Field>

            <Field label={t('borrow_requests.dialogs.due_date_label')}>
                <input
                    type="date"
                    value={dueDate}
                    onChange={(event) => setDueDate(event.target.value)}
                    className="input-field"
                />
            </Field>
        </BorrowFormDialog>
    );
}

interface ReturnBorrowRecordDialogProps {
    borrow: any;
    submitting?: boolean;
    onClose: () => void;
    onSubmit: (data: any) => Promise<any> | void;
}

export function ReturnBorrowRecordDialog({ borrow = null, submitting = false, onClose, onSubmit }: ReturnBorrowRecordDialogProps) {
    if (!borrow) return null;
    return (
        <ReturnDialog
            key={borrow.id}
            itemName={borrow.item?.name || ''}
            borrowerReturn={borrow.role === 'borrower'}
            counterpart={borrow.counterpart_display_name}
            submitting={submitting}
            onClose={onClose}
            onSubmit={onSubmit}
        />
    );
}

interface RejectBorrowRequestDialogProps {
    request: any;
    submitting?: boolean;
    onClose: () => void;
    onSubmit: (payload: { reason: string }) => Promise<any> | void;
}

export function RejectBorrowRequestDialog({
    request = null,
    submitting = false,
    onClose,
    onSubmit
}: RejectBorrowRequestDialogProps) {
    const { t } = useTranslation();
    const [reason, setReason] = useState('rejected');

    useEffect(() => {
        setReason('rejected');
    }, [request]);

    if (!request) {
        return null;
    }

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        try {
            await onSubmit({ reason });
        } catch {
            // Parent handles the error.
        }
    };

    return (
        <BorrowFormDialog
            title={t('borrow_requests.dialogs.reject_title')}
            subtitle={t('borrow_requests.dialogs.reject_subtitle', {
                item: request.item?.name || request.requested_item_label || '',
                defaultValue: '"{{item}}" talebini reddetmek üzeresiniz.'
            }) || ''}
            onClose={onClose}
            onSubmit={handleSubmit}
            submitting={submitting}
            submitLabel={submitting ? t('borrow_requests.dialogs.reject_submitting') : t('borrow_requests.actions.reject')}
            danger
        >
            <p>{t('borrow_requests.dialogs.reject_target', { name: request.counterparty_display_name })}</p>

            <fieldset>
                <legend className="field-label mb-1">{t('borrow_requests.dialogs.reject_reason_label')}</legend>
                {['rejected', 'not_available', 'blocked'].map((option) => (
                    <label key={option} className="reason">
                        <input type="radio" name="rejectReason" value={option} checked={reason === option} onChange={() => setReason(option)} className="check rounded-full!" />
                        {t(`borrow_requests.reasons.${option}`)}
                    </label>
                ))}
            </fieldset>
        </BorrowFormDialog>
    );
}
