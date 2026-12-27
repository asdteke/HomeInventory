import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import ModalDialog from './ModalDialog';
import PhotoField from './PhotoField';
import { PremiumCheckbox } from './PremiumCheckbox';
import CreatableLocationSelect from './CreatableLocationSelect';
import { getRoomPresentation } from '../utils/roomDisplay';

export interface BoxRecord {
    id: number;
    name: string;
    code: string;
    note?: string | null;
    room_id?: number | null;
    room_name?: string | null;
    location_id?: number | null;
    location_name?: string | null;
    location_is_public?: boolean | number;
    photo_path?: string | null;
    thumbnail_path?: string | null;
    archived?: boolean;
    updated_at?: string;
    item_count?: number;
    total_item_count?: number;
    visible_item_count?: number;
    hidden_item_count?: number;
    is_public?: boolean | number;
    can_manage?: boolean;
    can_edit?: boolean;
    can_archive?: boolean;
    can_delete?: boolean;
    created_by_current_user?: boolean;
}

interface BoxEditorDialogProps {
    open: boolean;
    box?: BoxRecord | null;
    boxes: BoxRecord[];
    rooms: any[];
    locations: any[];
    saving: boolean;
    onClose: () => void;
    onSave: (payload: FormData) => Promise<void>;
    onLocationCreated: (location: any) => void;
    onError: (message: string) => void;
}

const EMPTY_FORM = {
    name: '',
    code: '',
    note: '',
    room_id: '',
    location_id: '',
    is_public: true
};

function normalizeCode(value: string) {
    return value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleUpperCase('en-US')
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 24);
}

function isLocationPublic(location: any) {
    return location?.is_public === undefined ? true : Boolean(location.is_public);
}

