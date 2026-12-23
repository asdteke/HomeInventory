import { useTranslation } from 'react-i18next';
import SegmentedToggle from './SegmentedToggle';
import { i18n as I18nInstance } from 'i18next';

function normalizeLegalLanguage(value: string | undefined): 'tr' | 'en' | '' {
    const normalized = String(value || '').trim().toLowerCase();
    return normalized === 'tr' || normalized === 'en' ? normalized : '';
}

const BRAND_LEGAL_LANGUAGE = normalizeLegalLanguage(import.meta.env.VITE_BRAND_LEGAL_LANGUAGE as string | undefined);

export function resolveLegalLanguage(i18n: I18nInstance): 'en' | 'tr' {
    return (i18n.resolvedLanguage || '').toLowerCase().startsWith('en') ? 'en' : 'tr';
}

export function resolveBrandLegalLanguage(i18n: I18nInstance): 'en' | 'tr' {
    return BRAND_LEGAL_LANGUAGE || resolveLegalLanguage(i18n);
}

const OPTIONS = [
    { value: 'tr', label: 'Türkçe' },
    { value: 'en', label: 'English' }
];

interface LegalLanguageToggleProps {
    className?: string;
}

export default function LegalLanguageToggle({ className = '' }: LegalLanguageToggleProps) {
    const { i18n, t } = useTranslation();
    const activeLanguage = resolveLegalLanguage(i18n);

    return (
        <SegmentedToggle
            options={OPTIONS}
            value={activeLanguage}
            onChange={(value) => i18n.changeLanguage(value)}
            ariaLabel={t('settings.select_language')}
            className={className}
        />
    );
}
