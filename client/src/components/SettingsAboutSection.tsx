import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
    APP_VERSION,
    BRAND_NAME,
    SUPPORT_CONTACT_LABEL,
    SUPPORT_CONTACT_URL
} from '../constants/branding';

export default function SettingsAboutSection() {
    const { t } = useTranslation();
    const external = SUPPORT_CONTACT_URL.startsWith('http');
    const feedbackSubject = t('settings.about.feedback_subject', { brandName: BRAND_NAME });

    return (
        <>
            <dl className="facts">
                <div><dt>{BRAND_NAME}</dt><dd>{APP_VERSION}</dd></div>
                <div>
                    <dt>{t('common.help_support')}</dt>
                    <dd>
                        <a
                            href={SUPPORT_CONTACT_URL.startsWith('mailto:')
                                ? `${SUPPORT_CONTACT_URL}?subject=${encodeURIComponent(feedbackSubject)}`
                                : SUPPORT_CONTACT_URL}
                            target={external ? '_blank' : undefined}
                            rel={external ? 'noreferrer' : undefined}
                            aria-label={`${t('settings.about.feedback')}: ${SUPPORT_CONTACT_LABEL}`}
                        >
                            {SUPPORT_CONTACT_LABEL}
                        </a>
                    </dd>
                </div>
            </dl>
            <p className="set-note">{t('settings.about.beta_body', { brandName: BRAND_NAME })}</p>
            <nav className="set-links" aria-label={t('settings.about.legal_title')}>
                <Link to="/terms-of-service" className="text-link">{t('settings.about.terms_link')}</Link>
                <Link to="/privacy-policy" className="text-link">{t('settings.about.privacy_link')}</Link>
            </nav>
        </>
    );
}
