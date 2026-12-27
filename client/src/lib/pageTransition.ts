/**
 * Sayfa geçişleri. Fotoğrafı taşıyan öğe `data-hero="<eşya id>"` ile işaretlenir;
 * tıklanan kart ile eşya sayfasındaki aynı fotoğraf tek parça gibi hareket eder.
 */
const wait = (ms: number) => new Promise<void>((resolve) => { window.setTimeout(resolve, ms); });
const heroes = (id: string) => Array.from(document.querySelectorAll<HTMLElement>(`[data-hero="${id}"]`));

let settle: (() => void) | null = null;
let opened: { id: string; index: number } | null = null;

/** Yeni sayfa ekrana yerleştiğinde Layout çağırır. */
export function pageCommitted(changedPage = false) {
    if (settle) settle();
    else if (changedPage && canTransition()) document.querySelector('.shell-content > div')?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140, easing: 'ease-out' });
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
    if (from) from.style.viewTransitionName = 'hero';
    const transition = document.startViewTransition(async () => {
        await update();
        if (from) from.style.viewTransitionName = '';
        target = to();
        if (!target) return;
        target.style.viewTransitionName = 'hero';
        const image = target instanceof HTMLImageElement ? target : target.querySelector('img');
        if (image) await Promise.race([image.decode().catch(() => undefined), wait(160)]);
    });
    transition.ready.catch(() => undefined);
    transition.finished.finally(() => { if (target) target.style.viewTransitionName = ''; }).catch(() => undefined);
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
