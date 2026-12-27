import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarDays } from 'lucide-react';
import { formatDateInputValue, formatIsoDateForDisplay, normalizeDateForSubmit } from './itemFormValues';

interface DateFieldProps {
    label: string;
    name: string;
    /** Ekranda yazıldığı gibi: 31.12.2026 */
    value: string;
    onChange: (value: string) => void;
    readOnly?: boolean;
    placeholder?: string;
    error?: string;
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Elle yazılabilen ya da takvimden seçilebilen tarih. */
export default function DateField({ label, name, value, onChange, readOnly = false, placeholder, error }: DateFieldProps) {
    const { t } = useTranslation();
    const pickerRef = useRef<HTMLInputElement>(null);
    const iso = normalizeDateForSubmit(value);
    const inputId = `date-${name}`;

    const openPicker = () => {
        const picker = pickerRef.current;
        if (!picker) return;
        if (typeof picker.showPicker === 'function') {
            picker.showPicker();
            return;
        }
        picker.focus();
        picker.click();
    };

    return (
        <div className="field">
            <label htmlFor={inputId}>{label}</label>
            <div className="input-action">
                <input
                    id={inputId}
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    name={name}
                    value={value}
                    onChange={(event) => onChange(formatDateInputValue(event.target.value))}
                    onBlur={() => !readOnly && onChange(ISO_DATE.test(iso) ? formatIsoDateForDisplay(iso) : String(value || '').trim())}
                    className="input-field"
                    placeholder={placeholder || t('items.form.date_format', { defaultValue: 'DD.MM.YYYY' })}
                    readOnly={readOnly}
                    aria-invalid={Boolean(error)}
                    aria-describedby={error ? `error-${name}` : undefined}
                />
                {!readOnly && <button type="button" onClick={openPicker} aria-label={`${label}: ${t('items.form.pick_date', { defaultValue: 'pick from calendar' })}`}><CalendarDays aria-hidden="true" /></button>}
                <input ref={pickerRef} type="date" value={ISO_DATE.test(iso) ? iso : ''} onChange={(event) => onChange(formatIsoDateForDisplay(event.target.value))} className="date-picker" tabIndex={-1} aria-hidden="true" />
            </div>
            {error && <span className="field-error" id={`error-${name}`} role="alert">{error}</span>}
        </div>
    );
}
