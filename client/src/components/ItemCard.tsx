import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Lock } from 'lucide-react';
import ItemThumb from './ItemThumb';
import PageLink from './PageLink';
import { isBorrowOverdue } from '../utils/borrowFormatting';
import { resolveVisibleItemTitle } from '../utils/itemDisplay';
import { itemPlace } from '../utils/itemPlace';

/** Karta ve satıra yazılacak tek durum; en acil olan kazanır. */
export function itemStatus(item: any, t: TFunction): { label: string; warning: boolean } | null {
    if (item.active_borrow && isBorrowOverdue(item.active_borrow)) return { label: t('inventory.borrow.overdue_badge'), warning: true };
    if (item.is_expired) return { label: t('items.status.expired'), warning: true };
    if (item.is_low_stock) return { label: t('items.status.low_stock'), warning: true };
    if (item.is_close_to_expiry) return { label: t('items.status.close_to_expiry'), warning: true };
    if (item.active_borrow) return { label: t('inventory.borrow.borrowed_badge'), warning: false };
    return null;
}

interface ItemCardProps {
    item: any;
    showQuantity?: boolean;
    children?: ReactNode;
}

export default function ItemCard({ item, showQuantity = false, children }: ItemCardProps) {
    const { t, i18n } = useTranslation();
    const title = resolveVisibleItemTitle(item, t('inventory.untitled_item'));
    const status = itemStatus(item, t);
    return (
        <PageLink to={`/items/${item.id}`} state={{ item }} heroId={item.id} className="item-card">
            <ItemThumb src={item.thumbnail_path || item.photo_path} icon={item.category_icon} heroId={item.id}>
                {status && <span className={`item-badge is-status ${status.warning ? 'is-warning' : ''}`}><span className="truncate">{status.label}</span></span>}
                {showQuantity && Number(item.quantity) !== 1 && <span className="item-badge is-count">{item.quantity}</span>}
            </ItemThumb>
            <strong>
                {title}
                {!item.is_public && <Lock className="ms-1.5 inline h-3.5 w-3.5 align-[-2px]" aria-label={t('items.form.visibility_private')} />}
            </strong>
            <small>{itemPlace(item, i18n.resolvedLanguage || i18n.language) || ' '}</small>
            {children}
        </PageLink>
    );
}
