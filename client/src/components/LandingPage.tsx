import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Check, Moon, Sun } from 'lucide-react';
import BrandLogo from './BrandLogo';
import LanguageSwitcher from './LanguageSwitcher';
import SegmentedToggle from './SegmentedToggle';
import BoxScene from './landing/BoxScene';
import PhotoWall from './landing/PhotoWall';
import Scrambled from './landing/Scrambled';
import { daysFromNow, demoItems } from './landing/demo';
import { BRAND_KEY, BRAND_NAME } from '../constants/branding';
import { useTheme } from '../context/ThemeContext';
import { formatDateForLanguage } from '../utils/appFormatting';

const REPOSITORY = 'https://github.com/asdteke/HomeInventory';

const LOANS = [
    { id: 'drill', person: 'Alex', due: 6 },
    { id: 'suitcase', person: 'Mia', due: -3 },
    { id: 'books', person: 'Sam', due: 12 }
];

const SECRETS = [
    { id: 'passport', label: 'Passport number', plain: 'U 0472 9185', sealed: 'q9Vx2LkT7mBz4RwJ+c' },
    { id: 'door', label: 'Door code', plain: '7714', sealed: 'Hf3+YpD8sNvK2aQe' },
    { id: 'wifi', label: 'Wi-Fi password', plain: 'kettle-moss-42', sealed: 'tW6/bGnZ5uXrC1jPh9Ld' }
];

export default function LandingPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const { isDark, toggleTheme } = useTheme();
    const items = useMemo(() => demoItems(t, language), [t, language]);
    const [returned, setReturned] = useState<string[]>([]);
    const [side, setSide] = useState('you');
    const startLabel = t('landing.start', { defaultValue: 'Create an account' });

    return (
        <div className="landing">
            <header className="landing-top">
                <Link to="/" aria-label={BRAND_NAME}><BrandLogo variant="full" size="sm" /></Link>
                <div>
                    <LanguageSwitcher variant="minimal" showLabel={false} />
                    <button type="button" className="icon-btn" onClick={toggleTheme} aria-label={isDark ? t('theme.light') : t('theme.dark')}>
                        {isDark ? <Sun /> : <Moon />}
                    </button>
                    <Link to="/login" className="btn-secondary">{t('landing.nav.login')}</Link>
                </div>
            </header>

            <main>
                <section className="landing-hero">
                    <h1>{t('landing.title', { defaultValue: 'Know where everything in your home is.' })}</h1>
                    <div>
                        <p>{t('landing.lead', { defaultValue: 'Take a photo and pick a room. When you need the drill, just search for it.' })}</p>
                        <Link to="/register" className="btn-primary">{startLabel}</Link>
                    </div>
                </section>
                <PhotoWall items={items} />

                <section className="landing-part">
                    <div className="landing-head">
                        <h2>{t('landing.boxes.title', { defaultValue: 'See inside the box without opening it.' })}</h2>
                        <p>{t('landing.boxes.text', { defaultValue: 'Stick a label on it and scan it with your phone. Try one of these.' })}</p>
                    </div>
                    <BoxScene items={items} />
                </section>

                <section className="landing-part landing-split">
                    <div className="landing-head">
                        <h2>{t('landing.loans.title', { defaultValue: 'Remember who has it.' })}</h2>
                        <p>{t('landing.loans.text', { defaultValue: 'Note who borrowed it and when it is due back. You get a reminder when the day passes.' })}</p>
                    </div>
                    <ul className="landing-loans">
                        {LOANS.map(({ id, person, due }) => {
                            const item = items.find((entry) => entry.id === id)!;
                            const back = returned.includes(id);
                            return (
                                <li key={id} className={back ? 'is-back' : ''}>
                                    <span className="photo"><img src={item.photo} alt="" width={640} height={640} loading="lazy" /></span>
                                    <span className="landing-loan-copy">
                                        <strong>{item.name}</strong>
                                        <small>{back ? item.room : t('inventory.borrow.borrowed_to', { name: person })}</small>
                                    </span>
                                    {!back && (
                                        <span className={due < 0 ? 'is-warn' : ''}>
                                            {due < 0 ? t('inventory.borrow.overdue_badge') : formatDateForLanguage(daysFromNow(due), language, { day: 'numeric', month: 'short' })}
                                        </span>
                                    )}
                                    <button type="button" aria-pressed={back} aria-label={`${t('inventory.borrow.mark_returned')}: ${item.name}`} onClick={() => setReturned(back ? returned.filter((entry) => entry !== id) : [...returned, id])}><Check /></button>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <section className="landing-part">
                    <div className="landing-head is-wide">
                        <h2>{t('landing.vault.title', { defaultValue: 'Only you can read your vault.' })}</h2>
                        <p>{t('landing.vault.text', { defaultValue: 'It is encrypted on your own device. All the server ever sees is noise.' })}</p>
                        <SegmentedToggle
                            ariaLabel={t('landing.vault.title', { defaultValue: 'Only you can read your vault.' })}
                            value={side}
                            onChange={(value) => setSide(value)}
                            options={[{ value: 'you', label: t('landing.vault.you', { defaultValue: 'You' }) }, { value: 'server', label: t('landing.vault.server', { defaultValue: 'The server' }) }]}
                        />
                    </div>
                    <dl className="landing-secrets">
                        {SECRETS.map(({ id, label, plain, sealed }) => (
                            <div key={id}><dt>{t(`landing.vault.${id}`, { defaultValue: label })}</dt><dd><Scrambled value={side === 'you' ? plain : sealed} /></dd></div>
                        ))}
                    </dl>
                </section>

                {BRAND_KEY === 'homeinventory' && (
                    <section className="landing-part">
                        <div className="landing-head">
                            <h2>{t('landing.own.title', { defaultValue: 'It runs on your own computer.' })}</h2>
                            <p>{t('landing.own.text', { defaultValue: 'Your records stay with you. Free, open source, no subscription.' })}</p>
                        </div>
                        <ul className="landing-links">
                            {[
                                ['Mac, Windows, Linux', t('landing.own.download', { defaultValue: 'Download the app' }), `${REPOSITORY}/releases/latest`],
                                [t('landing.own.server', { defaultValue: 'Server or NAS' }), 'Docker', `${REPOSITORY}/blob/main/DOCKER.md`],
                                [t('landing.own.source', { defaultValue: 'Source code' }), 'GitHub', REPOSITORY]
                            ].map(([name, action, href]) => (
                                <li key={href}><a href={href} target="_blank" rel="noreferrer"><strong>{name}</strong><span>{action}</span><ArrowUpRight className="rtl:-scale-x-100" aria-hidden="true" /></a></li>
                            ))}
                        </ul>
                    </section>
                )}

                <section className="landing-end">
                    <h2>{t('landing.end', { defaultValue: 'Start with one room.' })}</h2>
                    <Link to="/register" className="btn-primary">{startLabel}</Link>
                </section>
            </main>

            <footer className="landing-foot">
                <span>© {new Date().getFullYear()} {BRAND_NAME}</span>
                <Link to="/privacy-policy">{t('legal.privacy_policy_title')}</Link>
                <Link to="/terms-of-service">{t('legal.terms_of_service_title')}</Link>
            </footer>
        </div>
    );
}
