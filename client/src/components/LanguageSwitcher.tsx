import { useState, useMemo, useEffect, useRef, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Globe, Search, X, Check, ChevronDown } from 'lucide-react';
import { createPortal } from 'react-dom';
import SheetGrip from './SheetGrip';
import Tooltip from './Tooltip';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { PRODUCT_LANGUAGE_OPTIONS, resolveSupportedLanguageCode } from '../utils/languageSupport';

export interface LanguageOption {
    code: string;
    label: string;
}

export const LANGUAGE_OPTIONS: LanguageOption[] = PRODUCT_LANGUAGE_OPTIONS;
const FREQUENT_LANGUAGE_CODES = ['tr', 'en', 'de', 'es', 'ar', 'fr'];

export interface LanguageSwitcherProps {
    className?: string;
    variant?: 'default' | 'minimal' | 'sidebar';
    showLabel?: boolean;
    showCodeBadge?: boolean;
    showTooltip?: boolean;
    onLanguageChange?: (language: LanguageOption | null) => void;
}

export default function LanguageSwitcher({
    className = '',
    variant = 'default',
    showLabel = true,
    showCodeBadge = false,
    showTooltip = true,
    onLanguageChange
}: LanguageSwitcherProps) {
    const { i18n, t } = useTranslation();
    const [isOpen, setIsOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const modalRef = useRef<HTMLDivElement>(null);
    const titleId = useId();
    const [focusSearch] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches);
    useDialogFocus(modalRef, isOpen);

    const currentLangCode = resolveSupportedLanguageCode(i18n.resolvedLanguage || i18n.language, 'tr');
    const currentLang = useMemo(
        () => LANGUAGE_OPTIONS.find((language) => language.code === currentLangCode) || LANGUAGE_OPTIONS[0],
        [currentLangCode]
    );
    const filteredLanguages = useMemo(() => {
        if (!searchQuery) {
            return LANGUAGE_OPTIONS;
        }

        const query = searchQuery.toLowerCase();
        return LANGUAGE_OPTIONS.filter((language) =>
            language.label.toLowerCase().includes(query) || language.code.toLowerCase().includes(query)
        );
    }, [searchQuery]);

    const frequentLanguages = useMemo(
        () => filteredLanguages.filter((language) => FREQUENT_LANGUAGE_CODES.includes(language.code)),
        [filteredLanguages]
    );
    const otherLanguages = useMemo(
        () => filteredLanguages.filter((language) => !FREQUENT_LANGUAGE_CODES.includes(language.code)),
        [filteredLanguages]
    );

    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }

        // Yakalama evresi: Escape yalnız bu pencereyi kapatır, altındaki menüyü değil.
        const handleEsc = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            event.stopPropagation();
            event.preventDefault();
            setIsOpen(false);
        };
        document.addEventListener('keydown', handleEsc, true);
        return () => document.removeEventListener('keydown', handleEsc, true);
    }, [isOpen]);

    const handleSelect = async (code: string) => {
        const resolvedCode = resolveSupportedLanguageCode(code, currentLangCode);
        if (resolvedCode === currentLangCode) {
            setIsOpen(false);
            setSearchQuery('');
            return;
        }

        await i18n.changeLanguage(resolvedCode);
        const selectedLanguage = LANGUAGE_OPTIONS.find((option) => option.code === resolvedCode) || null;
        onLanguageChange?.(selectedLanguage);
        setIsOpen(false);
        setSearchQuery('');
    };

    const renderLanguageButton = (language: LanguageOption) => (
        <button
            key={language.code}
            type="button"
            onClick={() => handleSelect(language.code)}
            aria-current={currentLangCode === language.code ? 'true' : undefined}
            className="menu-item"
        >
            <span className="truncate" lang={language.code}>{language.label}</span>
            {currentLangCode === language.code && <Check aria-hidden="true" />}
        </button>
    );

    const triggerButton = (
        <button
            type="button"
            onClick={() => setIsOpen(!isOpen)}
            aria-haspopup="dialog"
            aria-expanded={isOpen}
            aria-label={t('settings.select_language_aria', {
                language: currentLang.label,
                defaultValue: 'Select language. Current: {{language}}'
            })}
            className={`language-trigger is-${variant} ${showLabel ? '' : 'is-icon'} ${className}`.replace(/\s+/g, ' ').trim()}
        >
            <Globe aria-hidden="true" />
            {showLabel && <span className="truncate">{currentLang.label}</span>}
            {showLabel && showCodeBadge && <small>{currentLangCode.toUpperCase()}</small>}
            {showLabel && variant !== 'minimal' && <ChevronDown aria-hidden="true" className="language-chevron" />}
        </button>
    );

    return (
        <div className="relative min-w-0">
            {showTooltip ? (
                <Tooltip
                    label={t('settings.select_language_tooltip', {
                        language: currentLang.label,
                        defaultValue: 'Change language. Current: {{language}}'
                    })}
                >
                    {triggerButton}
                </Tooltip>
            ) : triggerButton}

            {isOpen && typeof document !== 'undefined' && createPortal(
                <div
                    data-language-switcher-portal="true"
                    className="dialog-scrim"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setIsOpen(false);
                        }
                    }}
                >
                    <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className="dialog language-dialog">
                        <SheetGrip onClose={() => setIsOpen(false)} />
                        <header className="dialog-head">
                            <div><h2 id={titleId}>{t('settings.select_language')}</h2></div>
                            <button type="button" onClick={() => setIsOpen(false)} aria-label={t('common.close')} className="icon-btn">
                                <X aria-hidden="true" />
                            </button>
                        </header>

                        <label className="language-search">
                            <Search aria-hidden="true" />
                            <input
                                data-autofocus={focusSearch || undefined}
                                type="text"
                                placeholder={t('common.search')}
                                aria-label={t('common.search')}
                                value={searchQuery}
                                onChange={(event) => setSearchQuery(event.target.value)}
                                autoComplete="off"
                                spellCheck={false}
                                className="input-field"
                            />
                            {searchQuery && (
                                <button type="button" onClick={() => setSearchQuery('')} aria-label={t('common.clear', { defaultValue: 'Clear search' })}>
                                    <X aria-hidden="true" />
                                </button>
                            )}
                        </label>

                        <div className="language-list">
                            {searchQuery ? filteredLanguages.map(renderLanguageButton) : (
                                <>
                                    {frequentLanguages.map(renderLanguageButton)}
                                    <hr />
                                    {otherLanguages.map(renderLanguageButton)}
                                </>
                            )}
                            {filteredLanguages.length === 0 && (
                                <p>{t('settings.no_language_found', { defaultValue: 'No language matched that search.' })}</p>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </div>
    );
}
