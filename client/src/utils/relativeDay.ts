import { resolveFormattingLanguage } from './appFormatting';

const DAY = 86_400_000;

/** "3 gün önce", "yarın", "2 hafta sonra": her dilde tarayıcının kendi sözcükleriyle. */
export function formatRelativeDay(isoDate: string | null | undefined, language: string): string {
    if (!isoDate) return '';
    const today = new Date();
    const [year, month, day] = isoDate.slice(0, 10).split('-').map(Number);
    const days = Math.round((Date.UTC(year, month - 1, day) - Date.UTC(today.getFullYear(), today.getMonth(), today.getDate())) / DAY);
    if (Number.isNaN(days)) return '';
    const format = new Intl.RelativeTimeFormat(resolveFormattingLanguage(language) || 'en', { numeric: 'auto' });
    if (Math.abs(days) >= 365) return format.format(Math.trunc(days / 365), 'year');
    if (Math.abs(days) >= 60) return format.format(Math.trunc(days / 30), 'month');
    if (Math.abs(days) >= 14) return format.format(Math.trunc(days / 7), 'week');
    return format.format(days, 'day');
}
