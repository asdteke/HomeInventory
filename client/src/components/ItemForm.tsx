import { Suspense, lazy, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Download, ExternalLink, Minus, Pencil, Plus, ScanBarcode, Search, Trash2 } from 'lucide-react';
import BackButton from './BackButton';
import CreatableLocationSelect from './CreatableLocationSelect';
import DateField from './DateField';
import FloatingToast from './FloatingToast';
import FormFold from './FormFold';
import MaintenanceTaskDialog, { type MaintenanceTask } from './MaintenanceTaskDialog';
import { ConfirmDialog } from './ModalDialog';
import PageLink from './PageLink';
import PhotoField from './PhotoField';
import { LoadingState } from './ProductUI';
import {
    CURRENCY_OPTIONS,
    CUSTOM_CURRENCY_OPTION,
    WARRANTY_DURATION_OPTIONS,
    calculateWarrantyExpiryDisplay,
    createInitialFormData,
    formatAttachmentSize,
    formatFreqText,
    formatIsoDateForDisplay,
    isPresetCurrency,
    normalizeDateForSubmit,
    normalizeDurationValue,
    normalizeReturnToPath,
    parseDurationValue
} from './itemFormValues';
import { glass } from '../lib/glass';
import { transitionPage } from '../lib/pageTransition';
import { invalidateCache } from '../utils/apiCache';
import { formatBorrowDate } from '../utils/borrowFormatting';
import { getCategoryPresentation } from '../utils/categoryDisplay';
import {
    ACTION_REQUEST_TIMEOUT_MS,
    createRequestConfig,
    getRequestErrorMessage,
    isRequestCanceled
} from '../utils/httpRequests';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { MAX_PHOTO_UPLOAD_MB, isPhotoUploadTooLarge } from '../utils/mediaLimits';
import { getRoomPresentation } from '../utils/roomDisplay';

const BarcodeScanner = lazy(() => import('./BarcodeScanner'));
const ITEM_CACHE_PATTERN = /^\/api\/items/;

type FoldKey = 'details' | 'invoice' | 'files' | 'maintenance' | 'history';

/** Hatalı alan kapalı bölümdeyse hangi bölümün açılacağı. */
const FIELD_FOLDS: Record<string, FoldKey> = {
    expiry_date: 'details',
    invoice_price: 'invoice',
    invoice_currency_custom: 'invoice',
    invoice_date: 'invoice',
    warranty_start_date: 'invoice',
    warranty_duration_value: 'invoice',
    warranty_expiry_date: 'invoice'
};

