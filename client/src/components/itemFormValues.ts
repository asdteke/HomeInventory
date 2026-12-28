/** Eşya formunun alanları, tarih yazımı ve garanti hesabı. */
export function createInitialFormData() {
    return {
        name: '',
        description: '',
        quantity: 1,
        category_id: '',
        room_id: '',
        location_id: '',
        box_id: '',
        is_public: true,
        barcode: '',
        invoice_price: '',
        invoice_currency: '',
        invoice_currency_custom: '',
        invoice_date: '',
        warranty_start_date: '',
        warranty_duration_value: '',
        warranty_duration_unit: '',
        warranty_expiry_date: '',
        expiry_date: '',
        min_quantity: 0
    };
}

export function normalizeReturnToPath(value: unknown) {
    const path = String(value || '').trim();
    return path.startsWith('/') && !path.startsWith('//') ? path : null;
}

export const CURRENCY_OPTIONS = [
    { code: 'TRY', label: 'TRY (₺)' },
    { code: 'USD', label: 'USD ($)' },
    { code: 'EUR', label: 'EUR (€)' },
    { code: 'GBP', label: 'GBP (£)' },
    { code: 'CHF', label: 'CHF' },
    { code: 'CAD', label: 'CAD (C$)' },
    { code: 'AUD', label: 'AUD (A$)' },
    { code: 'JPY', label: 'JPY (¥)' },
    { code: 'SAR', label: 'SAR (﷼)' },
    { code: 'AED', label: 'AED (د.إ)' }
];
export const CUSTOM_CURRENCY_OPTION = '__OTHER__';
export const WARRANTY_DURATION_OPTIONS = [
    { code: 'months', labelKey: 'items.form.warranty_duration_months' },
    { code: 'years', labelKey: 'items.form.warranty_duration_years' }
];

export function isPresetCurrency(code: any) {
    return CURRENCY_OPTIONS.some((currency) => currency.code === code);
}

export function buildValidatedIsoDate(yearValue: any, monthValue: any, dayValue: any) {
    const year = String(yearValue || '').padStart(4, '0');
    const month = String(monthValue || '').padStart(2, '0');
    const day = String(dayValue || '').padStart(2, '0');
    const isoDate = `${year}-${month}-${day}`;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
        return '';
    }

    const parsed = new Date(`${isoDate}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== isoDate) {
        return '';
    }

    return isoDate;
}

export function normalizeDurationValue(value: any) {
    return String(value || '').replace(/[^\d]/g, '').slice(0, 4);
}

export function parseDurationValue(value: any) {
    const normalized = String(value || '').trim();
    if (!/^\d{1,4}$/.test(normalized)) {
        return null;
    }

    const parsed = Number.parseInt(normalized, 10);
    if (!Number.isInteger(parsed) || parsed < 1 || parsed > 1200) {
        return null;
    }

    return parsed;
}

export function addMonthsClamped(isoDate: any, monthDelta: any) {
    const match = String(isoDate || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) {
        return '';
    }

    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const baseMonthIndex = (year * 12) + (month - 1);
    const targetMonthIndex = baseMonthIndex + monthDelta;
    const targetYear = Math.floor(targetMonthIndex / 12);
    const targetMonth = (targetMonthIndex % 12) + 1;
    const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth, 0)).getUTCDate();

    return buildValidatedIsoDate(targetYear, targetMonth, Math.min(day, lastDayOfTargetMonth));
}

export function normalizeDateForSubmit(value: any) {
    const normalized = String(value || '').trim();
    if (!normalized) {
        return '';
    }

    let match = normalized.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
    if (match) {
        return buildValidatedIsoDate(match[1], match[2], match[3]) || normalized;
    }

    match = normalized.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
    if (match) {
        return buildValidatedIsoDate(match[3], match[2], match[1]) || normalized;
    }

    return normalized;
}

export function formatDateInputValue(value: any) {
    const normalized = String(value || '').replace(/[^\d./-]/g, '').trim();
    if (!normalized) {
        return '';
    }

    const fullyNormalized = normalizeDateForSubmit(normalized);
    if (/^\d{4}-\d{2}-\d{2}$/.test(fullyNormalized)) {
        return formatIsoDateForDisplay(fullyNormalized);
    }

    const digits = normalized.replace(/\D/g, '').slice(0, 8);
    if (!digits) {
        return '';
    }

    const leadingYear = Number.parseInt(digits.slice(0, 4), 10);
    const looksLikeYearFirst = digits.length > 4 && leadingYear >= 1900 && leadingYear <= 2200;

    if (looksLikeYearFirst) {
        if (digits.length <= 4) {
            return digits;
        }
        if (digits.length <= 6) {
            return `${digits.slice(0, 4)}-${digits.slice(4)}`;
        }
        return `${digits.slice(0, 4)}-${digits.slice(4, 6)}-${digits.slice(6, 8)}`;
    }

    if (digits.length <= 2) {
        return digits;
    }

    if (digits.length <= 4) {
        return `${digits.slice(0, 2)}.${digits.slice(2)}`;
    }

    return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4, 8)}`;
}

export function formatIsoDateForDisplay(value: any) {
    const isoDate = normalizeDateForSubmit(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) {
        return String(value || '');
    }

    const [year, month, day] = isoDate.split('-');
    return `${day}.${month}.${year}`;
}

export function formatAttachmentSize(value: any) {
    const bytes = Number(value || 0);
    if (!Number.isFinite(bytes) || bytes <= 0) {
        return '0 KB';
    }
    if (bytes < 1024 * 1024) {
        return `${Math.ceil(bytes / 1024)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatFreqText(val: any, unit: any, t: any) {
    if (!val || !unit) return t('maintenance.freq.one_time', { defaultValue: 'Tek Seferlik' });
    const unitTranslation = t(`maintenance.freq.unit.${unit}`, {
        defaultValue: unit === 'days' ? 'Gün' : unit === 'weeks' ? 'Hafta' : unit === 'months' ? 'Ay' : 'Yıl'
    });
    return t('maintenance.freq.format', { val, unit: unitTranslation, defaultValue: `Her ${val} ${unitTranslation}` });
}

export function calculateWarrantyExpiryDisplay(startDateValue: any, durationValue: any, durationUnit: any) {
    const normalizedStartDate = normalizeDateForSubmit(startDateValue);
    const parsedDurationValue = parseDurationValue(durationValue);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedStartDate) || !parsedDurationValue) {
        return '';
    }

    if (!WARRANTY_DURATION_OPTIONS.some((option) => option.code === durationUnit)) {
        return '';
    }

    const monthDelta = durationUnit === 'years'
        ? parsedDurationValue * 12
        : parsedDurationValue;
    const expiryDate = addMonthsClamped(normalizedStartDate, monthDelta);

    return expiryDate ? formatIsoDateForDisplay(expiryDate) : '';
}

