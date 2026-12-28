/**
 * Kenarı ışığı kıran cam. Yalnız Chromium backdrop-filter içinde SVG süzgeci uygular;
 * Safari, Firefox ve launcher penceresi .glass sınıfının bulanık camında kalır.
 */
const LENS = typeof navigator !== 'undefined' && /Chrome\//.test(navigator.userAgent);
const SVG = 'http://www.w3.org/2000/svg';
let defs: SVGDefsElement | null = null;
let counter = 0;

function getDefs() {
    if (!defs) {
        const svg = document.createElementNS(SVG, 'svg');
        svg.setAttribute('width', '0');
        svg.setAttribute('height', '0');
        svg.setAttribute('aria-hidden', 'true');
        svg.style.position = 'absolute';
        defs = document.createElementNS(SVG, 'defs');
        svg.append(defs);
        document.body.append(svg);
    }
    return defs;
}

/** Yuvarlak dikdörtgenin kenarına uzaklıktan yer değiştirme haritası. */
function drawMap(width: number, height: number, radius: number) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    const image = context.createImageData(width, height);
    const depth = Math.min(20, height * 0.36);
    for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
            const px = x + 0.5 - width / 2;
            const py = y + 0.5 - height / 2;
            const qx = Math.abs(px) - (width / 2 - radius);
            const qy = Math.abs(py) - (height / 2 - radius);
            const ox = Math.max(qx, 0);
            const oy = Math.max(qy, 0);
            const length = Math.hypot(ox, oy);
            const distance = radius - length - Math.min(Math.max(qx, qy), 0);
            let nx = 0;
            let ny = 0;
            if (length > 0) { nx = (ox / length) * Math.sign(px); ny = (oy / length) * Math.sign(py); }
            else if (qx > qy) nx = Math.sign(px);
            else ny = Math.sign(py);
            const force = distance < depth ? (1 - Math.max(distance, 0) / depth) ** 2 : 0;
            const offset = (y * width + x) * 4;
            image.data[offset] = 128 - nx * force * 127;
            image.data[offset + 1] = 128 - ny * force * 127;
            image.data[offset + 2] = 128;
            image.data[offset + 3] = 255;
        }
    }
    context.putImageData(image, 0, 0);
    return canvas.toDataURL();
}

/** `ref={glass}` olarak verilir; `.glass` sınıfıyla birlikte kullanılır. */
export function glass(element: HTMLElement | null) {
    if (!element || !LENS) return undefined;
    const id = `glass-${counter += 1}`;
    let filter: SVGFilterElement | null = null;
    let painted = '';
    let timer = 0;
    let gone = false;

    const paint = async () => {
        const width = element.offsetWidth;
        const height = element.offsetHeight;
        if (!width || !height) return;
        const radius = Math.min(parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0, width / 2, height / 2);
        const size = `${width}x${height}x${radius}`;
        if (size === painted) return;
        painted = size;
        const map = drawMap(width, height, radius);
        const image = new Image();
        image.src = map;
        await image.decode().catch(() => undefined);
        if (gone || size !== painted) return;
        filter ??= getDefs().appendChild(document.createElementNS(SVG, 'filter'));
        filter.id = id;
        for (const [name, value] of Object.entries({ x: 0, y: 0, width, height, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) {
            filter.setAttribute(name, String(value));
        }
        filter.innerHTML = `<feGaussianBlur in="SourceGraphic" stdDeviation="${height > 200 ? 14 : 5}" result="b"/><feImage href="${map}" x="0" y="0" width="${width}" height="${height}" result="m"/><feDisplacementMap in="b" in2="m" scale="46" xChannelSelector="R" yChannelSelector="G"/>`;
        element.style.backdropFilter = `url(#${id}) blur(3px) saturate(1.6)`;
    };

    const observer = new ResizeObserver(() => {
        window.clearTimeout(timer);
        if (painted) element.style.backdropFilter = '';
        timer = window.setTimeout(paint, painted ? 140 : 0);
    });
    observer.observe(element);

    return () => {
        gone = true;
        window.clearTimeout(timer);
        observer.disconnect();
        filter?.remove();
    };
}
