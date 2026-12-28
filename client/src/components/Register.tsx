import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { Trans, useTranslation } from 'react-i18next';
import { useAuth } from '../context/AuthContext';
import { SUPPORT_CONTACT_URL } from '../constants/branding';
import { getPasswordGuidanceMessage, MIN_PASSWORD_LENGTH, validatePasswordStrengthClient } from '../utils/passwordValidation';
import { resolveVerifiedLegalTranslationLanguage } from '../utils/legalTranslations';
import AccessShell, { AccessField, AccessMessage } from './AccessShell';
import HouseKeyModal from './HouseKeyModal';
import ModalDialog from './ModalDialog';
import PageLink from './PageLink';
import { PremiumCheckbox } from './PremiumCheckbox';
import RecoveryKeyModal from './RecoveryKeyModal';

const LEGAL_REGISTER_KEYS = [
    'legal.register_consent',
    'legal.consent_required',
    'legal.terms_of_service_title',
    'legal.privacy_policy_title'
];

const isRtl = () => document.documentElement.dir === 'rtl';

function isValidEmail(value: string): boolean {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

export default function Register() {
    const { t, i18n } = useTranslation();
    const [formData, setFormData] = useState({
        username: '',
        email: '',
        password: '',
        confirmPassword: '',
        house_key: ''
    });
    const [legalAccepted, setLegalAccepted] = useState(false);
    const [mode, setMode] = useState<'create' | 'join'>('create');
    const [modeDragProgress, setModeDragProgress] = useState<number | null>(null);
    const modeTrackRef = useRef<HTMLDivElement | null>(null);
    const modeDragRef = useRef<{
        pointerId: number;
        startX: number;
        startProgress: number;
        currentProgress: number;
        travel: number;
    } | null>(null);
    const suppressModeClickRef = useRef(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showKeyModal, setShowKeyModal] = useState(false);
    const [showEmailVerificationModal, setShowEmailVerificationModal] = useState(false);
    const [showRecoveryKeyModal, setShowRecoveryKeyModal] = useState(false);
    const [generatedKey, setGeneratedKey] = useState('');
    const [generatedRecoveryKey, setGeneratedRecoveryKey] = useState('');
    const [showHouseKeyAfterRecovery, setShowHouseKeyAfterRecovery] = useState(false);

    const { register, refreshUser } = useAuth();
    const navigate = useNavigate();
    const isTurkish = String(i18n.resolvedLanguage || i18n.language || 'en').toLowerCase().startsWith('tr');
    const legalLanguage = resolveVerifiedLegalTranslationLanguage(i18n, LEGAL_REGISTER_KEYS);
    const legalT = i18n.getFixedT(legalLanguage);
    const passwordGuidance = getPasswordGuidanceMessage(t);

    const supportLabel = t('auth.login.support_link', {
        defaultValue: isTurkish ? 'Destek ekibiyle iletişime geçin' : 'Contact support'
    });

    const modeOptions = [
        { value: 'create' as const, label: t('auth.register.create_house') },
        { value: 'join' as const, label: t('auth.register.join_house') }
    ];

    const visualMode = modeDragProgress === null
        ? mode
        : (modeDragProgress >= 0.5 ? 'join' : 'create');
    const handleModePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
        if (!event.isPrimary || event.button !== 0) {
            return;
        }

        const track = modeTrackRef.current;
        if (!track) {
            return;
        }

        modeDragRef.current = {
            pointerId: event.pointerId,
            startX: event.clientX,
            startProgress: mode === 'join' ? 1 : 0,
            currentProgress: mode === 'join' ? 1 : 0,
            travel: Math.max(track.getBoundingClientRect().width / 2, 1)
        };
        suppressModeClickRef.current = false;
        setModeDragProgress(mode === 'join' ? 1 : 0);
        track.setPointerCapture(event.pointerId);
    };

    const handleModePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
        const drag = modeDragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) {
            return;
        }

        const delta = (event.clientX - drag.startX) * (isRtl() ? -1 : 1);
        if (Math.abs(delta) > 5) {
            suppressModeClickRef.current = true;
        }

        drag.currentProgress = Math.min(1, Math.max(0, drag.startProgress + (delta / drag.travel)));
        setModeDragProgress(drag.currentProgress);
    };

    const finishModeDrag = (event: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
        const drag = modeDragRef.current;
        if (!drag || drag.pointerId !== event.pointerId) {
            return;
        }

        if (modeTrackRef.current?.hasPointerCapture(event.pointerId)) {
            modeTrackRef.current.releasePointerCapture(event.pointerId);
        }

        if (!cancelled) {
            const trackBounds = modeTrackRef.current?.getBoundingClientRect();
            const clickProgress = trackBounds
                ? Math.min(1, Math.max(0, (isRtl() ? trackBounds.right - event.clientX : event.clientX - trackBounds.left) / Math.max(trackBounds.width, 1)))
                : drag.currentProgress;
            const finalProgress = suppressModeClickRef.current ? drag.currentProgress : clickProgress;
            const nextMode = finalProgress >= 0.5 ? 'join' : 'create';
            setMode(nextMode);
            setError('');
        }

        modeDragRef.current = null;
        setModeDragProgress(null);
    };

    const handleChange = ({ target: { name, value } }: React.ChangeEvent<HTMLInputElement>) => {
        setError('');
        setFormData((current) => ({ ...current, [name]: value }));
    };

    const resolvePasswordServerError = (payload: any) => {
        const firstCode = Array.isArray(payload?.passwordErrorCodes) ? payload.passwordErrorCodes[0] : '';
        if (!firstCode) {
            return '';
        }

        return t(`auth.password_errors.${firstCode}`, {
            min: MIN_PASSWORD_LENGTH,
            defaultValue: payload?.error || ''
        });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!formData.username.trim() || !formData.email.trim() || !formData.password || !formData.confirmPassword) {
            setError(t('auth.fill_all_fields', { defaultValue: 'Tüm alanları doldurun' }));
            return;
        }

        if (!isValidEmail(formData.email)) {
            setError(t('auth.invalid_email', { defaultValue: 'Geçerli bir e-posta adresi girin' }));
            return;
        }

        if (formData.password !== formData.confirmPassword) {
            setError(t('auth.register.passwords_mismatch'));
            return;
        }

        const passwordValidation = validatePasswordStrengthClient(formData.password, t);
        if (!passwordValidation.valid) {
            setError(passwordValidation.error || '');
            return;
        }

        if (mode === 'join' && !formData.house_key) {
            setError(t('auth.register.key_required'));
            return;
        }

        if (!legalAccepted) {
            setError(legalT('legal.consent_required'));
            return;
        }

        setLoading(true);
        try {
            const result = await register(
                formData.username,
                formData.email,
                formData.password,
                mode,
                mode === 'join' ? formData.house_key : null,
                {
                    acceptedTerms: true,
                    acknowledgedPrivacyNotice: true
                }
            );

            if (result.requiresEmailVerification) {
                if (result.isNewHouse && result.house_key) {
                    setGeneratedKey(result.house_key);
                }
                setShowEmailVerificationModal(true);
                return;
            }

            if (result.newRecoveryKey) {
                setGeneratedRecoveryKey(result.newRecoveryKey);
                if (result.isNewHouse && result.house_key) {
                    setGeneratedKey(result.house_key);
                    setShowHouseKeyAfterRecovery(true);
                }
                setShowRecoveryKeyModal(true);
                return;
            }

            if (result.isNewHouse && result.house_key) {
                setGeneratedKey(result.house_key);
                setShowKeyModal(true);
                return;
            }

            if (result.user) {
                await refreshUser();
                navigate('/');
            }
        } catch (err: any) {
            const payload = err.response?.data;
            setError(resolvePasswordServerError(payload) || payload?.error || err.message || t('common.error'));
        } finally {
            setLoading(false);
        }
    };

    const handleCloseModal = async () => {
        setShowKeyModal(false);
        await refreshUser();
        navigate('/');
    };

    const handleRecoveryKeyConfirm = async () => {
        setShowRecoveryKeyModal(false);

        if (showHouseKeyAfterRecovery && generatedKey) {
            setShowHouseKeyAfterRecovery(false);
            setShowKeyModal(true);
            return;
        }

        await refreshUser();
        navigate('/');
    };

    const handleEmailVerificationModalClose = () => {
        setShowEmailVerificationModal(false);
        navigate('/login');
    };

    const modeProgress = modeDragProgress ?? (mode === 'join' ? 1 : 0);

    return (
        <AccessShell
            title={t('auth.register.form_title')}
            footer={<a href={SUPPORT_CONTACT_URL} target="_blank" rel="noreferrer">{supportLabel}</a>}
        >
            <form onSubmit={handleSubmit} noValidate>
                <div
                    ref={modeTrackRef}
                    className={`segmented mode-switch ${modeDragProgress !== null ? 'is-dragging' : ''}`}
                    role="tablist"
                    aria-label={t('auth.register.mode_label')}
                    onPointerDown={handleModePointerDown}
                    onPointerMove={handleModePointerMove}
                    onPointerUp={(event) => finishModeDrag(event)}
                    onPointerCancel={(event) => finishModeDrag(event, true)}
                    onClickCapture={(event) => {
                        if (suppressModeClickRef.current) {
                            event.preventDefault();
                            event.stopPropagation();
                            suppressModeClickRef.current = false;
                        }
                    }}
                >
                    <span aria-hidden="true" className="mode-switch-thumb" style={{ '--at': modeProgress } as React.CSSProperties} />
                    {modeOptions.map((option) => (
                        <button
                            key={option.value}
                            type="button"
                            role="tab"
                            aria-selected={mode === option.value}
                            onClick={() => {
                                setMode(option.value);
                                setError('');
                            }}
                            className={visualMode === option.value ? 'is-active' : ''}
                        >
                            {option.label}
                        </button>
                    ))}
                </div>

                {mode === 'join' && (
                    <AccessField
                        label={t('auth.register.house_key')}
                        name="house_key"
                        value={formData.house_key}
                        onChange={handleChange}
                        className="access-mono"
                        placeholder={t('auth.register.house_key_placeholder')}
                        autoComplete="off"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        required
                    />
                )}
                <AccessField
                    label={t('auth.register.username')}
                    name="username"
                    value={formData.username}
                    onChange={handleChange}
                    autoComplete="username"
                    autoCapitalize="off"
                    spellCheck={false}
                    required
                />
                <AccessField
                    label={t('auth.register.email')}
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    autoComplete="email"
                    required
                />
                <AccessField
                    label={t('auth.register.password')}
                    type="password"
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    autoComplete="new-password"
                    minLength={MIN_PASSWORD_LENGTH}
                    hint={passwordGuidance}
                    required
                />
                <AccessField
                    label={t('auth.register.password_confirm')}
                    type="password"
                    name="confirmPassword"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    autoComplete="new-password"
                    required
                />

                <label className="access-check">
                    <PremiumCheckbox
                        checked={legalAccepted}
                        onChange={(event) => {
                            setError('');
                            setLegalAccepted(event.target.checked);
                        }}
                        required
                    />
                    <span>
                        <Trans
                            t={legalT}
                            i18nKey="legal.register_consent"
                            components={{
                                1: <Link to="/terms-of-service" target="_blank" />,
                                2: <Link to="/privacy-policy" target="_blank" />
                            }}
                        />
                    </span>
                </label>

                <AccessMessage>{error}</AccessMessage>
                <button type="submit" disabled={loading} className="btn-primary">
                    {loading ? t('auth.register.submitting') : (mode === 'create' ? t('auth.register.submit_create') : t('auth.register.submit_join'))}
                </button>
            </form>

            <p className="access-switch">
                {t('auth.register.already_have_account')}{' '}
                <PageLink to="/login">{t('auth.register.login_link')}</PageLink>
            </p>

            {showKeyModal && (
                <HouseKeyModal
                    houseKey={generatedKey}
                    title={t('auth.register.modals.key_created.title')}
                    subtitle={t('auth.register.modals.key_created.subtitle')}
                    warning={t('auth.register.modals.key_created.warning')}
                    confirmLabel={t('auth.register.modals.key_created.button')}
                    onConfirm={handleCloseModal}
                />
            )}

            {showRecoveryKeyModal && (
                <RecoveryKeyModal
                    recoveryKey={generatedRecoveryKey}
                    title={t('auth.recovery_key_modal.register_title')}
                    subtitle={t('auth.recovery_key_modal.subtitle')}
                    warning={t('auth.recovery_key_modal.warning')}
                    confirmLabel={t('auth.recovery_key_modal.confirm')}
                    onConfirm={handleRecoveryKeyConfirm}
                />
            )}

            <ModalDialog
                isOpen={showEmailVerificationModal}
                title={t('auth.register.modals.email_verification.title')}
                onClose={handleEmailVerificationModalClose}
                widthClassName="max-w-md"
                footer={(
                    <button type="button" onClick={handleEmailVerificationModalClose} className="btn-primary">
                        {t('auth.register.modals.email_verification.button')}
                    </button>
                )}
            >
                <div className="access-verify">
                    <p><Trans i18nKey="auth.register.modals.email_verification.step_1" values={{ email: formData.email }} components={{ 1: <strong /> }} /></p>
                    <p><Trans i18nKey="auth.register.modals.email_verification.step_2" components={{ 1: <strong /> }} /></p>
                    <p><Trans i18nKey="auth.register.modals.email_verification.step_3" components={{ 1: <strong /> }} /></p>
                    {generatedKey && <p>{t('auth.register.modals.email_verification.key_note')}</p>}
                    <small>{t('auth.register.modals.email_verification.spam_note')}</small>
                </div>
            </ModalDialog>
        </AccessShell>
    );
}
