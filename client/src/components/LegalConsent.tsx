import { useState } from 'react';
import axios from 'axios';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import AccessShell, { AccessMessage } from './AccessShell';
import { useAuth } from '../context/AuthContext';
import { resolveVerifiedLegalTranslationLanguage } from '../utils/legalTranslations';
import { PremiumCheckbox } from './PremiumCheckbox';

const LEGAL_CONSENT_KEYS = [
    'legal.consent_title',
    'legal.consent_subtitle',
    'legal.consent_notice',
    'legal.consent_checkbox',
    'legal.consent_submit',
    'legal.consent_submitting',
    'legal.consent_required',
    'legal.terms_of_service_title',
    'legal.privacy_policy_title'
];

export default function LegalConsent() {
    const { t, i18n } = useTranslation();
    const { refreshUser, markLegalAccepted, membershipState } = useAuth();
    const navigate = useNavigate();
    const [accepted, setAccepted] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(false);
    const [error, setError] = useState<string>('');
    const legalLanguage = resolveVerifiedLegalTranslationLanguage(i18n, LEGAL_CONSENT_KEYS);
    const legalT = i18n.getFixedT(legalLanguage);

    const handleSubmit = async (event: React.FormEvent) => {
        event.preventDefault();
        if (loading) return;

        if (!accepted) {
            setError(legalT('legal.consent_required'));
            return;
        }

        setLoading(true);
        setError('');

        try {
            await axios.post('/api/auth/legal-acceptance', {
                acceptedTerms: true,
                acknowledgedPrivacyNotice: true
            });
            markLegalAccepted();

            try {
                await refreshUser();
            } catch (refreshError: any) {
                if (refreshError?.response?.status !== 429) {
                    throw refreshError;
                }
            }

            if (membershipState === 'active') {
                navigate('/');
                return;
            }

            if (membershipState === 'pending_approval') {
                navigate('/house-access');
                return;
            }

            navigate('/google-house-select');
        } catch (requestError: any) {
            setError(requestError.response?.data?.error || requestError.message || t('common.error'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <AccessShell title={legalT('legal.consent_title')} description={legalT('legal.consent_notice')}>
            <div className="access-docs">
                <Link to="/terms-of-service" target="_blank" rel="noreferrer">
                    {legalT('legal.terms_of_service_title')}
                    <ArrowUpRight aria-hidden="true" />
                </Link>
                <Link to="/privacy-policy" target="_blank" rel="noreferrer">
                    {legalT('legal.privacy_policy_title')}
                    <ArrowUpRight aria-hidden="true" />
                </Link>
            </div>
            <form onSubmit={handleSubmit}>
                <label className="access-check">
                    <PremiumCheckbox checked={accepted} onChange={(event) => setAccepted(event.target.checked)} />
                    <span>{legalT('legal.consent_checkbox')}</span>
                </label>
                <AccessMessage>{error}</AccessMessage>
                <button type="submit" disabled={loading} className="btn-primary">
                    {loading ? legalT('legal.consent_submitting') : legalT('legal.consent_submit')}
                </button>
            </form>
        </AccessShell>
    );
}
