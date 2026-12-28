import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { ChevronLeft, Search, X } from 'lucide-react';
import { glass } from '../../lib/glass';
import { morph } from '../../lib/pageTransition';
import { formatDateForLanguage, formatNumberForLanguage } from '../../utils/appFormatting';
import { daysFromNow, fold, type DemoItem } from './demo';

const GAP = 14;
const CAPTION = 62;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Sayfa açılırken eşyalar bu kadar dağınık durur, sonra yerlerine oturur. */
const MESS = [[-34, 46, -9], [22, -30, 7], [-12, 58, 5], [40, 20, -6], [-28, -22, 8], [18, 52, -11], [-40, -34, 6], [30, 38, 10], [-16, -44, -7], [36, -26, 5], [-26, 30, 9], [14, -50, -5]];

export default function PhotoWall({ items }: { items: DemoItem[] }) {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const stageRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    const [settled, setSettled] = useState(false);
    const [query, setQuery] = useState('');
    const [touched, setTouched] = useState(false);
    const [openId, setOpenId] = useState('');
    const shown = items.find((item) => item.id === openId);

    useEffect(() => {
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(stageRef.current!);
        return () => observer.disconnect();
    }, []);

    // Fotoğraflar inmeden toplanmasınlar.
    useEffect(() => {
        let active = true;
        const images = Array.from(stageRef.current!.querySelectorAll('img'));
        const ready = Promise.all(images.map((image) => image.decode().catch(() => undefined)));
        const timeout = new Promise((resolve) => { window.setTimeout(resolve, 1500); });
        void Promise.race([ready, timeout]).then(() => window.setTimeout(() => active && setSettled(true), calm() ? 0 : 420));
        return () => { active = false; };
    }, []);

    // Ziyaretçi dokunana kadar arama kendi kendine dener.
    const kitchen = items.find((item) => item.id === 'kettle')!.room;
    const camera = items.find((item) => item.id === 'camera')!.name;
    const electronics = items.find((item) => item.id === 'radio')!.category;
    useEffect(() => {
        if (!settled || touched || calm()) return undefined;
        let active = true;
        const pause = (ms: number) => new Promise((resolve) => { window.setTimeout(resolve, ms); });
        const waitUntilSeen = async () => {
            for (;;) {
                const box = stageRef.current?.getBoundingClientRect();
                if (!active || (document.visibilityState === 'visible' && box && box.bottom > 160)) return;
                await pause(600);
            }
        };
        (async () => {
            await pause(1900);
            for (const word of [kitchen, camera, electronics]) {
                const letters = Array.from(word);
                await waitUntilSeen();
                for (let length = 1; length <= letters.length && active; length += 1) {
                    setQuery(letters.slice(0, length).join(''));
                    await pause(85);
                }
                await pause(2300);
                if (!active) return;
                setQuery('');
                await pause(1500);
                if (!active) return;
            }
        })();
        return () => { active = false; };
    }, [settled, touched, kitchen, camera, electronics]);

    const columns = width >= 1000 ? 6 : width >= 700 ? 4 : 3;
    const size = (width - GAP * (columns - 1)) / columns;
    const caption = columns === 3 ? 48 : CAPTION;
    const rows = Math.ceil(items.length / columns);
    const needle = fold(query);
    const matches = useMemo(() => items.filter((item) => needle.split(/\s+/).every((word) => item.haystack.includes(word))), [items, needle]);

    const open = (id: string, target: HTMLElement) => {
        setTouched(true);
        morph(target.querySelector<HTMLElement>('.photo'), () => flushSync(() => setOpenId(id)), () => document.querySelector<HTMLElement>('.landing-item .photo'));
    };
    const close = () => {
        const id = openId;
        morph(document.querySelector<HTMLElement>('.landing-item .photo'), () => flushSync(() => setOpenId('')), () => stageRef.current?.querySelector<HTMLElement>(`[data-item="${id}"] .photo`) || null);
        stageRef.current?.querySelector<HTMLElement>(`[data-item="${id}"]`)?.focus({ preventScroll: true });
    };

    return (
        <div className="landing-wall">
            <div ref={stageRef} className={`landing-stage ${settled ? 'is-settled' : ''}`} style={{ height: width ? rows * (size + caption) - 14 : undefined }}>
                {items.map((item, index) => {
                    const place = matches.indexOf(item);
                    const hidden = place < 0;
                    const slot = hidden ? index : place;
                    const [x, y, turn] = MESS[index % MESS.length];
                    const flip = document.documentElement.dir === 'rtl' ? -1 : 1;
                    const left = (slot % columns) * (size + GAP) * flip;
                    const top = Math.floor(slot / columns) * (size + caption);
                    return (
                        <button
                            key={item.id}
                            type="button"
                            data-item={item.id}
                            className="landing-card"
                            tabIndex={hidden ? -1 : 0}
                            aria-hidden={hidden}
                            style={{
                                width: size || undefined,
                                transform: settled
                                    ? `translate(${left}px, ${top}px) scale(${hidden ? 0.86 : 1})`
                                    : `translate(${left + (x / 100) * size}px, ${top + (y / 100) * size}px) rotate(${turn}deg)`,
                                opacity: hidden ? 0 : 1,
                                pointerEvents: hidden ? 'none' : undefined,
                                transitionDelay: settled && !query && !touched ? `${index * 22}ms` : '0ms',
                                zIndex: hidden ? 0 : 1
                            }}
                            onClick={(event) => open(item.id, event.currentTarget)}
                        >
                            <span className="photo"><img src={item.photo} alt="" width={640} height={640} decoding="async" /></span>
                            <strong>{item.name}</strong>
                            <small>{item.room}</small>
                        </button>
                    );
                })}
                {matches.length === 0 && <p className="landing-none">{t('inventory.empty_filter_title')}</p>}
            </div>

            <div className="landing-search-dock">
                <label className="landing-search glass" ref={glass}>
                    <Search aria-hidden="true" />
                    <input
                        type="search"
                        value={query}
                        aria-label={t('landing.search_label', { defaultValue: 'Search the sample home' })}
                        placeholder={t('landing.search_placeholder', { defaultValue: 'Try it: item or room' })}
                        onFocus={() => { if (!touched) { setTouched(true); setQuery(''); } }}
                        onChange={(event) => { setTouched(true); setQuery(event.target.value); }}
                        onKeyDown={(event) => { if (event.key === 'Escape') setQuery(''); }}
                    />
                    {query && touched && <button type="button" onClick={() => setQuery('')} aria-label={t('common.clear')}><X /></button>}
                </label>
            </div>

            {shown && <DemoItemPage item={shown} language={language} onClose={close} />}
        </div>
    );
}

