import { useState, useEffect, useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { resolveVerifiedLegalTranslationLanguage } from '../utils/legalTranslations';

const COOKIE_NOTICE_KEYS = [
    'cookies.banner_text',
    'cookies.accept',
    'cookies.learn_more'
];

export default function CookieBanner() {
    const { i18n } = useTranslation();
    const location = useLocation();
    const textId = useId();
    const [isVisible, setIsVisible] = useState(false);
    const legalLanguage = resolveVerifiedLegalTranslationLanguage(i18n, COOKIE_NOTICE_KEYS);
    const legalT = i18n.getFixedT(legalLanguage);

    useEffect(() => {
        const dismissed = localStorage.getItem('cookie_notice_dismissed');
        const legacyConsent = localStorage.getItem('cookie_consent');
        if (!dismissed && !legacyConsent) {
            setIsVisible(true);
        }
    }, []);

    const handleAccept = () => {
        localStorage.setItem('cookie_notice_dismissed', 'true');
        setIsVisible(false);
    };

    if (!isVisible || location.pathname === '/legal-consent') return null;

    return (
        <section className="cookie-note" aria-labelledby={textId}>
            <p id={textId}>{legalT('cookies.banner_text')}</p>
            <div>
                <button type="button" onClick={handleAccept} className="btn-primary btn-sm">{legalT('cookies.accept')}</button>
                <Link to="/privacy-policy" target="_blank" rel="noopener noreferrer" className="btn-ghost btn-sm">{legalT('cookies.learn_more')}</Link>
            </div>
        </section>
    );
}
