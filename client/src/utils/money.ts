import { formatNumberForLanguage, resolveFormattingLanguage } from './appFormatting.ts';

export function formatMoney(value: unknown, currency: string | null | undefined, language: string) {
    const amount = Number(value);
    if (!value || !Number.isFinite(amount)) return value ? String(value) : '';
    try {
        return formatNumberForLanguage(amount, language, { style: 'currency', currency: currency || undefined, maximumFractionDigits: Number.isInteger(amount) ? 0 : 2 });
    } catch {
        return [formatNumberForLanguage(amount, language), currency].filter(Boolean).join(' ');
    }
}

/** Para birimleri birbirine çevrilmez, her biri kendi toplamını alır; en büyük kalem başta. */
export function sumByCurrency(items: Array<{ invoice_price?: string | null; invoice_currency?: string | null }>): Array<[currency: string, total: number]> {
    const cents = new Map<string, number>();
    for (const { invoice_price: price, invoice_currency: currency } of items) {
        const amount = Math.round(Number(price) * 100);
        if (price && Number.isFinite(amount)) cents.set(currency || '', (cents.get(currency || '') || 0) + amount);
    }
    return [...cents].map(([currency, total]): [string, number] => [currency, total / 100]).sort((a, b) => b[1] - a[1]);
}

/** Tablo programı ondalık virgül bekleyen dillerde sütunu noktalı virgülle ayırır. */
export function toCsv(rows: Array<Array<string | number | null | undefined>>, language: string): string {
    const decimal = new Intl.NumberFormat(resolveFormattingLanguage(language) || 'en', { numberingSystem: 'latn' }).format(1.5).charAt(1);
    const separator = decimal === ',' ? ';' : ',';
    const cell = (value: string | number | null | undefined) => {
        if (typeof value === 'number') return String(value).replace('.', decimal);
        // Formül gibi başlayan metin tablo programında çalıştırılmasın.
        const text = String(value ?? '').replace(/^(?=[=+\-@\t\r])/, "'");
        return /["\r\n;,]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    return `\uFEFF${rows.map((row) => row.map(cell).join(separator)).join('\r\n')}`;
}
