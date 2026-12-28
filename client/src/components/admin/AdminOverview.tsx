import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { formatNumberForLanguage } from '../../utils/appFormatting';
import { Row } from '../settings/parts';
import type { AdminStats } from './adminData';
import { formatAdminDate } from './adminLogFormat';
import AdminFeed from './AdminFeed';

export default function AdminOverview({ stats }: { stats: AdminStats }) {
    const { t, i18n } = useTranslation();
    const locale = i18n.language || 'en';
    const number = (value: number, options?: Intl.NumberFormatOptions) => formatNumberForLanguage(value, locale, options);
    const alarming = (value: number) => <span className={value > 0 ? 'is-warn' : ''}>{number(value)}</span>;
    const { users, households, inventory, server } = stats;

    const groups: Array<{ title: string; total: string; facts: Array<[string, ReactNode]> }> = [
        {
            title: t('admin.overview.cards.accounts'),
            total: number(users.total),
            facts: [
                [t('admin.overview.facts.new_today', { defaultValue: 'New today' }), number(users.new_today)],
                [t('admin.overview.facts.new_week', { defaultValue: 'New in the last 7 days' }), number(users.new_week)],
                [t('admin.users.filters.admin'), number(users.admins)],
                [t('admin.users.filters.banned'), number(users.banned)],
                [t('admin.overview.facts.locked', { defaultValue: 'Sign-in locked' }), alarming(users.locked)]
            ]
        },
        {
            title: t('admin.overview.cards.households'),
            total: number(households.total),
            facts: [
                [t('admin.overview.facts.memberships', { defaultValue: 'Memberships' }), number(households.memberships)],
                [t('admin.overview.facts.join_requests', { defaultValue: 'Pending join requests' }), number(households.pending_requests)]
            ]
        },
        {
            title: t('admin.overview.cards.inventory'),
            total: number(inventory.items),
            facts: [
                [t('admin.overview.facts.shared', { defaultValue: 'Shared' }), number(inventory.public_items)],
                [t('admin.overview.facts.private', { defaultValue: 'Private' }), number(inventory.private_items)],
                [t('admin.overview.facts.lent', { defaultValue: 'On loan' }), number(inventory.active_borrows)],
                [t('navigation.rooms'), number(inventory.rooms)],
                [t('navigation.categories'), number(inventory.categories)],
                [t('locations.title'), number(inventory.locations)]
            ]
        },
        {
            title: t('admin.overview.facts.server', { defaultValue: 'Server' }),
            total: '',
            facts: [
                [t('admin.overview.facts.memory', { defaultValue: 'Memory use' }), `${number(server.memory_percent)}%`],
                [t('admin.overview.facts.uptime', { defaultValue: 'Uptime' }), t('admin.overview.facts.hours', { count: server.uptime_hours, value: number(server.uptime_hours), defaultValue: '{{value}} h' })],
                [t('admin.overview.facts.uploads', { defaultValue: 'Uploads' }), `${number(server.uploads_mb, { maximumFractionDigits: 2 })} MB`],
                ['Node', server.node_version || '-'],
                [t('admin.logs.type.email'), (
                    <Link to="/admin?tab=email" className={server.email_configured ? '' : 'is-warn'}>
                        {server.email_configured
                            ? t('admin.overview.facts.email_ready', { defaultValue: 'Ready' })
                            : t('admin.overview.facts.email_missing', { defaultValue: 'Not set up' })}
                    </Link>
                )]
            ]
        }
    ];

    const renderGroup = (group: typeof groups[number]) => (
        <section key={group.title}>
            <h2>{group.title}<span>{group.total}</span></h2>
            <dl className="facts">{group.facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
        </section>
    );
    const [accounts, homes, records, machine] = groups;

    return (
        <div className="adm-columns">
            <div>
                {renderGroup(accounts)}
                {renderGroup(records)}
                <section>
                    <h2>{t('admin.overview.sections.activity_title')}</h2>
                    <AdminFeed items={stats.recent_activity} empty={t('admin.logs.no_logs_title')} />
                </section>
            </div>
            <div>
                {renderGroup(homes)}
                {renderGroup(machine)}
                <section>
                    <h2>{t('admin.overview.sections.recent_users_title')}</h2>
                    {stats.recent_users.length === 0 && <p className="set-note">{t('admin.overview.sections.recent_users_empty_title')}</p>}
                    {stats.recent_users.map((user) => (
                        <Row
                            key={user.id}
                            title={user.username}
                            detail={`${t(user.last_login ? 'admin.users.last_seen_label' : 'admin.users.joined_label')}: ${formatAdminDate(user.last_login || user.created_at, locale) || t('admin.users.no_last_login')}`}
                        />
                    ))}
                </section>
            </div>
        </div>
    );
}
