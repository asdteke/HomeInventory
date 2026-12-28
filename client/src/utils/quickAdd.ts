export interface QuickEntry {
    name: string;
    quantity: number;
}

const LIMIT = 100;

/**
 * "Pil x4" ve "4x pil" adedi de taşır. Yalnız küçük x ve × sayılır; "BMW X3" bir addır.
 * Yapıştırılan listenin her satırı ayrı eşyadır, başındaki madde imi atılır.
 */
export function parseQuickEntries(text: string): QuickEntry[] {
    return text.split(/\r?\n/)
        .map((line) => line.replace(/^\s*(?:[-*•–]|\d{1,3}[.)])\s+/, '').trim())
        .filter(Boolean)
        .slice(0, LIMIT)
        .map((line) => {
            const [, before, after] = line.match(/^(.+?)\s+[x×](\d{1,4})$/) || [];
            const [, count, rest] = line.match(/^(\d{1,4})\s?[x×]\s+(.+)$/) || [];
            const name = before || rest || line;
            return { name: name.trim(), quantity: Math.max(1, Number(after || count || 1)) };
        });
}
