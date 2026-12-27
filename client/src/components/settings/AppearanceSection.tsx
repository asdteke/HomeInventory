import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTheme, type Theme } from '../../context/ThemeContext';
import LanguageSwitcher from '../LanguageSwitcher';
import SegmentedToggle from '../SegmentedToggle';
import { useInstall } from '../../lib/install';
import { Row } from './parts';

export default function AppearanceSection() {
    const { t } = useTranslation();
    const { theme, setTheme } = useTheme();
    const { mode, install } = useInstall();
    return (
        <>
            <Row className="set-short" title={t('settings.theme.title')}>
                <SegmentedToggle
                    ariaLabel={t('settings.theme.title')}
                    value={theme}
                    onChange={(value) => setTheme(value as Theme)}
                    options={[
                        { value: 'light', label: t('settings.theme.light'), icon: Sun, ariaLabel: t('settings.theme.light_aria') },
                        { value: 'dark', label: t('settings.theme.dark'), icon: Moon, ariaLabel: t('settings.theme.dark_aria') }
                    ]}
                />
            </Row>
            <Row className="set-short" title={t('settings.language')}>
                <LanguageSwitcher showTooltip={false} className="set-language" />
            </Row>
            {mode && (
                <Row
                    title={t('settings.install.title', { defaultValue: 'Install as an app' })}
                    detail={mode === 'apple' ? t('settings.install.apple', { defaultValue: 'In Safari, tap Share, then Add to Home Screen.' }) : undefined}
                >
                    {mode === 'prompt' && <button type="button" className="btn-secondary" onClick={install}>{t('settings.install.action', { defaultValue: 'Install' })}</button>}
                </Row>
            )}
        </>
    );
}
