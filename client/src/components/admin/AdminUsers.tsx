import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Ban, KeyRound, Trash2, UserCheck } from 'lucide-react';
import { formatNumberForLanguage } from '../../utils/appFormatting';
import IconActionButton from '../IconActionButton';
import { EmptyState } from '../ProductUI';
import SegmentedToggle from '../SegmentedToggle';
import { USER_FILTERS, matchesUserFilter, type AdminUser, type UserFilterType } from './adminData';
import { formatAdminDate } from './adminLogFormat';

export type UserActionType = 'ban' | 'delete' | 'passkeys';

interface AdminUsersProps {
    users: AdminUser[];
    search: string;
    onSearch: (search: string) => void;
    userFilter: UserFilterType;
    onFilter: (filter: UserFilterType) => void;
    onAction: (type: UserActionType, user: AdminUser) => void;
}

export default function AdminUsers({ users, search, onSearch, userFilter, onFilter, onAction }: AdminUsersProps) {
    const { t, i18n } = useTranslation();
    const locale = i18n.language || 'en';
    const number = (value: number) => formatNumberForLanguage(value, locale);

    const visible = useMemo(() => {
        const query = search.trim().toLowerCase();
        return users.filter((user) => matchesUserFilter(user, userFilter) && user.username.toLowerCase().includes(query));
    }, [userFilter, search, users]);

    return (
        <>
            <div className="adm-tools">
                <input type="search" value={search} onChange={(event) => onSearch(event.target.value)} placeholder={t('admin.users.search_placeholder')} aria-label={t('admin.users.search_label')} className="input-field" />
                <SegmentedToggle
                    ariaLabel={t('admin.users.status')}
                    value={userFilter}
                    onChange={(value) => onFilter(value as UserFilterType)}
                    options={USER_FILTERS.map((id) => ({ value: id, label: t(`admin.users.filters.${id}`) }))}
                />
                <span className="set-time" role="status">
                    {visible.length === users.length
                        ? t('admin.meta.users_total', { count: number(users.length) as any })
                        : `${number(visible.length)} / ${number(users.length)}`}
                </span>
            </div>

            {visible.length === 0 ? <EmptyState title={t('admin.users.empty_title')} /> : (
                <table className="adm-users" role="table">
                    <thead role="rowgroup">
                        <tr role="row">
                            <th role="columnheader" scope="col">{t('admin.users.user')}</th>
                            <th role="columnheader" scope="col">{t('admin.users.joined_label')}</th>
                            <th role="columnheader" scope="col">{t('admin.users.last_seen_label')}</th>
                            <th role="columnheader" scope="col" className="is-number">{t('admin.overview.cards.households')}</th>
                            <th role="columnheader" scope="col" className="is-number">{t('settings.data_management.preview_items')}</th>
                            <th role="columnheader" scope="col"><span className="sr-only">{t('common.actions')}</span></th>
                        </tr>
                    </thead>
                    <tbody role="rowgroup">
                        {visible.map((user) => {
                            const isAdminAccount = user.role === 'admin';
                            const banLabel = t(user.is_banned ? 'admin.users.unban' : 'admin.users.ban');
                            return (
                                <tr key={user.id} role="row">
                                    <td role="cell" className="adm-user">
                                        <strong>{user.username}</strong>
                                        {isAdminAccount && <span className="tag" title={t('admin.users.protected_admin')}>{t('admin.users.role_admin')}</span>}
                                        {user.is_banned && <span className="tag is-danger">{t('admin.users.banned')}</span>}
                                        {user.failed_login_count > 0 && <small className="is-warn">{t('admin.users.failed_logins', { count: number(user.failed_login_count) as any })}</small>}
                                        {user.pending_house_requests > 0 && <small>{t('admin.users.pending_requests', { count: number(user.pending_house_requests) as any })}</small>}
                                    </td>
                                    <td role="cell" data-label={t('admin.users.joined_label')}>{formatAdminDate(user.created_at, locale, { month: 'short', day: 'numeric', year: 'numeric' }) || t('admin.users.no_date')}</td>
                                    <td role="cell" data-label={t('admin.users.last_seen_label')}>{formatAdminDate(user.last_login, locale) || t('admin.users.no_last_login')}</td>
                                    <td role="cell" data-label={t('admin.overview.cards.households')} className="is-number">{number(user.house_count)}</td>
                                    <td role="cell" data-label={t('settings.data_management.preview_items')} className="is-number">{number(user.owned_item_count)}</td>
                                    <td role="cell" className="adm-acts">
                                        {!isAdminAccount && (
                                            <div>
                                                {user.passkey_count > 0 && (
                                                    <IconActionButton label={t('admin.users.reset_passkeys', { count: user.passkey_count })} icon={KeyRound} onClick={() => onAction('passkeys', user)} />
                                                )}
                                                <IconActionButton label={banLabel} icon={user.is_banned ? UserCheck : Ban} onClick={() => onAction('ban', user)} />
                                                <IconActionButton label={t('admin.users.delete')} icon={Trash2} tone="danger" onClick={() => onAction('delete', user)} />
                                            </div>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </>
    );
}
