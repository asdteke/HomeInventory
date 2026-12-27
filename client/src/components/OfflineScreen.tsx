import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WifiOff } from 'lucide-react';
import { BRAND_NAME } from '../constants/branding';
import { useAuth } from '../context/AuthContext';

/** Oturum açıkken sunucuya ulaşılamadı; bağlantı gelince kendiliğinden devam eder. */
export default function OfflineScreen() {
    const { t } = useTranslation();
    const { refreshUser } = useAuth();
    const [busy, setBusy] = useState(false);
    const retry = async () => {
        setBusy(true);
        await refreshUser();
        setBusy(false);
    };
    const retryRef = useRef(retry);
    retryRef.current = retry;
    useEffect(() => {
        const again = () => { if (document.visibilityState === 'visible') void retryRef.current(); };
        window.addEventListener('online', again);
        document.addEventListener('visibilitychange', again);
        return () => {
            window.removeEventListener('online', again);
            document.removeEventListener('visibilitychange', again);
        };
    }, []);
    return (
        <main className="offline">
            <WifiOff aria-hidden="true" />
            <h1>{t('offline.title', { defaultValue: 'No connection' })}</h1>
            <p>{t('offline.body', { brandName: BRAND_NAME, defaultValue: 'Your {{brandName}} server can’t be reached. It will open by itself when the connection returns.' })}</p>
            <button type="button" className="btn-secondary" onClick={retry} disabled={busy}>{t('common.retry')}</button>
        </main>
    );
}