function suggestCode(name: string, boxes: BoxRecord[], editingId?: number) {
    const words = name
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleUpperCase('en-US')
        .replace(/[^A-Z0-9]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    const seed = normalizeCode(words.length > 1
        ? words.map((word) => word[0]).join('').slice(0, 5)
        : (words[0] || 'BOX').slice(0, 6)) || 'BOX';
    const used = new Set(boxes.filter((candidate) => candidate.id !== editingId).map((candidate) => candidate.code));
    if (!used.has(seed)) return seed;
    for (let index = 2; index < 1000; index += 1) {
        const suffix = `-${index}`;
        const candidate = `${seed.slice(0, 24 - suffix.length)}${suffix}`;
        if (!used.has(candidate)) return candidate;
    }
    return `${seed.slice(0, 17)}-${Date.now().toString().slice(-6)}`;
}

export default function BoxEditorDialog({
    open,
    box,
    boxes,
    rooms,
    locations,
    saving,
    onClose,
    onSave,
    onLocationCreated,
    onError
}: BoxEditorDialogProps) {
    const { t, i18n } = useTranslation();
    const currentLanguage = i18n.resolvedLanguage || i18n.language;
    const [form, setForm] = useState(EMPTY_FORM);
    const [codeEdited, setCodeEdited] = useState(false);
    const [photo, setPhoto] = useState<File | null>(null);
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);
    const [removePhoto, setRemovePhoto] = useState(false);
    const [locationPrivacyNotice, setLocationPrivacyNotice] = useState(false);
    const [shareConfirmed, setShareConfirmed] = useState(false);

    useEffect(() => {
        if (!open) return;
        const boxIsPublic = box?.is_public === undefined ? true : Boolean(box.is_public);
        const selectedLocation = locations.find((location) => (
            String(location.id) === String(box?.location_id || '')
        ));
        const shouldClearPrivateLocation = Boolean(
            boxIsPublic && selectedLocation && !isLocationPublic(selectedLocation)
        );
        setForm({
            name: box?.name || '',
            code: box?.code || '',
            note: box?.note || '',
            room_id: box?.room_id ? String(box.room_id) : '',
            location_id: box?.location_id && !shouldClearPrivateLocation ? String(box.location_id) : '',
            is_public: boxIsPublic
        });
        setCodeEdited(Boolean(box));
        setPhoto(null);
        setPhotoPreview((current) => {
            if (current) URL.revokeObjectURL(current);
            return null;
        });
        setRemovePhoto(false);
        setLocationPrivacyNotice(shouldClearPrivateLocation);
        setShareConfirmed(false);
    }, [box, open]);

    useEffect(() => () => {
        if (photoPreview) URL.revokeObjectURL(photoPreview);
    }, [photoPreview]);

    const availableLocations = useMemo(() => (
        form.room_id
            ? locations.filter((location) => (
                String(location.room_id || '') === form.room_id
                && (!form.is_public || isLocationPublic(location))
            ))
            : []
    ), [form.is_public, form.room_id, locations]);

    const selectPhoto = (file?: File | null) => {
        if (!file) return;
        setPhoto(file);
        setRemovePhoto(false);
        setPhotoPreview((current) => {
            if (current) URL.revokeObjectURL(current);
            return URL.createObjectURL(file);
        });
    };

    const clearPhoto = () => {
        setPhoto(null);
        setPhotoPreview((current) => {
            if (current) URL.revokeObjectURL(current);
            return null;
        });
        setRemovePhoto(Boolean(box?.photo_path));
    };

    const submit = async (event: React.FormEvent) => {
        event.preventDefault();
        const isSharingPrivateBox = Boolean(
            box
            && box.is_public !== undefined
            && !Boolean(box.is_public)
            && form.is_public
        );
        if (!form.name.trim() || !form.code.trim() || saving || (isSharingPrivateBox && !shareConfirmed)) return;
        const payload = new FormData();
        Object.entries(form).forEach(([key, value]) => payload.append(key, String(value)));
        if (photo) payload.append('photo', photo);
        if (box) {
            payload.append('remove_photo', removePhoto ? 'true' : 'false');
            if (box.updated_at) payload.append('expected_updated_at', box.updated_at);
        }
        await onSave(payload);
    };

    const isSharingPrivateBox = Boolean(
        box
        && box.is_public !== undefined
        && !Boolean(box.is_public)
        && form.is_public
    );
    const canChangeVisibility = !box || box.created_by_current_user !== false;

    const chooseVisibility = (isPublic: boolean) => {
        const selectedLocation = locations.find((location) => (
            String(location.id) === String(form.location_id)
        ));
        const shouldClearLocation = Boolean(isPublic && selectedLocation && !isLocationPublic(selectedLocation));
        setForm((current) => ({
            ...current,
            is_public: isPublic,
            location_id: shouldClearLocation ? '' : current.location_id
        }));
        setLocationPrivacyNotice(shouldClearLocation);
        setShareConfirmed(false);
    };

    return (
        <ModalDialog
            isOpen={open}
            title={box ? t('boxes.edit_title') : t('boxes.create_title')}
            onClose={onClose}
            widthClassName="max-w-xl"
            footer={(
                <>
                    <button type="button" onClick={onClose} className="btn-secondary">{t('common.cancel')}</button>
                    <button
                        type="submit"
                        form="box-editor-form"
                        disabled={saving || !form.name.trim() || !form.code.trim() || (isSharingPrivateBox && !shareConfirmed)}
                        className="btn-primary"
                    >
                        {saving ? t('common.loading') : t('common.save')}
                    </button>
                </>
            )}
        >
            <form id="box-editor-form" onSubmit={submit} className="form-stack">
                <PhotoField
                    className="is-compact"
                    label={form.name || t('boxes.photo')}
                    preview={photoPreview}
                    stored={removePhoto ? null : box?.photo_path}
                    onSelect={selectPhoto}
                    onRemove={clearPhoto}
                    accept="image/jpeg,image/png,image/gif,image/webp"
                />
                <label className="field">
                    <span className="field-label">{t('boxes.name')}</span>
                    <input
                        autoFocus
                        value={form.name}
                        onChange={(event) => {
                            const name = event.target.value;
                            setForm((current) => ({
                                ...current,
                                name,
                                code: codeEdited ? current.code : suggestCode(name, boxes, box?.id)
                            }));
                        }}
                        className="input-field"
                        maxLength={120}
                        placeholder={t('boxes.name_placeholder', { defaultValue: 'e.g. Winter clothes' })}
                        required
                    />
                </label>

                <div className="form-pair">
                    <label className="field">
                        <span className="field-label">{t('items.form.room')}</span>
                        <select
                            value={form.room_id}
                            onChange={(event) => {
                                setForm((current) => ({ ...current, room_id: event.target.value, location_id: '' }));
                                setLocationPrivacyNotice(false);
                            }}
                            className="input-field"
                        >
                            <option value="">{t('boxes.no_room')}</option>
                            {rooms.map((room) => <option key={room.id} value={room.id}>{getRoomPresentation(room, currentLanguage).name}</option>)}
                        </select>
                    </label>
                    {form.room_id && (
                        <div className="field">
                            <span className="field-label">{t('items.form.location')}</span>
                            <CreatableLocationSelect
                                roomId={form.room_id}
                                value={form.location_id}
                                locations={availableLocations}
                                allowPrivate={!form.is_public}
                                onChange={(locationId) => {
                                    setForm((current) => ({ ...current, location_id: locationId }));
                                    setLocationPrivacyNotice(false);
                                }}
                                onCreated={(location) => {
                                    onLocationCreated(location);
                                    setForm((current) => ({ ...current, location_id: String(location.id) }));
                                }}
                                onError={onError}
                            />
                        </div>
                    )}
                </div>
                {locationPrivacyNotice && <p className="field-hint" role="status">{t('boxes.private_location_cleared')}</p>}

                <fieldset className="field" disabled={!canChangeVisibility}>
                    <legend className="field-label">{t('boxes.visibility_label')}</legend>
                    <div className="radio-pair">
                        <label>
                            <input type="radio" name="box_visibility" value="shared" checked={form.is_public} onChange={() => chooseVisibility(true)} />
                            {t('boxes.visibility_shared')}
                        </label>
                        <label>
                            <input type="radio" name="box_visibility" value="private" checked={!form.is_public} onChange={() => chooseVisibility(false)} />
                            {t('boxes.visibility_private')}
                        </label>
                    </div>
                    <p className="field-hint">{t(form.is_public ? 'boxes.visibility_shared_help' : 'boxes.visibility_private_help')}</p>
                    {box && Number(box.total_item_count || 0) > 0 && form.is_public !== (box.is_public === undefined ? true : Boolean(box.is_public)) && (
                        <p className="field-hint">{t('boxes.visibility_change_help')}</p>
                    )}
                    {isSharingPrivateBox && (
                        <label className="check-row">
                            <PremiumCheckbox checked={shareConfirmed} onChange={(event) => setShareConfirmed(event.target.checked)} />
                            <span>{t('boxes.share_confirmation')}</span>
                        </label>
                    )}
                </fieldset>

                <label className="field">
                    <span className="field-label">{t('boxes.note')}</span>
                    <textarea value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} className="input-field min-h-20" maxLength={1000} />
                </label>
                <label className="field">
                    <span className="field-label">{t('boxes.code')}</span>
                    <input
                        value={form.code}
                        onChange={(event) => {
                            setCodeEdited(true);
                            setForm((current) => ({ ...current, code: normalizeCode(event.target.value) }));
                        }}
                        className="input-field code"
                        maxLength={24}
                        required
                    />
                    <span className="field-hint">{t('boxes.code_help', { defaultValue: 'Printed on the label; generated automatically and editable.' })}</span>
                </label>
            </form>
        </ModalDialog>
    );
}
