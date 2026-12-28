import { ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { glass } from '../lib/glass';
import { transitionPage } from '../lib/pageTransition';

/** Alt sayfanın sol üstündeki geri düğmesi. Uygulama içinde geçmiş yoksa `fallback` açılır. */
export default function BackButton({ fallback }: { fallback: string }) {
    const { t } = useTranslation();
    const navigate = useNavigate();
    const goBack = () => transitionPage(() => {
        if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
        else navigate(fallback, { replace: true });
    });
    return <button type="button" className="back-button round glass" ref={glass} onClick={goBack} aria-label={t('common.back')}><ChevronLeft className="rtl:-scale-x-100" /></button>;
}
