import { useEffect, useState } from 'react';
import axios from 'axios';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

// Self-hosted installs: tells admins when a newer GitHub release exists.
// The server only contacts GitHub when this component asks (and caches the
// answer); UPDATE_CHECK=false turns that off and this renders nothing.

const DISMISSED_UPDATE_KEY = 'admin_update_notice_dismissed_version';
const DOCKER_UPGRADE_COMMAND = 'docker compose pull && docker compose up -d';

interface UpdateStatus {
    status: 'ok' | 'unknown' | 'disabled';
    currentVersion: string;
    latestVersion: string | null;
    releaseUrl: string | null;
    updateAvailable: boolean;
}

function readDismissedVersion(): string {
    try {
        return window.localStorage.getItem(DISMISSED_UPDATE_KEY) || '';
    } catch {
        return '';
    }
}

function isSafeReleaseUrl(value: string | null): value is string {
    return typeof value === 'string' && value.startsWith('https://github.com/asdteke/HomeInventory/releases/');
}

export default function AdminUpdateNotice() {
    const { t: tRaw } = useTranslation();
    const t = tRaw as any;
    const [update, setUpdate] = useState<UpdateStatus | null>(null);
    const [dismissedVersion, setDismissedVersion] = useState(readDismissedVersion);

    useEffect(() => {
        let cancelled = false;

        axios.get('/api/admin/update-status')
            .then((response) => {
                if (!cancelled) {
                    setUpdate(response.data);
                }
            })
            .catch(() => {
                // The notice is optional; failures must never disturb the admin panel.
            });

        return () => {
            cancelled = true;
        };
    }, []);

    if (
        !update
        || update.status !== 'ok'
        || !update.updateAvailable
        || !update.latestVersion
        || !isSafeReleaseUrl(update.releaseUrl)
        || dismissedVersion === update.latestVersion
    ) {
        return null;
    }

    const latestVersion = update.latestVersion;

    const handleDismiss = () => {
        setDismissedVersion(latestVersion);
        try {
            window.localStorage.setItem(DISMISSED_UPDATE_KEY, latestVersion);
        } catch {
            // Storage can be blocked; the dismissal then lasts until the page reloads.
        }
    };

    const dismissLabel = t('updateNotice.dismiss', { version: latestVersion });

    return (
        <div role="status" aria-live="polite" className="notice adm-update">
            <div className="min-w-0 flex-1">
                <p className="font-semibold">{t('updateNotice.title', { latest: latestVersion, current: update.currentVersion })}</p>
                <p>{t('updateNotice.docker_hint')}</p>
                <code>{DOCKER_UPGRADE_COMMAND}</code>
                <a href={update.releaseUrl} target="_blank" rel="noopener noreferrer" className="text-link">{t('updateNotice.release_notes')}</a>
            </div>
            <button type="button" onClick={handleDismiss} aria-label={dismissLabel} title={dismissLabel} className="icon-btn"><X /></button>
        </div>
    );
}
