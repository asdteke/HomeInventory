import { Search, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface SearchInputProps {
    value: string;
    onChange: (value: string) => void;
    label: string;
    placeholder?: string;
}

export default function SearchInput({ value, onChange, label, placeholder }: SearchInputProps) {
    const { t } = useTranslation();
    return (
        <div className="search-input">
            <Search aria-hidden="true" />
            <input type="text" className="input-field" value={value} onChange={(event) => onChange(event.target.value)} aria-label={label} placeholder={placeholder || label} />
            {value && <button type="button" onClick={() => onChange('')} aria-label={t('common.clear')}><X aria-hidden="true" /></button>}
        </div>
    );
}