/** Uygulamadaki eşya sayfasının aynısı, örnek veriyle. */
function DemoItemPage({ item, language, onClose }: { item: DemoItem; language: string; onClose: () => void }) {
    const { t } = useTranslation();
    const layerRef = useRef<HTMLDivElement>(null);
    const closeRef = useRef(onClose);
    closeRef.current = onClose;

    useEffect(() => {
        const layer = layerRef.current!;
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        layer.querySelector('button')?.focus({ preventScroll: true });
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape') closeRef.current();
            // İçeride tek denetim geri düğmesi; odak arkadaki sayfaya kaçmasın.
            if (event.key === 'Tab') event.preventDefault();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.body.style.overflow = overflow;
            document.removeEventListener('keydown', onKey);
        };
    }, []);

    const date = (value: Date) => formatDateForLanguage(value, language, { dateStyle: 'medium' });
    const facts = [
        [t('items.form.quantity'), item.quantity, item.low],
        [t('items.form.category'), item.category],
        [t('items.form.invoice_price'), item.price && formatNumberForLanguage(item.price, language, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })],
        [t('items.form.invoice_date'), item.bought && date(item.bought)],
        [t('items.form.warranty_expiry_date'), item.warranty && date(item.warranty)]
    ].filter(([, value]) => value);

    return (
        <div ref={layerRef} className="landing-item" role="dialog" aria-modal="true" aria-label={item.name}>
            <button type="button" ref={glass} className="back-button round glass" onClick={onClose} aria-label={t('common.back')}><ChevronLeft className="rtl:-scale-x-100" /></button>
            <article className="item-page">
                <div className="item-photo"><span className="photo"><img src={item.photo} alt="" /></span></div>
                <div className="item-body">
                    <header className="item-title"><h2>{item.name}</h2><p>{item.room}</p></header>
                    <div className="item-info">
                        {item.lent && (
                            <p className="item-state">
                                {t('inventory.borrow.borrowed_to', { name: 'Alex' })}
                                <small>{t('inventory.borrow.due_date_short', { date: date(daysFromNow(6)) })}</small>
                            </p>
                        )}
                        <dl className="facts mt-5">
                            {facts.map(([label, value, warn]) => <div key={String(label)}><dt>{label}</dt><dd className={warn ? 'is-warn' : ''}>{value}</dd></div>)}
                        </dl>
                    </div>
                </div>
            </article>
        </div>
    );
}
