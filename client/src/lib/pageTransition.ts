/**
 * Sayfa geçişleri. Fotoğrafı taşıyan öğe `data-hero="<eşya id>"` ile işaretlenir;
 * tıklanan kart ile eşya sayfasındaki aynı fotoğraf tek parça gibi hareket eder.
 */
const wait = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });
const heroes = (id: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-hero="${id}"]`));

const HERO_MOTION = { duration: 440, easing: 'cubic-bezier(.25, 1, .3, 1)' };
const shapeOf = (element: HTMLElement) => ({ width: element.getBoundingClientRect().width, radius: getComputedStyle(element).borderTopLeftRadius });

/** Yüzen denetimin altına inecek fotoğraf taşınmaz; hareket boyunca üstte durup sonda altına düşerdi. */
const isCovered = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    return Array.from(document.querySelectorAll('.shell-tabs, .shell-tab-add, .shell-top, .filter-bar')).some((bar) => {
        const over = bar.getBoundingClientRect();
        return over.width > 0 && box.bottom > over.top && box.top < over.bottom && box.right > over.left && box.left < over.right;
    });
};

let settle: (() => void) | null = null;
let running: ViewTransition | null = null;
let carried: HTMLElement | null = null;
let opened: { id: string; index: number } | null = null;

/** Yeni sayfa ekrana yerleştiğinde Layout çağırır. */
export function pageCommitted(changedPage = false) {
    settle?.();
    if (changedPage && canTransition()) document.querySelector('.shell-content > div')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
}

export function canTransition() {
    return typeof document.startViewTransition === 'function'
        && document.visibilityState === 'visible'
        && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** `from` öğesi, `update` sonrasında `to()` öğesine dönüşür. */
export function morph(from: HTMLElement | null, update: () => void | Promise<void>, to: () => HTMLElement | null) {
    if (!canTransition()) {
        void update();
        return;
    }
    let target: HTMLElement | null = null;
    let shapes: ReturnType<typeof shapeOf>[] = [];
    const before = from && shapeOf(from);
    // Yarıda kesilen geçişin fotoğrafı adını bırakır; aynı adı iki öğe taşıyamaz.
    if (carried) carried.style.viewTransitionName = '';
    carried = null;
    if (from) from.style.viewTransitionName = 'hero';
    document.documentElement.classList.add('is-morphing');
    const transition = document.startViewTransition(async () => {
        await update();
        if (from) from.style.viewTransitionName = '';
        target = to();
        if (!target || isCovered(target)) { target = null; return; }
        target.style.viewTransitionName = 'hero';
        carried = target;
        if (before) shapes = [before, shapeOf(target)];
        const image = target instanceof HTMLImageElement ? target : target.querySelector('img');
        if (image) await Promise.race([image.decode().catch(() => undefined), wait(160)]);
    });
    // Köşe, boyutla birlikte eski şeklinden yenisine akar; iki görüntüden büyük olan görünür, küçüğü bulanık kalırdı.
    running = transition;
    transition.ready.then(() => {
        if (!shapes.length) return;
        const [start, end] = shapes;
        const animate = (part: string, keyframes: PropertyIndexedKeyframes) => document.documentElement.animate(keyframes, { ...HERO_MOTION, fill: 'both', pseudoElement: `::view-transition-${part}(hero)` });
        animate('image-pair', { borderRadius: [start.radius, end.radius] });
        animate('old', { opacity: start.width > end.width ? [1, 1] : [0, 0] });
        animate('new', { opacity: start.width > end.width ? [0, 0] : [1, 1] });
    }).catch(() => undefined);
    transition.finished.finally(() => {
        if (running !== transition) return;
        document.documentElement.classList.remove('is-morphing');
        if (carried) carried.style.viewTransitionName = '';
        carried = null;
    }).catch(() => undefined);
}

/** `navigate` çağrısını geçişle sarar. Taşınacak fotoğraf yoksa ekran dondurulmaz, yeni sayfa hemen gelir. */
export function transitionPage(run: () => void, { heroId, from }: { heroId?: string | number; from?: Element | null } = {}) {
    const id = heroId === undefined ? '' : String(heroId);
    const all = id ? heroes(id) : [];
    const source = all.find((element) => from?.contains(element)) || all[0] || null;
    if (!source) { run(); return; }
    const returning = Boolean(source.closest('[data-hero-page]'));
    if (!returning) opened = { id, index: all.indexOf(source) };
    morph(source, async () => {
        const committed = new Promise<void>((resolve) => { settle = resolve; });
        run();
        await Promise.race([committed, wait(700)]);
        settle = null;
    }, () => {
        const next = heroes(id);
        return next[returning && opened?.id === id ? opened.index : 0] || next[0] || null;
    });
}