export default function ItemForm() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const [returnToPath] = useState(() => normalizeReturnToPath(searchParams.get('return_to')));
    const { t, i18n } = useTranslation();
    const currentLanguage = i18n.resolvedLanguage || i18n.language;
    const formRef = useRef<HTMLFormElement>(null);
    const attachmentInputRef = useRef<HTMLInputElement>(null);
    const isMountedRef = useRef(true);
    const isEditing = Boolean(id);
    const prefilledName = searchParams.get('name') || '';

    const [formData, setFormData] = useState<any>(createInitialFormData);
    const [photo, setPhoto] = useState<File | null>(null);
    const [photoPreview, setPhotoPreview] = useState<string | null>(null);
    const [existingPhoto, setExistingPhoto] = useState<string | null>(null);
    const [removePhoto, setRemovePhoto] = useState(false);
    const [invoicePhoto, setInvoicePhoto] = useState<File | null>(null);
    const [invoicePhotoPreview, setInvoicePhotoPreview] = useState<string | null>(null);
    const [existingInvoicePhoto, setExistingInvoicePhoto] = useState<string | null>(null);
    const [removeInvoicePhoto, setRemoveInvoicePhoto] = useState(false);
    const [attachments, setAttachments] = useState<any[]>([]);
    const [attachmentUploading, setAttachmentUploading] = useState(false);
    const [categories, setCategories] = useState<any[]>([]);
    const [rooms, setRooms] = useState<any[]>([]);
    const [locations, setLocations] = useState<any[]>([]);
    const [boxes, setBoxes] = useState<any[]>([]);
    const [borrowHistory, setBorrowHistory] = useState<any[]>([]);
    const [canManageVisibility, setCanManageVisibility] = useState(!isEditing);
    const [canEditItem, setCanEditItem] = useState(!isEditing);
    const [maintenanceTasks, setMaintenanceTasks] = useState<MaintenanceTask[]>([]);
    const [editingTask, setEditingTask] = useState<MaintenanceTask | 'new' | null>(null);
    const [pendingDelete, setPendingDelete] = useState<{ kind: 'task' | 'attachment'; id: number; name: string } | null>(null);
    const [deleting, setDeleting] = useState(false);

    const [showBarcodeScanner, setShowBarcodeScanner] = useState(false);
    const [searchingBarcode, setSearchingBarcode] = useState(false);
    const [barcodeMessage, setBarcodeMessage] = useState('');

    const [openFolds, setOpenFolds] = useState<Partial<Record<FoldKey, boolean>>>({});
    const [fieldError, setFieldError] = useState<{ field: string; message: string } | null>(null);
    const [loading, setLoading] = useState(false);
    const [fetching, setFetching] = useState(isEditing);
    const [error, setError] = useState('');
    const [toast, setToast] = useState<{ title: string; description?: string; tone?: string } | null>(null);

    const getVisibleCategoryName = (category: any) => getCategoryPresentation(category, currentLanguage).name;
    const getVisibleRoomName = (room: any) => getRoomPresentation(room, currentLanguage).name;
    const foldProps = (key: FoldKey) => ({
        open: Boolean(openFolds[key]),
        onToggle: () => setOpenFolds((current) => ({ ...current, [key]: !current[key] }))
    });

    const resetForm = (values: Record<string, unknown> = {}) => {
        setFormData({ ...createInitialFormData(), ...values });
        setPhoto(null);
        setPhotoPreview(null);
        setExistingPhoto(null);
        setRemovePhoto(false);
        setInvoicePhoto(null);
        setInvoicePhotoPreview(null);
        setExistingInvoicePhoto(null);
        setRemoveInvoicePhoto(false);
        setOpenFolds({});
        setFieldError(null);
    };

    useEffect(() => {
        const optionsController = new AbortController();
        void fetchOptions(optionsController.signal);

        if (isEditing) {
            const itemController = new AbortController();
            setFetching(true);
            void fetchItem(itemController.signal);
            void fetchAttachments(itemController.signal);
            return () => {
                optionsController.abort();
                itemController.abort();
            };
        }

        setFetching(false);
        resetForm({
            name: prefilledName,
            box_id: searchParams.get('box_id') || '',
            room_id: searchParams.get('room_id') || '',
            location_id: searchParams.get('location_id') || '',
            is_public: searchParams.get('is_public') !== 'false'
        });
        setAttachments([]);
        setMaintenanceTasks([]);
        setBorrowHistory([]);
        setCanManageVisibility(true);
        setCanEditItem(true);
        setLocations([]);
        return () => optionsController.abort();
    }, [id, isEditing]);

    // Form açıkken komut paletinden yeni adla gelinirse yalnız ad değişir.
    useEffect(() => {
        if (!isEditing && prefilledName) setFormData((current: any) => ({ ...current, name: prefilledName }));
    }, [prefilledName, isEditing]);

    useEffect(() => {
        const controller = new AbortController();
        if (formData.room_id) void fetchLocations(controller.signal);
        else setLocations([]);
        return () => controller.abort();
    }, [formData.room_id]);

    useEffect(() => {
        isMountedRef.current = true;
        return () => {
            isMountedRef.current = false;
        };
    }, []);

    const fetchOptions = async (signal: AbortSignal) => {
        try {
            const [catRes, roomRes, boxRes] = await Promise.all([
                axios.get('/api/categories', createRequestConfig({ signal })),
                axios.get('/api/rooms', createRequestConfig({ signal })),
                axios.get('/api/boxes?archived=include', createRequestConfig({ signal }))
            ]);
            if (!isMountedRef.current) return;

            setCategories(catRes.data.categories);
            setRooms(roomRes.data.rooms);
            const nextBoxes = boxRes.data.boxes || [];
            setBoxes(nextBoxes);

            const requestedBoxId = searchParams.get('box_id');
            if (isEditing || !requestedBoxId) return;
            const requestedBox = nextBoxes.find((box: any) => String(box.id) === String(requestedBoxId));
            if (requestedBox && !requestedBox.archived) {
                const requestedVisibility = searchParams.get('is_public');
                setFormData((current: any) => ({
                    ...current,
                    box_id: String(requestedBox.id),
                    room_id: requestedBox.room_id ? String(requestedBox.room_id) : '',
                    location_id: requestedBox.location_id ? String(requestedBox.location_id) : '',
                    is_public: requestedVisibility === null
                        ? (requestedBox.is_public === undefined ? true : Boolean(requestedBox.is_public))
                        : requestedVisibility !== 'false'
                }));
            } else {
                setFormData((current: any) => ({ ...current, box_id: '', room_id: '', location_id: '' }));
            }
        } catch (error) {
            if (!isRequestCanceled(error)) console.error(error);
        }
    };

    const fetchLocations = async (signal: AbortSignal) => {
        try {
            const res = await axios.get(`/api/locations?room_id=${formData.room_id}`, createRequestConfig({ signal }));
            if (isMountedRef.current) setLocations(res.data.locations || []);
        } catch (error) {
            if (!isRequestCanceled(error)) console.error(error);
        }
    };

    const fetchAttachments = async (signal?: AbortSignal) => {
        try {
            const res = await axios.get(`/api/items/${id}/attachments`, createRequestConfig({ signal }));
            if (isMountedRef.current) setAttachments(res.data.attachments || []);
        } catch (error) {
            if (!isRequestCanceled(error)) console.error('Fetch attachments error:', error);
        }
    };

    const fetchMaintenanceTasks = async (signal?: AbortSignal) => {
        try {
            const res = await axios.get('/api/maintenance', createRequestConfig({ signal }));
            if (isMountedRef.current) setMaintenanceTasks((res.data.tasks || []).filter((task: any) => String(task.item_id) === id));
        } catch (error) {
            if (!isRequestCanceled(error)) console.error('Fetch maintenance tasks error:', error);
        }
    };

    const fetchItem = async (signal: AbortSignal) => {
        void fetchMaintenanceTasks(signal);
        axios.get(`/api/items/${id}/borrow-history`, createRequestConfig({ signal }))
            .then((response) => isMountedRef.current && setBorrowHistory(response.data.history || []))
            .catch(() => undefined);
        try {
            const { data: { item } } = await axios.get(`/api/items/${id}`, createRequestConfig({ signal }));
            if (!isMountedRef.current) return;

            const itemCanEdit = item.can_edit !== undefined ? Boolean(item.can_edit) : Boolean(item.can_manage_visibility);
            if (!itemCanEdit) {
                navigate(`/items/${id}`, { replace: true });
                return;
            }
            resetForm({
                name: resolveVisibleItemTitle(item, t('inventory.untitled_item')),
                description: item.description || '',
                quantity: item.quantity,
                category_id: item.category_id || '',
                room_id: item.room_id || '',
                location_id: item.location_id || '',
                box_id: item.box_id || '',
                is_public: Number(item.is_public) === 1,
                barcode: item.barcode || '',
                invoice_price: item.invoice_price || '',
                invoice_currency: item.invoice_currency
                    ? (isPresetCurrency(item.invoice_currency) ? item.invoice_currency : CUSTOM_CURRENCY_OPTION)
                    : '',
                invoice_currency_custom: item.invoice_currency && !isPresetCurrency(item.invoice_currency)
                    ? item.invoice_currency
                    : '',
                invoice_date: formatIsoDateForDisplay(item.invoice_date || ''),
                warranty_start_date: formatIsoDateForDisplay(item.warranty_start_date || ''),
                warranty_duration_value: item.warranty_duration_value || '',
                warranty_duration_unit: item.warranty_duration_unit || '',
                warranty_expiry_date: formatIsoDateForDisplay(item.warranty_expiry_date || ''),
                expiry_date: formatIsoDateForDisplay(item.expiry_date || ''),
                min_quantity: item.min_quantity || 0
            });
            setExistingPhoto(item.photo_path || null);
            setExistingInvoicePhoto(item.invoice_photo_path || null);
            setCanManageVisibility(Boolean(item.can_manage_visibility));
            setCanEditItem(true);
            setFetching(false);
        } catch (error) {
            if (!isRequestCanceled(error) && isMountedRef.current) {
                setError(t('items.load_error'));
                setFetching(false);
            }
        }
    };

    const handleChange = (e: any) => {
        const { name, value } = e.target;
        if (name === 'room_id') {
            setFormData((current: any) => ({ ...current, [name]: value, location_id: '' }));
        } else if (name === 'box_id') {
            const nextBox = boxes.find((box: any) => String(box.id) === String(value));
            if (nextBox) {
                setFormData((current) => ({
                    ...current,
                    box_id: value,
                    room_id: nextBox.room_id ? String(nextBox.room_id) : '',
                    location_id: nextBox.location_id ? String(nextBox.location_id) : ''
                }));
            } else {
                setFormData((current) => ({ ...current, box_id: '' }));
            }
        } else if (name === 'invoice_currency') {
            setFormData((prev) => ({
                ...prev,
                invoice_currency: value,
                invoice_currency_custom: value === CUSTOM_CURRENCY_OPTION ? prev.invoice_currency_custom : ''
            }));
        } else {
            setFormData((current: any) => ({ ...current, [name]: value }));
        }
    };

    const handleCustomCurrencyChange = (value: any) => {
        setFormData((prev) => ({
            ...prev,
            invoice_currency_custom: String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10)
        }));
    };

    const handleWarrantyDurationChange = (value: any) => {
        setFormData((prev) => ({
            ...prev,
            warranty_duration_value: normalizeDurationValue(value),
            // Süre silinince birim tek başına kalmasın: birim, süre varken anlamlıdır.
            warranty_duration_unit: normalizeDurationValue(value) ? prev.warranty_duration_unit || 'years' : ''
        }));
    };

    const setField = (name: string, value: unknown) => {
        setFormData((current: any) => ({ ...current, [name]: value }));
        setFieldError((current) => (current?.field === name ? null : current));
    };

    const photoTooLarge = (file: File) => {
        const message = t('items.messages.photo_too_large', { maxSizeMb: MAX_PHOTO_UPLOAD_MB });
        if (isPhotoUploadTooLarge(file)) {
            setToast({ title: message, tone: 'danger' });
            return true;
        }
        return false;
    };
    const updateImagePreview = (file: File, onPreviewReady: (value: string) => void) => {
        const reader = new FileReader();
        reader.onloadend = () => onPreviewReady(String(reader.result));
        reader.readAsDataURL(file);
    };

    const handlePhotoChange = (file: File) => {
        if (photoTooLarge(file)) return;
        setPhoto(file);
        setRemovePhoto(false);
        updateImagePreview(file, setPhotoPreview);
    };

    // Telefonun paylaş menüsünden gelen fotoğrafı servis çalışanı bırakır; form alır ve siler.
    useEffect(() => {
        if (!searchParams.has('shared') || !('caches' in window)) return;
        void caches.open('shared-photo').then(async (cache) => {
            const shared = await cache.match('/shared-photo');
            if (!shared) return;
            await cache.delete('/shared-photo');
            const blob = await shared.blob();
            handlePhotoChange(new File([blob], decodeURIComponent(shared.headers.get('X-File-Name') || '') || 'photo.jpg', { type: blob.type }));
        }).catch(() => undefined);
        // Yalnız form ilk açıldığında alınır.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const handleRemovePhoto = () => {
        if (photo) {
            setPhoto(null);
            setPhotoPreview(null);
            setRemovePhoto(false);
        } else if (photoPreview) {
            // Product catalogue images are URL-backed previews rather than
            // uploaded files. They still need to be removable on touch/mobile.
            setPhotoPreview(null);
            setRemovePhoto(false);
        } else if (existingPhoto) {
            setExistingPhoto(null);
            setRemovePhoto(true);
        }
    };

    const handleInvoicePhotoChange = (file: File) => {
        if (photoTooLarge(file)) return;
        setInvoicePhoto(file);
        setRemoveInvoicePhoto(false);
        updateImagePreview(file, setInvoicePhotoPreview);
    };

    const handleRemoveInvoicePhoto = () => {
        if (invoicePhoto) {
            setInvoicePhoto(null);
            setInvoicePhotoPreview(null);
            setRemoveInvoicePhoto(false);
        } else if (existingInvoicePhoto) {
            setExistingInvoicePhoto(null);
            setRemoveInvoicePhoto(true);
        }
    };

    const handleAttachmentUpload = async (event: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(event.target.files || []);
        event.target.value = '';
        if (!files.length || !id) return;

        setAttachmentUploading(true);
        try {
            for (const file of files) {
                const data = new FormData();
                data.append('attachment', file);
                const response = await axios.post(`/api/items/${id}/attachments`, data, {
                    timeout: ACTION_REQUEST_TIMEOUT_MS,
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
                setAttachments((current) => [response.data.attachment, ...current]);
            }
        } catch (err) {
            setToast({ title: getRequestErrorMessage(err, t('items.attachments.upload_error', { defaultValue: 'Ek dosya yüklenemedi' })), tone: 'danger' });
        } finally {
            invalidateCache(ITEM_CACHE_PATTERN);
            setAttachmentUploading(false);
        }
    };

    const confirmPendingDelete = async () => {
        if (!pendingDelete || deleting) return;
        setDeleting(true);
        try {
            if (pendingDelete.kind === 'attachment') {
                await axios.delete(`/api/items/attachments/${pendingDelete.id}`);
                setAttachments((current) => current.filter((attachment) => attachment.id !== pendingDelete.id));
                invalidateCache(ITEM_CACHE_PATTERN);
            } else {
                await axios.delete(`/api/maintenance/${pendingDelete.id}`);
                await refreshMaintenance();
            }
        } catch (err) {
            setToast({
                title: getRequestErrorMessage(err, pendingDelete.kind === 'attachment'
                    ? t('items.attachments.delete_error', { defaultValue: 'Ek dosya silinemedi' })
                    : t('common.error')),
                tone: 'danger'
            });
        } finally {
            setPendingDelete(null);
            setDeleting(false);
        }
    };

    const refreshMaintenance = () => {
        invalidateCache('/api/items/dashboard-summary');
        invalidateCache('/api/maintenance');
        invalidateCache('/api/notifications');
        return fetchMaintenanceTasks();
    };

    // Barcode scanner callbacks
    const handleProductFound = (product: any) => {
        setFormData(prev => ({
            ...prev,
            name: product.name || prev.name,
            barcode: product.barcode || ''
        }));
        // If product has image URL, we could potentially use it
        if (product.imageUrl && !photoPreview && !existingPhoto) {
            setPhotoPreview(product.imageUrl);
        }
    };

    const handleBarcodeOnly = (barcode: string) => {
        setFormData(prev => ({ ...prev, barcode }));
    };

    // Box-only batch capture: save a minimal item and keep the scanner open.
    const handleQuickAdd = async (barcode: string) => {
        try {
            const data = new FormData();
            data.append('name', barcode);
            data.append('barcode', barcode);
            data.append('quantity', '1');
            data.append('is_public', formData.is_public ? 'true' : 'false');
            const targetBox = boxes.find((box: any) => String(box.id) === String(formData.box_id || ''));
            const targetBoxId = targetBox?.id || formData.box_id;
            if (targetBoxId) {
                data.append('box_id', String(targetBoxId));
                data.append('room_id', targetBox?.room_id ? String(targetBox.room_id) : String(formData.room_id || ''));
                data.append('location_id', targetBox?.location_id ? String(targetBox.location_id) : String(formData.location_id || ''));
            }

            await axios.post('/api/items', data, createRequestConfig({
                timeout: ACTION_REQUEST_TIMEOUT_MS,
                headers: { 'Content-Type': 'multipart/form-data' }
            }));
            invalidateCache(ITEM_CACHE_PATTERN);
            invalidateCache(/^\/api\/boxes/);
            setBarcodeMessage(t('items.messages.quick_add_success', { barcode }));
        } catch (err) {
            console.error('Quick add error:', err);
            const message = getRequestErrorMessage(err, t('items.messages.quick_add_fail'));
            setBarcodeMessage(message);
            throw new Error(message);
        }
    };

    const handleExistingBarcodeItem = async (item: any) => {
        const targetBox = boxes.find((box: any) => String(box.id) === String(formData.box_id || ''));
        if (!targetBox) {
            return;
        }

        if (String(item.box_id || '') !== String(targetBox.id)) {
            try {
                await axios.post('/api/items/bulk', {
                    action: 'update',
                    item_ids: [item.id],
                    payload: {
                        box_id: targetBox.id,
                        room_id: targetBox.room_id || null,
                        location_id: targetBox.location_id || null
                    }
                }, createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS }));
                invalidateCache(ITEM_CACHE_PATTERN);
                invalidateCache(/^\/api\/boxes/);
            } catch (err) {
                const message = getRequestErrorMessage(err, t('boxes.move_error', {
                    defaultValue: 'The item could not be assigned to this box.'
                }));
                setBarcodeMessage(message);
                throw new Error(message);
            }
        }

        setBarcodeMessage(t('boxes.items_moved_body', {
            defaultValue: 'The item is now in this box.'
        }));
        navigate(returnToPath || `/organize/boxes/${targetBox.id}`);
    };

    // Manual barcode search - uses backend proxy with waterfall API + Google scraper
    const handleManualBarcodeSearch = async () => {
        if (!formData.barcode) return;

        setSearchingBarcode(true);
        setBarcodeMessage(t('items.messages.searching'));

        const barcode = formData.barcode.trim();

        try {
            // Use backend proxy for waterfall lookup
            const response = await axios.get(
                `/api/barcode/${encodeURIComponent(barcode)}`,
                createRequestConfig({ timeout: ACTION_REQUEST_TIMEOUT_MS })
            );
            const result = response.data;

            if (result.found) {
                if (result.existingItem) {
                    setBarcodeMessage(t('items.messages.found_local', { name: result.name }));
                } else {
                    const fullName = result.brand ? `${result.brand} ${result.name}` : result.name;
                    setFormData(prev => ({ ...prev, name: fullName }));

                    if (result.image && !photoPreview && !existingPhoto) {
                        setPhotoPreview(result.image);
                    }

                    const sourceNote = result.isGoogleResult ? '(Google)' : '';
                    setBarcodeMessage(t('items.messages.found_remote', { source: result.source, note: sourceNote, name: fullName }));
                }
            } else {
                setBarcodeMessage(t('items.messages.not_found'));
            }
        } catch (err) {
            console.error('Barcode search error:', err);
            setBarcodeMessage(t('items.messages.search_fail'));
        } finally {
            setSearchingBarcode(false);
        }
    };

    const effectiveWarrantyStartDate = formData.warranty_start_date || formData.invoice_date;
    const hasWarrantyCalculationInput = Boolean(
        formData.warranty_start_date ||
        formData.warranty_duration_value ||
        formData.warranty_duration_unit
    );
    const calculatedWarrantyExpiryDate = calculateWarrantyExpiryDisplay(
        effectiveWarrantyStartDate,
        formData.warranty_duration_value,
        formData.warranty_duration_unit
    );
    const displayedWarrantyExpiryDate = calculatedWarrantyExpiryDate || formData.warranty_expiry_date;
    const selectedBox = boxes.find((box) => String(box.id) === String(formData.box_id));
    const assignableBoxes = boxes.filter((box) => !box.archived || String(box.id) === String(formData.box_id));
    const resolvedInvoiceCurrency = formData.invoice_currency === CUSTOM_CURRENCY_OPTION
        ? formData.invoice_currency_custom
        : formData.invoice_currency;

    /** Sunucunun reddedeceği ilk alan. Aynı kurallar routes/items.js içinde de uygulanır. */
    const findInvalidField = (): { field: string; message: string } | null => {
        if (!formData.name.trim()) return { field: 'name', message: t('items.messages.name_required') };
        const badDate = t('items.form.error_date', { defaultValue: 'Write the date as day.month.year.' });
        for (const field of ['expiry_date', 'invoice_date', 'warranty_start_date']) {
            const value = normalizeDateForSubmit(formData[field]);
            if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { field, message: badDate };
        }
        if (formData.invoice_price && !/^\d{1,12}([.,]\d{1,2})?$/.test(String(formData.invoice_price).trim())) {
            return { field: 'invoice_price', message: t('items.form.error_price', { defaultValue: 'Write the price as a number with at most two decimals.' }) };
        }
        if (formData.invoice_price && formData.invoice_currency === CUSTOM_CURRENCY_OPTION && formData.invoice_currency_custom.length < 2) {
            return { field: 'invoice_currency_custom', message: t('items.form.error_currency', { defaultValue: 'Write the currency code.' }) };
        }
        if (hasWarrantyCalculationInput) {
            if (!effectiveWarrantyStartDate) return { field: 'warranty_start_date', message: t('items.form.error_warranty_start', { defaultValue: 'Add the warranty start or invoice date.' }) };
            if (!parseDurationValue(formData.warranty_duration_value)) return { field: 'warranty_duration_value', message: t('items.form.error_warranty_duration', { defaultValue: 'Add the warranty length.' }) };
        } else {
            const value = normalizeDateForSubmit(formData.warranty_expiry_date);
            if (value && !/^\d{4}-\d{2}-\d{2}$/.test(value)) return { field: 'warranty_expiry_date', message: badDate };
        }
        return null;
    };

    const revealField = (invalid: { field: string; message: string }) => {
        const fold = FIELD_FOLDS[invalid.field];
        setFieldError(invalid);
        if (fold) setOpenFolds((current) => ({ ...current, [fold]: true }));
        // Kapalı bölümdeki alan, açılma geçişi bitene dek odak alamaz.
        window.setTimeout(() => {
            const input = formRef.current?.querySelector<HTMLElement>(`[name="${invalid.field}"]`);
            input?.focus({ preventScroll: true });
            input?.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }, fold && !openFolds[fold] ? 320 : 0);
    };

    const handleSubmit = async (event: FormEvent) => {
        event.preventDefault();
        if (loading || (isEditing && !canEditItem)) return;

        const invalid = findInvalidField();
        if (invalid) {
            revealField(invalid);
            return;
        }
        setFieldError(null);
        setError('');
        setLoading(true);

        try {
            const data = new FormData();
            const normalizedFormData: Record<string, unknown> = {
                ...formData,
                ...(selectedBox ? {
                    room_id: selectedBox.room_id ? String(selectedBox.room_id) : '',
                    location_id: selectedBox.location_id ? String(selectedBox.location_id) : ''
                } : {}),
                invoice_currency: resolvedInvoiceCurrency,
                invoice_date: normalizeDateForSubmit(formData.invoice_date),
                warranty_start_date: hasWarrantyCalculationInput
                    ? normalizeDateForSubmit(effectiveWarrantyStartDate)
                    : normalizeDateForSubmit(formData.warranty_start_date),
                warranty_duration_value: String(formData.warranty_duration_value || '').trim(),
                warranty_expiry_date: normalizeDateForSubmit(displayedWarrantyExpiryDate),
                expiry_date: normalizeDateForSubmit(formData.expiry_date),
                min_quantity: String(formData.min_quantity ?? 0)
            };

            Object.entries(normalizedFormData).forEach(([key, value]) => {
                if (key === 'invoice_currency_custom') return;
                if (isEditing && key === 'is_public' && !canManageVisibility) return;
                data.append(key, String(value ?? ''));
            });
            if (photo) data.append('photo', photo);
            if (invoicePhoto) data.append('invoice_photo', invoicePhoto);
            if (isEditing) {
                data.append('remove_photo', removePhoto ? 'true' : 'false');
                data.append('remove_invoice_photo', removeInvoicePhoto ? 'true' : 'false');
            }

            const config = { headers: { 'Content-Type': 'multipart/form-data' }, timeout: ACTION_REQUEST_TIMEOUT_MS };
            if (isEditing) await axios.put(`/api/items/${id}`, data, config);
            else await axios.post('/api/items', data, config);

            invalidateCache(ITEM_CACHE_PATTERN);
            invalidateCache(/^\/api\/boxes/);
            invalidateCache('/api/notifications');
            transitionPage(() => {
                if (returnToPath) navigate(returnToPath);
                else if (isEditing && (window.history.state?.idx ?? 0) > 0) navigate(-1);
                else navigate(isEditing ? `/items/${id}` : '/items');
            });
        } catch (err) {
            setError(getRequestErrorMessage(err, t('common.error')));
            window.scrollTo({ top: 0, behavior: 'smooth' });
        } finally {
            setLoading(false);
        }
    };

    if (fetching) return <LoadingState title={t('common.loading')} />;

    const errorOf = (field: string) => (fieldError?.field === field ? fieldError.message : '');
    const renderError = (field: string) => errorOf(field) && <span className="field-error" id={`error-${field}`} role="alert">{errorOf(field)}</span>;
    const invalidProps = (field: string) => ({ 'aria-invalid': Boolean(errorOf(field)), 'aria-describedby': errorOf(field) ? `error-${field}` : undefined });
    const dateProps = (name: string) => ({
        name,
        value: formData[name],
        onChange: (value: string) => setField(name, value),
        error: errorOf(name)
    });
    const quantity = Number(formData.quantity) || 0;
    const notedHistory = borrowHistory.filter((entry) => entry.note || entry.return_note);
    const barcodeStatus = barcodeMessage && <p className="field-hint" role="status">{barcodeMessage}</p>;

    return (
        <>
            <BackButton fallback={isEditing ? `/items/${id}` : '/items'} />

            <form ref={formRef} onSubmit={handleSubmit} noValidate className="item-form">
                <h1 className="page-title-lg clear-top truncate">{isEditing ? t('items.title_edit') : t('items.title_new')}</h1>
                {!isEditing && <PageLink to="/items/quick" replace className="text-link form-quick">{t('items.quick.open', { defaultValue: 'Adding several? Use quick add' })}</PageLink>}

                <PhotoField
                    label={formData.name || t('items.form.photo')}
                    preview={photoPreview}
                    stored={existingPhoto}
                    onSelect={handlePhotoChange}
                    onRemove={handleRemovePhoto}
                />

                <div className="form-stack">
                    {error && <div className="notice is-danger" role="alert"><AlertCircle aria-hidden="true" /><p>{error}</p></div>}

                    <div className="field">
                        <label htmlFor="item-name">{t('items.form.name')}</label>
                        <div className="input-action">
                            <input
                                id="item-name"
                                type="text"
                                name="name"
                                value={formData.name}
                                onChange={(event) => setField('name', event.target.value)}
                                className="input-field"
                                placeholder={t('items.form.name_placeholder')}
                                autoFocus={!isEditing && window.matchMedia('(hover: hover)').matches}
                                autoComplete="off"
                                aria-required="true"
                                {...invalidProps('name')}
                            />
                            <button type="button" onClick={() => setShowBarcodeScanner(true)} aria-label={t('items.form.scan_barcode')} title={t('items.form.scan_barcode')}><ScanBarcode aria-hidden="true" /></button>
                        </div>
                        {renderError('name')}
                        {!openFolds.details && barcodeStatus}
                    </div>

                    <div className="form-pair">
                        <label className="field">
                            <span className="field-label">{t('items.form.room')}</span>
                            <select name="room_id" value={formData.room_id} onChange={handleChange} disabled={Boolean(selectedBox)} className="input-field">
                                <option value="">{selectedBox ? t('boxes.no_room') : t('items.form.select_room')}</option>
                                {rooms.map((room) => <option key={room.id} value={room.id}>{getVisibleRoomName(room)}</option>)}
                            </select>
                        </label>
                        {selectedBox ? (
                            <label className="field">
                                <span className="field-label">{t('items.form.location')}</span>
                                <input className="input-field" value={selectedBox.location_name || t('boxes.no_location')} disabled readOnly />
                            </label>
                        ) : formData.room_id && (
                            <div className="field">
                                <span className="field-label">{t('items.form.location')}</span>
                                <CreatableLocationSelect
                                    roomId={formData.room_id}
                                    value={formData.location_id}
                                    locations={locations}
                                    allowPrivate
                                    onChange={(locationId) => setField('location_id', locationId)}
                                    onCreated={(location) => {
                                        setLocations((current) => [...current, location]);
                                        setField('location_id', String(location.id));
                                    }}
                                    onError={(message) => setToast({ title: message, tone: 'danger' })}
                                />
                            </div>
                        )}
                    </div>

                    {assignableBoxes.length > 0 && (
                        <label className="field">
                            <span className="field-label">{t('items.form.box', { defaultValue: 'Box' })}</span>
                            <select name="box_id" value={formData.box_id} onChange={handleChange} className="input-field">
                                <option value="">{t('items.form.no_box', { defaultValue: 'No box' })}</option>
                                {assignableBoxes.map((box) => (
                                    <option key={box.id} value={box.id} disabled={Boolean(box.archived)}>
                                        {box.code} · {box.name}
                                        {box.is_public !== undefined && !Boolean(box.is_public) ? ` · ${t('boxes.visibility_private')}` : ''}
                                        {box.archived ? ` (${t('boxes.archived_badge')})` : ''}
                                    </option>
                                ))}
                            </select>
                            {selectedBox && <span className="field-hint">{t('items.form.box_location_title', { defaultValue: 'Box location will be used' })}</span>}
                        </label>
                    )}

                    <div className="form-pair">
                        <label className="field">
                            <span className="field-label">{t('items.form.category')}</span>
                            <select name="category_id" value={formData.category_id} onChange={handleChange} className="input-field">
                                <option value="">{t('items.form.select_category')}</option>
                                {categories.map((category) => <option key={category.id} value={category.id}>{getVisibleCategoryName(category)}</option>)}
                            </select>
                        </label>
                        <div className="field">
                            <label htmlFor="item-quantity">{t('items.form.quantity')}</label>
                            <span className="stepper w-full">
                                <button type="button" onClick={() => setField('quantity', Math.max(0, quantity - 1))} disabled={quantity <= 0} aria-label={t('inventory.stock_decrease')}><Minus /></button>
                                <input id="item-quantity" type="number" inputMode="numeric" name="quantity" value={formData.quantity} onChange={handleChange} min="0" />
                                <button type="button" onClick={() => setField('quantity', quantity + 1)} aria-label={t('inventory.stock_increase')}><Plus /></button>
                            </span>
                        </div>
                    </div>

                    <label className="setting-row">
                        <span>
                            {t('items.form.visibility_public')}
                            {!canManageVisibility && <small>{t('items.form.visibility_owner_only', { defaultValue: 'Only the person who added the item can change visibility.' })}</small>}
                        </span>
                        <input type="checkbox" role="switch" className="switch" aria-label={t('items.form.visibility')} checked={formData.is_public} disabled={!canManageVisibility} onChange={(event) => setField('is_public', event.target.checked)} />
                    </label>

                    <div>
                        <FormFold
                            title={t('boxes.more_details', { defaultValue: 'More details' })}
                            summary={[formData.barcode, formData.expiry_date, formData.description].filter(Boolean).join(', ')}
                            {...foldProps('details')}
                        >
                            <label className="field">
                                <span className="field-label">{t('items.form.description')}</span>
                                <textarea name="description" value={formData.description} onChange={handleChange} className="input-field" placeholder={t('items.form.description_placeholder')} rows={3} />
                                <span className="field-hint">
                                    {t('items.form.vault_hint_title', { defaultValue: 'Very sensitive record?' })}{' '}
                                    <a href="/vault" target="_blank" rel="noopener noreferrer" className="underline underline-offset-3 hover:text-(--hi-text)">{t('items.form.vault_hint_action', { defaultValue: 'Open Personal Vault' })}</a>
                                </span>
                            </label>
                            <div className="field">
                                <label htmlFor="item-barcode">{t('items.form.barcode')}</label>
                                <div className="input-action">
                                    <input
                                        id="item-barcode"
                                        type="text"
                                        name="barcode"
                                        value={formData.barcode}
                                        onChange={(event) => {
                                            setField('barcode', event.target.value);
                                            setBarcodeMessage('');
                                        }}
                                        className="input-field tabular-nums"
                                        placeholder={t('items.form.barcode_placeholder')}
                                        autoComplete="off"
                                    />
                                    {formData.barcode && (
                                        <a href={`https://www.google.com/search?q=${encodeURIComponent(formData.barcode)}`} target="_blank" rel="noopener noreferrer" aria-label={t('items.form.search_google')} title={t('items.form.search_google')}><ExternalLink aria-hidden="true" /></a>
                                    )}
                                    <button type="button" onClick={handleManualBarcodeSearch} disabled={!formData.barcode || searchingBarcode} aria-label={t('items.form.search_db')} title={t('items.form.search_db')}>
                                        {searchingBarcode ? <span className="spinner h-4.5! w-4.5!" /> : <Search aria-hidden="true" />}
                                    </button>
                                </div>
                                {barcodeStatus}
                            </div>
                            <div className="form-pair">
                                <DateField label={t('items.form.expiry_date', { defaultValue: 'Son Kullanma Tarihi' })} {...dateProps('expiry_date')} />
                                <label className="field">
                                    <span className="field-label">{t('items.form.min_quantity', { defaultValue: 'Asgari Stok Limiti' })}</span>
                                    <input type="number" inputMode="numeric" name="min_quantity" value={formData.min_quantity} onChange={handleChange} className="input-field" min="0" placeholder="0" />
                                </label>
                            </div>
                        </FormFold>

                        <FormFold
                            title={t('items.form.invoice_warranty', { defaultValue: 'Invoice and warranty' })}
                            summary={[
                                [formData.invoice_price, formData.invoice_price && resolvedInvoiceCurrency].filter(Boolean).join(' '),
                                displayedWarrantyExpiryDate && `${t('items.form.warranty_expiry_date')}: ${displayedWarrantyExpiryDate}`,
                                (invoicePhotoPreview || existingInvoicePhoto) && t('items.form.invoice_photo')
                            ].filter(Boolean).join(', ')}
                            {...foldProps('invoice')}
                        >
                            <PhotoField
                                className="is-compact"
                                label={t('items.form.invoice_photo')}
                                preview={invoicePhotoPreview}
                                stored={existingInvoicePhoto}
                                onSelect={handleInvoicePhotoChange}
                                onRemove={handleRemoveInvoicePhoto}
                            />
                            <div className="form-pair">
                                <label className="field">
                                    <span className="field-label">{t('items.form.invoice_price')}</span>
                                    <input type="text" inputMode="decimal" name="invoice_price" value={formData.invoice_price} onChange={(event) => setField('invoice_price', event.target.value.replace(/[^\d.,]/g, ''))} className="input-field" autoComplete="off" placeholder={t('items.form.invoice_price_placeholder')} {...invalidProps('invoice_price')} />
                                    {renderError('invoice_price')}
                                </label>
                                <label className="field">
                                    <span className="field-label">{t('items.form.invoice_currency')}</span>
                                    <select name="invoice_currency" value={formData.invoice_currency} onChange={handleChange} className="input-field">
                                        <option value="">{t('common.select')}</option>
                                        {CURRENCY_OPTIONS.map((currency) => <option key={currency.code} value={currency.code}>{currency.label}</option>)}
                                        <option value={CUSTOM_CURRENCY_OPTION}>{t('common.other')}</option>
                                    </select>
                                </label>
                            </div>
                            {formData.invoice_currency === CUSTOM_CURRENCY_OPTION && (
                                <div className="field">
                                    <input type="text" name="invoice_currency_custom" aria-label={t('items.form.invoice_currency')} value={formData.invoice_currency_custom} onChange={(event) => handleCustomCurrencyChange(event.target.value)} className="input-field uppercase" autoComplete="off" maxLength={10} placeholder="NOK / BTC" {...invalidProps('invoice_currency_custom')} />
                                    {renderError('invoice_currency_custom')}
                                </div>
                            )}
                            <div className="form-pair">
                                <DateField label={t('items.form.invoice_date')} {...dateProps('invoice_date')} />
                                <DateField label={t('items.form.warranty_start_date')} {...dateProps('warranty_start_date')} placeholder={formData.invoice_date || undefined} />
                            </div>
                            <div className="form-pair is-wide">
                                <div className="field">
                                    <label htmlFor="warranty-duration">{t('items.form.warranty_duration_value')}</label>
                                    <div className="flex gap-2">
                                        <input id="warranty-duration" type="text" inputMode="numeric" name="warranty_duration_value" value={formData.warranty_duration_value} onChange={(event) => handleWarrantyDurationChange(event.target.value)} className="input-field min-w-0 flex-1" autoComplete="off" placeholder={t('items.form.warranty_duration_placeholder')} {...invalidProps('warranty_duration_value')} />
                                        <select name="warranty_duration_unit" value={formData.warranty_duration_unit || 'years'} onChange={handleChange} disabled={!formData.warranty_duration_value} className="input-field w-28! flex-none" aria-label={t('items.form.warranty_duration_unit')}>
                                            {WARRANTY_DURATION_OPTIONS.map((option) => <option key={option.code} value={option.code}>{t(option.labelKey)}</option>)}
                                        </select>
                                    </div>
                                    {renderError('warranty_duration_value')}
                                </div>
                                <DateField label={t('items.form.warranty_expiry_date')} {...dateProps('warranty_expiry_date')} value={displayedWarrantyExpiryDate} readOnly={hasWarrantyCalculationInput} />
                            </div>
                        </FormFold>

                        {isEditing && (
                            <FormFold title={t('items.attachments.title', { defaultValue: 'Ek Dosyalar' })} summary={attachments.map((file) => file.original_name).join(', ')} {...foldProps('files')}>
                                {attachments.length > 0 && (
                                    <div>
                                        {attachments.map((attachment) => (
                                            <div key={attachment.id} className="item-task">
                                                <div>
                                                    <strong className="truncate">{attachment.original_name}</strong>
                                                    <small>{[formatAttachmentSize(attachment.size_bytes), attachment.created_at && formatIsoDateForDisplay(String(attachment.created_at).slice(0, 10))].filter(Boolean).join(', ')}</small>
                                                </div>
                                                <a href={`/api/items/attachments/${attachment.id}/download`} className="icon-btn" aria-label={`${t('common.download', { defaultValue: 'İndir' })}: ${attachment.original_name}`}><Download /></a>
                                                <button type="button" className="icon-btn is-danger" onClick={() => setPendingDelete({ kind: 'attachment', id: attachment.id, name: attachment.original_name })} aria-label={`${t('common.delete')}: ${attachment.original_name}`}><Trash2 /></button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <input ref={attachmentInputRef} type="file" multiple accept="application/pdf,image/jpeg,image/png,image/webp,text/plain" onChange={handleAttachmentUpload} className="hidden" />
                                <div className="flex flex-wrap items-center gap-3">
                                    <button type="button" className="btn-secondary" disabled={attachmentUploading} onClick={() => attachmentInputRef.current?.click()}>
                                        {attachmentUploading ? t('common.loading') : t('items.attachments.add', { defaultValue: 'Dosya Ekle' })}
                                    </button>
                                    <span className="field-hint">{t('items.form.file_limit', { defaultValue: 'PDF, image or text, up to 10 MB' })}</span>
                                </div>
                            </FormFold>
                        )}

                        {isEditing && (
                            <FormFold title={t('navigation.maintenance')} summary={maintenanceTasks.map((task) => task.task_name).join(', ')} {...foldProps('maintenance')}>
                                {maintenanceTasks.length > 0 && (
                                    <div>
                                        {maintenanceTasks.map((task) => (
                                            <div key={task.id} className="item-task">
                                                <div>
                                                    <strong>{task.task_name}</strong>
                                                    <small>{[formatFreqText(task.frequency_value, task.frequency_unit, t), task.next_due_date && formatIsoDateForDisplay(task.next_due_date)].filter(Boolean).join(', ')}</small>
                                                    {task.description && <small className="block">{task.description}</small>}
                                                </div>
                                                <button type="button" className="icon-btn" onClick={() => setEditingTask(task)} aria-label={`${t('common.edit')}: ${task.task_name}`}><Pencil /></button>
                                                <button type="button" className="icon-btn is-danger" onClick={() => setPendingDelete({ kind: 'task', id: task.id, name: task.task_name })} aria-label={`${t('common.delete')}: ${task.task_name}`}><Trash2 /></button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                                <button type="button" className="btn-secondary justify-self-start" onClick={() => setEditingTask('new')}>{t('maintenance.actions.add_task', { defaultValue: 'Yeni Görev Ekle' })}</button>
                            </FormFold>
                        )}

                        {notedHistory.length > 0 && (
                            <FormFold title={t('inventory.borrow.history_title')} {...foldProps('history')}>
                                <div>
                                    {notedHistory.map((entry) => (
                                        <div key={entry.id} className="item-task">
                                            <div>
                                                <strong>{entry.borrower_display_name || t('inventory.borrow.unknown')}, {formatBorrowDate(entry.borrowed_at, currentLanguage)}</strong>
                                                {entry.note && <small className="block">{t('inventory.borrow.note_label', { note: entry.note })}</small>}
                                                {entry.return_note && <small className="block">{t('inventory.borrow.return_note_label', { note: entry.return_note })}</small>}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </FormFold>
                        )}
                    </div>

                    <div className="form-submit">
                        <button type="submit" disabled={loading} className="btn-primary">
                            {loading ? t('items.form.submitting') : isEditing ? t('items.form.submit_save') : t('items.form.submit_add')}
                        </button>
                        <button type="button" onClick={() => transitionPage(() => navigate((window.history.state?.idx ?? 0) > 0 ? -1 as any : isEditing ? `/items/${id}` : '/items'))} className="btn-ghost glass" ref={glass}>{t('common.cancel')}</button>
                    </div>
                </div>
            </form>

            {showBarcodeScanner && (
                <Suspense fallback={<div className="dialog-scrim"><span className="spinner" role="status" aria-label={t('scanner.init')} /></div>}>
                    <BarcodeScanner
                        isOpen={showBarcodeScanner}
                        onClose={() => setShowBarcodeScanner(false)}
                        onProductFound={handleProductFound}
                        onBarcodeOnly={handleBarcodeOnly}
                        onQuickAdd={selectedBox ? handleQuickAdd : undefined}
                        onExistingItemFound={selectedBox ? handleExistingBarcodeItem : undefined}
                        existingItemActionLabel={selectedBox
                            ? t('boxes.quick_add_item', { defaultValue: 'Add item to box' })
                            : undefined}
                    />
                </Suspense>
            )}

            {id && (
                <MaintenanceTaskDialog
                    itemId={id}
                    task={editingTask}
                    onClose={() => setEditingTask(null)}
                    onSaved={async () => {
                        setEditingTask(null);
                        await refreshMaintenance();
                    }}
                />
            )}
            <ConfirmDialog
                isOpen={Boolean(pendingDelete)}
                title={pendingDelete?.name}
                description={pendingDelete?.kind === 'attachment'
                    ? t('items.attachments.delete_confirm', { defaultValue: 'Bu ek dosya silinecek. Emin misiniz?' })
                    : t('maintenance.confirm_delete', { defaultValue: 'Bu görev silinecek. Emin misiniz?' })}
                tone="danger"
                confirmLabel={t('common.delete')}
                confirmButtonClassName="btn-danger"
                confirming={deleting}
                onClose={() => !deleting && setPendingDelete(null)}
                onConfirm={confirmPendingDelete}
            />
            <FloatingToast open={Boolean(toast)} title={toast?.title} description={toast?.description} tone={toast?.tone} onClose={() => setToast(null)} />
        </>
    );
}
