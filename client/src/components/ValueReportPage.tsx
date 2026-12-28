import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download } from 'lucide-react';
import BackButton from './BackButton';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import PrintButton from './PrintButton';
import { EmptyState, LoadingState } from './ProductUI';
import { fetchWithCache, getCachedData } from '../utils/apiCache';
import { formatDateForLanguage } from '../utils/appFormatting';
import { formatBorrowDate } from '../utils/borrowFormatting';
import { getCategoryPresentation } from '../utils/categoryDisplay';
import { getRequestErrorMessage } from '../utils/httpRequests';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { itemPlace } from '../utils/itemPlace';
import { formatMoney, sumByCurrency, toCsv } from '../utils/money';
import { getRoomPresentation } from '../utils/roomDisplay';

const URL_ITEMS = '/api/items';

function Totals({ items, language }: { items: any[]; language: string }) {
    return <>{sumByCurrency(items).map(([currency, total]) => <span key={currency}>{formatMoney(total, currency, language)}</span>)}</>;
}

/** Sigortaya verilecek döküm: odalara göre değerli eşya, fiyatı, alış tarihi ve faturası. */
export default function ValueReportPage() {
    const { t, i18n } = useTranslation();
    const language = i18n.resolvedLanguage || i18n.language || 'en';
    const [items, setItems] = useState<any[] | null>(() => getCachedData(URL_ITEMS)?.items || null);
    const [failure, setFailure] = useState('');
    const [roomId, setRoomId] = useState('');

    useEffect(() => {
        fetchWithCache(URL_ITEMS, (data) => setItems(data.items || [])).catch((error) => setFailure(getRequestErrorMessage(error, t('items.load_error'))));
    }, [t]);

    const roomKey = (item: any) => String(item.room_id || 'none');
    const groups = useMemo(() => {
        const byRoom = new Map<string, { key: string; name: string; items: any[] }>();
        for (const item of items || []) {
            const key = roomKey(item);
            if (!byRoom.has(key)) {
                byRoom.set(key, {
                    key,
                    name: item.room_name ? getRoomPresentation({ id: item.room_id, name: item.room_name } as any, language).name : t('house.unplaced', { defaultValue: 'No room yet' }),
                    items: []
                });
            }
            byRoom.get(key)!.items.push(item);
        }
        return [...byRoom.values()].sort((a, b) => (Number(a.key === 'none') - Number(b.key === 'none')) || a.name.localeCompare(b.name, language));
    }, [items, language, t]);

    if (!items) return failure ? <EmptyState title={failure} /> : <LoadingState title={t('common.loading')} />;

    const shown = groups.filter(({ key }) => !roomId || key === roomId);
    const chosen = shown.flatMap((group) => group.items);
    const priced = chosen.filter((item) => item.invoice_price);
    const unpriced = chosen.filter((item) => !item.invoice_price);
    const nameOf = (item: any) => resolveVisibleItemTitle(item, t('inventory.untitled_item'));
    const categoryOf = (item: any) => (item.category_name ? getCategoryPresentation({ id: item.category_id, name: item.category_name } as any, language).name : '');
    const placeOf = (item: any) => item.box_name || item.location_name || '';
    const today = formatDateForLanguage(new Date(), language, { dateStyle: 'long' });

    const download = () => {
        const header = [
            t('items.form.name'), t('items.form.category'), t('items.form.room'), t('items.form.location'), t('items.form.quantity'),
            t('items.form.invoice_price'), t('items.form.invoice_currency'), t('items.form.invoice_date'),
            t('items.form.warranty_expiry_date'), t('items.form.barcode'), t('items.form.description')
        ];
        const rows = shown.flatMap((group) => group.items.map((item) => [
            nameOf(item), categoryOf(item), item.room_id ? group.name : '', placeOf(item), Number(item.quantity),
            item.invoice_price ? Number(item.invoice_price) : '', item.invoice_currency, item.invoice_date,
            item.warranty_expiry_date, item.barcode, item.description
        ]));
        const url = URL.createObjectURL(new Blob([toCsv([header, ...rows], language)], { type: 'text/csv;charset=utf-8' }));
        const link = Object.assign(document.createElement('a'), { href: url, download: `homeinventory-${new Date().toISOString().slice(0, 10)}.csv` });
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    return (
        <div className="report">
            <BackButton fallback="/items" />
            <h1 className="page-title-lg clear-top truncate beside-back">{t('report.title', { defaultValue: 'Value report' })}</h1>
            <p className="report-total">{priced.length > 0 ? <Totals items={priced} language={language} /> : <span>{formatMoney('0', null, language) || 0}</span>}</p>
            <p className="quiet">{t('report.covered', { priced: priced.length, total: chosen.length, defaultValue: 'Priced items: {{priced}} of {{total}}' })} · {today}</p>

            <div className="report-tools print:hidden">
                <select className={`input-field ${roomId ? 'is-set' : ''}`} aria-label={t('items.form.room')} value={roomId} onChange={(event) => setRoomId(event.target.value)}>
                    <option value="">{t('inventory.all_rooms')}</option>
                    {groups.map(({ key, name }) => <option key={key} value={key}>{name}</option>)}
                </select>
                <PrintButton />
                <button type="button" className="btn-secondary" onClick={download} disabled={!chosen.length}><Download />{t('report.csv', { defaultValue: 'Spreadsheet' })}</button>
            </div>

            {shown.map((group) => {
                const rows = group.items.filter((item) => item.invoice_price).sort((a, b) => Number(b.invoice_price) - Number(a.invoice_price));
                return rows.length > 0 && (
                    <section key={group.key}>
                        <h2>{group.name}<span className="report-sum"><Totals items={rows} language={language} /></span></h2>
                        {rows.map((item) => (
                            <PageLink key={item.id} to={`/items/${item.id}`} heroId={item.id} className="line">
                                <ItemThumb className="is-small" src={item.thumbnail_path || item.photo_path} icon={item.category_icon} heroId={item.id} />
                                <span className="line-copy">
                                    <strong>{nameOf(item)}{Number(item.quantity) > 1 && ` (${item.quantity})`}</strong>
                                    <small>{[
                                        categoryOf(item),
                                        item.invoice_date && formatBorrowDate(item.invoice_date, language),
                                        item.invoice_photo_path && t('items.form.invoice_photo')
                                    ].filter(Boolean).join(' · ')}</small>
                                </span>
                                <span className="report-price">{formatMoney(item.invoice_price, item.invoice_currency, language)}</span>
                            </PageLink>
                        ))}
                    </section>
                );
            })}

            {unpriced.length > 0 && (
                <section className="print:hidden">
                    <h2>{t('report.unpriced', { defaultValue: 'No price yet' })}<span className="report-sum">{unpriced.length}</span></h2>
                    {unpriced.map((item) => (
                        <PageLink key={item.id} to={item.can_edit ? `/items/${item.id}/form` : `/items/${item.id}`} className="line">
                            <ItemThumb className="is-small" src={item.thumbnail_path || item.photo_path} icon={item.category_icon} />
                            <span className="line-copy"><strong>{nameOf(item)}</strong><small>{itemPlace(item, language)}</small></span>
                        </PageLink>
                    ))}
                </section>
            )}
        </div>
    );
}
